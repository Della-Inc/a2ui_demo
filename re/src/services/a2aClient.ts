const A2UI_EXTENSION_URI = 'https://a2ui.org/a2a-extension/a2ui/v0.8'
const A2UI_MIME_TYPE = 'application/json+a2ui'

interface TextPart {
  kind: 'text'
  text: string
}

interface DataPart {
  kind: 'data'
  data: Record<string, unknown>
  metadata?: { mimeType?: string }
}

type Part = TextPart | DataPart | { kind: string; [key: string]: unknown }

interface SSEEvent {
  jsonrpc: string
  id: string
  result?: {
    kind: string
    taskId?: string
    contextId?: string
    status?: {
      state: string
      message?: {
        parts: Part[]
      }
    }
    final?: boolean
  }
  error?: { code: number; message: string }
}

export interface StreamCallbacks {
  onWorking?: () => void
  onTextResponse?: (text: string) => void
  onA2UIMessage?: (message: Record<string, unknown>) => void
  onError?: (error: string) => void
  onDone?: () => void
}

export interface ActionPayload {
  name: string
  sourceComponentId?: string
  context?: Record<string, unknown>
}

export class A2AClient {
  private contextId: string
  private serverUrl: string

  constructor(serverUrl = 'http://localhost:10002') {
    this.contextId = crypto.randomUUID()
    this.serverUrl = serverUrl
  }

  async sendMessage(text: string, callbacks: StreamCallbacks): Promise<void> {
    const message = {
      kind: 'message',
      role: 'user',
      messageId: crypto.randomUUID(),
      contextId: this.contextId,
      parts: [{ kind: 'text', text }],
      extensions: [A2UI_EXTENSION_URI],
    }
    await this.stream(message, callbacks)
  }

  async sendAction(
    action: ActionPayload,
    callbacks: StreamCallbacks,
  ): Promise<void> {
    const message = {
      kind: 'message',
      role: 'user',
      messageId: crypto.randomUUID(),
      contextId: this.contextId,
      parts: [
        {
          kind: 'data',
          data: {
            a2uiEvent: {
              actionName: action.name,
              sourceComponentId: action.sourceComponentId ?? '',
              resolvedContext: action.context ?? {},
            },
          },
        },
      ],
      extensions: [A2UI_EXTENSION_URI],
    }
    await this.stream(message, callbacks)
  }

  private async stream(
    message: Record<string, unknown>,
    callbacks: StreamCallbacks,
  ): Promise<void> {
    const body = {
      jsonrpc: '2.0',
      id: crypto.randomUUID(),
      method: 'message/stream',
      params: { message },
    }

    let response: Response
    try {
      response = await fetch(this.serverUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-A2A-Extensions': A2UI_EXTENSION_URI,
        },
        body: JSON.stringify(body),
      })
    } catch (e) {
      callbacks.onError?.(
        `Connection failed: ${e instanceof Error ? e.message : String(e)}`,
      )
      callbacks.onDone?.()
      return
    }

    if (!response.ok) {
      callbacks.onError?.(`Server error: ${response.status}`)
      callbacks.onDone?.()
      return
    }

    const reader = response.body?.getReader()
    if (!reader) {
      callbacks.onError?.('No response body')
      callbacks.onDone?.()
      return
    }

    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })

        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6).trim()
          if (!jsonStr) continue

          try {
            const event = JSON.parse(jsonStr) as SSEEvent
            this.processEvent(event, callbacks)
          } catch {
            // skip malformed SSE data
          }
        }
      }

      if (buffer.startsWith('data: ')) {
        const jsonStr = buffer.slice(6).trim()
        if (jsonStr) {
          try {
            const event = JSON.parse(jsonStr) as SSEEvent
            this.processEvent(event, callbacks)
          } catch {
            // skip
          }
        }
      }
    } finally {
      reader.releaseLock()
      callbacks.onDone?.()
    }
  }

  private processEvent(event: SSEEvent, callbacks: StreamCallbacks): void {
    if (event.error) {
      callbacks.onError?.(event.error.message)
      return
    }

    const result = event.result
    if (!result || result.kind !== 'status-update') return

    const state = result.status?.state
    if (state === 'working') {
      callbacks.onWorking?.()
      return
    }

    if (state === 'input-required' || state === 'completed') {
      const parts = result.status?.message?.parts ?? []
      for (const part of parts) {
        if (part.kind === 'text') {
          const text = (part as TextPart).text
          if (text.trim()) {
            callbacks.onTextResponse?.(text)
          }
        } else if (part.kind === 'data') {
          const dp = part as DataPart
          if (dp.metadata?.mimeType === A2UI_MIME_TYPE) {
            callbacks.onA2UIMessage?.(dp.data)
          }
        }
      }
    }

    if (state === 'failed') {
      const parts = result.status?.message?.parts ?? []
      const errorText = parts
        .filter((p): p is TextPart => p.kind === 'text')
        .map((p) => p.text)
        .join(' ')
      callbacks.onError?.(errorText || 'Agent execution failed')
    }
  }
}
