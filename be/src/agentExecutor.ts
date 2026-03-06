import { v4 as uuidv4 } from 'uuid';
import {
  AgentExecutor,
  RequestContext,
  ExecutionEventBus,
} from '@a2a-js/sdk/server';
import {
  Task,
  TaskStatusUpdateEvent,
  Message,
  Part,
  TextPart,
  DataPart,
} from '@a2a-js/sdk';
import { TaskAgent } from './agent.js';
import { SessionStore } from './redisStore.js';

export const A2UI_EXTENSION_URI = 'https://a2ui.org/a2a-extension/a2ui/v0.8';
export const A2UI_MIME_TYPE = 'application/json+a2ui';

export class DemoAgentExecutor implements AgentExecutor {
  private agent: TaskAgent;

  constructor(sessionStore?: SessionStore) {
    this.agent = new TaskAgent(sessionStore);
  }

  async execute(requestContext: RequestContext, eventBus: ExecutionEventBus): Promise<void> {
    const { taskId, contextId, userMessage, task } = requestContext;

    const inMessageExtensions = userMessage.extensions?.includes(A2UI_EXTENSION_URI) ?? false;
    const inHeaderExtensions =
      requestContext.context?.requestedExtensions?.includes(A2UI_EXTENSION_URI) ?? false;
    const useUi = inMessageExtensions || inHeaderExtensions;

    console.info(
      `--- EXECUTOR: extension check: message=${JSON.stringify(userMessage.extensions)}, header=${JSON.stringify(requestContext.context?.requestedExtensions)}, useUi=${useUi} ---`,
    );

    if (useUi) {
      requestContext.context?.addActivatedExtension(A2UI_EXTENSION_URI);
    }

    let query = '';
    let uiEvent: Record<string, unknown> | null = null;
    let deleteSurfaceId: string | null = null;

    if (userMessage.parts && userMessage.parts.length > 0) {
      for (let i = 0; i < userMessage.parts.length; i++) {
        const part = userMessage.parts[i];

        if (part.kind === 'data') {
          const dataPart = part as DataPart;
          // Published genui_a2ui sends events via sendEvent as { a2uiEvent: { actionName, sourceComponentId, resolvedContext } }
          if (dataPart.data && 'a2uiEvent' in dataPart.data) {
            console.info(`  Part ${i}: A2UI event via sendEvent.`);
            uiEvent = dataPart.data['a2uiEvent'] as Record<string, unknown>;
          }
        } else if (part.kind === 'text') {
          const textPart = part as TextPart;
          // Published genui sends UI interaction events as text: { "userAction": { ... } }
          try {
            const parsed = JSON.parse(textPart.text) as Record<string, unknown>;
            if ('userAction' in parsed) {
              console.info(`  Part ${i}: userAction in text.`);
              uiEvent = parsed['userAction'] as Record<string, unknown>;
            }
          } catch {
            // Not JSON, normal text
          }
        }
      }
    }

    if (uiEvent) {
      console.info(`Received UI event: ${JSON.stringify(uiEvent)}`);
      // userAction format: { name, sourceComponentId, context: { action: "...", surfaceId: "..." }, isAction, timestamp }
      // a2uiEvent format: { actionName, sourceComponentId, resolvedContext: { action: "...", surfaceId: "..." } }
      const actionName = (uiEvent['name'] as string) ?? (uiEvent['actionName'] as string) ?? '';
      const ctx = ((uiEvent['context'] ?? uiEvent['resolvedContext'] ?? {}) as Record<string, unknown>);
      const actionId = (ctx['action'] as string) ?? actionName;

      if (ctx['surfaceId']) {
        deleteSurfaceId = ctx['surfaceId'] as string;
        console.info(`Will delete surface: ${deleteSurfaceId}`);
      }

      if (actionName === 'confirm') {
        query = `USER_CONFIRMED_ACTION: ${actionId}`;
      } else if (actionName === 'cancel') {
        query = `USER_CANCELLED_ACTION: ${actionId}`;
      } else {
        query = `User triggered event: ${actionName} with context: ${JSON.stringify(ctx)}`;
      }
    } else {
      const textParts = userMessage.parts
        .filter((p): p is TextPart => p.kind === 'text')
        .map((p) => p.text)
        .join(' ')
        .trim();
      query = textParts;
    }

    console.info(`--- EXECUTOR: Query to LLM: '${query}' ---`);

    if (!task) {
      const initialTask: Task = {
        kind: 'task',
        id: taskId,
        contextId,
        status: {
          state: 'submitted',
          timestamp: new Date().toISOString(),
        },
        history: [userMessage],
      };
      eventBus.publish(initialTask);
    }

    eventBus.publish({
      kind: 'status-update',
      taskId,
      contextId,
      status: { state: 'working', timestamp: new Date().toISOString() },
      final: false,
    } satisfies TaskStatusUpdateEvent);

    for await (const item of this.agent.stream(query, contextId)) {
      if (!item.isTaskComplete) {
        eventBus.publish({
          kind: 'status-update',
          taskId,
          contextId,
          status: { state: 'working', timestamp: new Date().toISOString() },
          final: false,
        } satisfies TaskStatusUpdateEvent);
        continue;
      }

      const content = item.content ?? '';
      const finalParts: Part[] = [];

      if (content.includes('---a2ui_JSON---')) {
        const [textContent, jsonString] = content.split('---a2ui_JSON---', 2);

        let hasDataParts = false;
        if (jsonString?.trim()) {
          try {
            const jsonCleaned = jsonString
              .trim()
              .replace(/^```json/, '')
              .replace(/```$/, '')
              .trim();

            const jsonData = JSON.parse(jsonCleaned) as unknown;

            if (Array.isArray(jsonData)) {
              for (const message of jsonData) {
                finalParts.push({
                  kind: 'data',
                  data: message as Record<string, unknown>,
                  metadata: { mimeType: A2UI_MIME_TYPE },
                } satisfies DataPart);
              }
              hasDataParts = true;
            } else {
              finalParts.push({
                kind: 'data',
                data: jsonData as Record<string, unknown>,
                metadata: { mimeType: A2UI_MIME_TYPE },
              } satisfies DataPart);
              hasDataParts = true;
            }
          } catch (e) {
            console.error(`Failed to parse UI JSON: ${e}`);
            finalParts.push({ kind: 'text', text: jsonString } satisfies TextPart);
          }
        }

        // Only include the text part if we failed to parse any DataParts,
        // otherwise the client would show it as a duplicate of the surface content.
        if (!hasDataParts && textContent.trim()) {
          finalParts.push({ kind: 'text', text: textContent.trim() } satisfies TextPart);
        }
      } else {
        finalParts.push({ kind: 'text', text: content.trim() } satisfies TextPart);
      }

      if (deleteSurfaceId) {
        finalParts.unshift({
          kind: 'data',
          data: { deleteSurface: { surfaceId: deleteSurfaceId } },
          metadata: { mimeType: A2UI_MIME_TYPE },
        } satisfies DataPart);
      }

      console.info('--- FINAL PARTS ---');
      finalParts.forEach((p, i) => {
        if (p.kind === 'text') console.info(`  Part ${i}: text = ${(p as TextPart).text.substring(0, 200)}`);
        if (p.kind === 'data') console.info(`  Part ${i}: data = ${JSON.stringify((p as DataPart).data).substring(0, 200)}`);
      });

      const agentMessage: Message = {
        kind: 'message',
        messageId: uuidv4(),
        role: 'agent',
        parts: finalParts,
        contextId,
        taskId,
      };

      eventBus.publish({
        kind: 'status-update',
        taskId,
        contextId,
        status: {
          state: 'input-required',
          message: agentMessage,
          timestamp: new Date().toISOString(),
        },
        final: true,
      } satisfies TaskStatusUpdateEvent);

      break;
    }

    eventBus.finished();
  }

  async cancelTask(_taskId: string, _eventBus: ExecutionEventBus): Promise<void> {
    // Not supported
  }
}
