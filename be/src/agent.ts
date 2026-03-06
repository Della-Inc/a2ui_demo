import { GoogleGenAI, Content, Part } from '@google/genai';
import Ajv from 'ajv';
import { A2UI_SCHEMA_OBJECT } from './a2uiSchema.js';
import { getUiPrompt } from './promptBuilder.js';
import { SessionStore, InMemorySessionStore } from './redisStore.js';

export interface StreamYield {
  isTaskComplete: boolean;
  updates?: string;
  content?: string;
}

export class TaskAgent {
  static readonly SUPPORTED_CONTENT_TYPES = ['text', 'text/plain'];

  private ai: GoogleGenAI;
  private model: string;
  private systemInstruction: string;
  private sessionStore: SessionStore;
  private ajvValidate: ReturnType<Ajv['compile']> | null = null;

  constructor(sessionStore?: SessionStore) {
    this.model = (process.env['LITELLM_MODEL'] ?? 'gemini-2.5-flash').replace('gemini/', '');
    this.ai = new GoogleGenAI({ apiKey: process.env['GEMINI_API_KEY'] });
    this.systemInstruction = getUiPrompt();
    this.sessionStore = sessionStore ?? new InMemorySessionStore();

    try {
      const ajv = new Ajv({ strict: false, allErrors: false, validateSchema: false });
      this.ajvValidate = ajv.compile(A2UI_SCHEMA_OBJECT);
      console.info('A2UI schema compiled successfully.');
    } catch (e) {
      console.warn(`A2UI schema compilation failed (validation will be skipped): ${e}`);
      this.ajvValidate = null;
    }
  }

  async *stream(query: string, sessionId: string): AsyncGenerator<StreamYield> {
    if (this.ajvValidate === null) {
      console.warn('A2UI schema not loaded; proceeding without validation.');
    }

    const maxRetries = 1;
    let attempt = 0;
    let currentQueryText = query;

    while (attempt <= maxRetries) {
      attempt++;
      console.info(`--- Agent.stream: Attempt ${attempt}/${maxRetries + 1} for session ${sessionId} ---`);

      const userParts: Part[] = [{ text: currentQueryText }];
      const history = await this.sessionStore.get(sessionId);
      const newUserContent: Content = { role: 'user', parts: userParts };

      yield { isTaskComplete: false, updates: 'Thinking...' };

      const contents: Content[] = [...history, newUserContent];
      let finalResponseContent: string | null = null;

      try {
        const response = await this.ai.models.generateContent({
          model: this.model,
          contents,
          config: {
            systemInstruction: this.systemInstruction,
          },
        });

        const candidate = response.candidates?.[0];
        if (!candidate?.content) {
          console.warn('No candidate content in response.');
        } else {
          const textParts =
            candidate.content.parts
              ?.filter((p) => p.text != null)
              .map((p) => p.text!)
              .join('\n') ?? '';

          if (textParts) {
            finalResponseContent = textParts;
            const updatedHistory: Content[] = [
              ...history,
              newUserContent,
              candidate.content,
            ];
            await this.sessionStore.set(sessionId, updatedHistory);
          }
        }
      } catch (e) {
        console.error(`Error calling LLM: ${e}`);
        if (attempt <= maxRetries) {
          currentQueryText = `I received an error. Please retry the original request: '${query}'`;
          continue;
        }
        yield {
          isTaskComplete: true,
          content: "Sorry, I encountered an error processing your request.",
        };
        return;
      }

      if (finalResponseContent === null) {
        if (attempt <= maxRetries) {
          currentQueryText = `I received no response. Please retry: '${query}'`;
          continue;
        }
        finalResponseContent = "Sorry, I couldn't process your request.";
      }

      let isValid = false;
      let errorMessage = '';

      console.info(`--- Agent.stream: Validating response (Attempt ${attempt})... ---`);
      try {
        if (!finalResponseContent.includes('---a2ui_JSON---')) {
          throw new Error("Delimiter '---a2ui_JSON---' not found.");
        }

        const parts = finalResponseContent.split('---a2ui_JSON---', 2);
        const jsonString = parts[1];

        if (!jsonString?.trim()) {
          throw new Error('JSON part is empty.');
        }

        const jsonCleaned = jsonString
          .trim()
          .replace(/^```json/, '')
          .replace(/```$/, '')
          .trim();

        if (!jsonCleaned) {
          throw new Error('Cleaned JSON string is empty.');
        }

        const parsedJson = JSON.parse(jsonCleaned);

        if (this.ajvValidate && !this.ajvValidate(parsedJson)) {
          const errors = this.ajvValidate.errors
            ?.map((e) => `${e.instancePath} ${e.message}`)
            .join('; ');
          throw new Error(`Schema validation failed: ${errors}`);
        }

        console.info('--- Agent.stream: UI JSON validated successfully. ---');
        isValid = true;
      } catch (e) {
        const errMsg = e instanceof Error ? e.message : String(e);
        console.warn(`--- Agent.stream: Validation failed: ${errMsg} (Attempt ${attempt}) ---`);
        console.warn(`--- Response (first 500 chars): ${finalResponseContent.substring(0, 500)} ---`);
        errorMessage = `Validation failed: ${errMsg}.`;
      }

      if (isValid) {
        yield { isTaskComplete: true, content: finalResponseContent };
        return;
      }

      if (attempt <= maxRetries) {
        currentQueryText =
          `Your previous response was invalid. ${errorMessage} ` +
          'You MUST generate a valid response following the A2UI JSON SCHEMA. ' +
          "Ensure the response is split by '---a2ui_JSON---' and the JSON part is well-formed. " +
          `Please retry the original request: '${query}'`;
      }
    }

    console.error('--- Agent.stream: Max retries exhausted. ---');
    yield {
      isTaskComplete: true,
      content: "Sorry, I'm having trouble generating the interface. Please try again.",
    };
  }
}
