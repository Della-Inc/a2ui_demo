import {
  useState,
  useRef,
  useCallback,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import {
  A2UIProvider,
  A2UIRenderer,
  useA2UIMessageHandler,
  useDispatchAction,
  useDataBinding,
  standardCatalog,
  type A2UIAction,
  type A2UIMessage,
} from '@a2ui-sdk/react/0.8'
import type { Action, ValueSource } from '@a2ui-sdk/types/0.8'
import { MessageCircle, Send, TriangleAlert } from 'lucide-react'
import { A2AClient, type StreamCallbacks } from './services/a2aClient'

// ---------------------------------------------------------------------------
// Transform backend data format → SDK DataEntry[] format
// ---------------------------------------------------------------------------

interface DataEntry {
  key: string
  valueString?: string
  valueNumber?: number
  valueBoolean?: boolean
  valueMap?: DataEntry[]
}

function objectToDataEntries(obj: Record<string, unknown>): DataEntry[] {
  return Object.entries(obj).map(([key, value]) => {
    if (typeof value === 'string') return { key, valueString: value }
    if (typeof value === 'number') return { key, valueNumber: value }
    if (typeof value === 'boolean') return { key, valueBoolean: value }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return { key, valueMap: objectToDataEntries(value as Record<string, unknown>) }
    }
    return { key, valueString: String(value) }
  })
}

function normalizeA2UIMessage(msg: Record<string, unknown>): Record<string, unknown> {
  const dm = msg.dataModelUpdate as Record<string, unknown> | undefined
  if (!dm?.contents || Array.isArray(dm.contents)) return msg

  return {
    ...msg,
    dataModelUpdate: {
      ...dm,
      contents: objectToDataEntries(dm.contents as Record<string, unknown>),
    },
  }
}

// ---------------------------------------------------------------------------
// Custom ConfirmationDialog (mirrors the Flutter version)
// ---------------------------------------------------------------------------

interface ConfirmationDialogProps {
  surfaceId: string
  componentId: string
  title?: ValueSource
  message?: ValueSource
  confirmLabel?: ValueSource
  cancelLabel?: ValueSource
  cancelAction?: Action
  confirmAction?: Action
}

function ConfirmationDialog({
  surfaceId,
  componentId,
  title,
  message,
  confirmLabel,
  cancelLabel,
  cancelAction,
  confirmAction,
}: ConfirmationDialogProps) {
  const titleText = useDataBinding<string>(surfaceId, title, '')
  const messageText = useDataBinding<string>(surfaceId, message, '')
  const confirmText = useDataBinding<string>(surfaceId, confirmLabel, 'Confirm')
  const cancelText = useDataBinding<string>(surfaceId, cancelLabel, 'Cancel')
  const dispatchAction = useDispatchAction()

  const handleCancel = () => {
    if (cancelAction) dispatchAction(surfaceId, componentId, cancelAction)
  }
  const handleConfirm = () => {
    if (confirmAction) dispatchAction(surfaceId, componentId, confirmAction)
  }

  return (
    <div className="max-w-[400px] rounded-2xl bg-white shadow-lg border border-gray-100 p-6">
      <div className="flex items-start gap-3">
        <TriangleAlert className="size-7 text-red-500 shrink-0 mt-0.5" />
        <h2 className="text-lg font-bold text-gray-900 leading-snug">
          {titleText}
        </h2>
      </div>
      <p className="mt-4 text-sm text-gray-600 leading-relaxed">
        {messageText}
      </p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={handleCancel}
          className="px-4 py-2 text-sm font-medium rounded-full border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
        >
          {cancelText}
        </button>
        <button
          onClick={handleConfirm}
          className="px-4 py-2 text-sm font-medium rounded-full bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
        >
          {confirmText}
        </button>
      </div>
    </div>
  )
}

const customCatalog = {
  ...standardCatalog,
  components: {
    ...standardCatalog.components,
    ConfirmationDialog,
  },
}

// ---------------------------------------------------------------------------
// Chat types
// ---------------------------------------------------------------------------

type ChatMessage =
  | { kind: 'user'; text: string }
  | { kind: 'ai-text'; text: string }
  | { kind: 'a2ui' }

// ---------------------------------------------------------------------------
// Inner component (needs access to useA2UIMessageHandler inside the Provider)
// ---------------------------------------------------------------------------

function ChatScreen() {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [inputText, setInputText] = useState('')
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const clientRef = useRef(new A2AClient())
  const a2uiSlotAdded = useRef(false)
  const lastA2UIText = useRef('')
  const { processMessage, clear } = useA2UIMessageHandler()

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    })
  }, [])

  const makeCallbacks = useCallback(
    (): StreamCallbacks => ({
      onWorking: () => setIsProcessing(true),
      onTextResponse: (text) => {
        setMessages((prev) => [...prev, { kind: 'ai-text', text }])
        scrollToBottom()
      },
      onA2UIMessage: (msg) => {
        try {
          if ('dataModelUpdate' in msg) {
            const dm = msg.dataModelUpdate as Record<string, unknown> | undefined
            const contents = dm?.contents
            if (contents && typeof contents === 'object' && !Array.isArray(contents)) {
              const c = contents as Record<string, unknown>
              if (typeof c.text === 'string') {
                lastA2UIText.current = c.text
              } else if (typeof c.title === 'string' && typeof c.message === 'string') {
                lastA2UIText.current = `${c.title}\n${c.message}`
              }
            }
          }
          if (!a2uiSlotAdded.current) {
            a2uiSlotAdded.current = true
            setMessages((prev) => [...prev, { kind: 'a2ui' }])
          }
          const normalized = normalizeA2UIMessage(msg)
          processMessage(normalized as A2UIMessage)
          if ('beginRendering' in normalized || 'deleteSurface' in normalized) {
            scrollToBottom()
          }
        } catch (e) {
          console.error('[A2UI] processMessage error:', e)
        }
      },
      onError: (err) => {
        console.error('A2A error:', err)
        setMessages((prev) => [
          ...prev,
          { kind: 'ai-text', text: `Error: ${err}` },
        ])
        setIsProcessing(false)
        scrollToBottom()
      },
      onDone: () => {
        setIsProcessing(false)
      },
    }),
    [processMessage, scrollToBottom],
  )

  const handleAction = useCallback(
    (action: A2UIAction) => {
      setIsProcessing(true)
      lastA2UIText.current = ''
      clear()
      a2uiSlotAdded.current = false
      setMessages((prev) => prev.filter((m) => m.kind !== 'a2ui'))
      clientRef.current.sendAction(
        {
          name: action.name,
          sourceComponentId: action.sourceComponentId,
          context: action.context,
        },
        makeCallbacks(),
      )
    },
    [makeCallbacks, clear],
  )

  const handleSend = useCallback(() => {
    const text = inputText.trim()
    if (!text || isProcessing) return

    const frozenText = lastA2UIText.current
    lastA2UIText.current = ''
    clear()
    a2uiSlotAdded.current = false
    setInputText('')
    setMessages((prev) => {
      const preserved = frozenText
        ? prev.map((m) =>
            m.kind === 'a2ui'
              ? { kind: 'ai-text' as const, text: frozenText }
              : m,
          )
        : prev.filter((m) => m.kind !== 'a2ui')
      return [...preserved, { kind: 'user', text }]
    })
    setIsProcessing(true)
    scrollToBottom()

    clientRef.current.sendMessage(text, makeCallbacks())
  }, [inputText, isProcessing, scrollToBottom, makeCallbacks, clear])

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* App Bar */}
      <header className="flex items-center justify-center h-14 border-b border-gray-200 bg-white shrink-0">
        <h1 className="text-base font-semibold text-gray-800">
          Task Assistant
        </h1>
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full px-8 text-center">
            <MessageCircle className="size-16 text-gray-300 mb-4" />
            <p className="text-base font-medium text-gray-500">
              Ask me to do something!
            </p>
            <p className="text-sm text-gray-400 mt-2">
              Try &quot;Delete my account&quot; or &quot;Send the report&quot;
            </p>
          </div>
        ) : (
          <div className="px-4 py-3 space-y-2">
            {messages.map((msg, i): ReactNode =>
              msg.kind === 'a2ui' ? (
                <div key={i} className="flex justify-start py-1">
                  <A2UIRenderer onAction={handleAction} />
                </div>
              ) : (
                <MessageBubble key={i} message={msg as TextMessage} />
              ),
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Progress */}
      {isProcessing && (
        <div className="h-0.5 bg-indigo-500 animate-[pulse_1.5s_ease-in-out_infinite] shrink-0" />
      )}

      {/* Input */}
      <div className="border-t border-gray-200 bg-white px-4 py-3 shrink-0">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isProcessing}
            placeholder={
              isProcessing ? 'Waiting for response...' : 'Type a message...'
            }
            className="flex-1 rounded-full bg-gray-100 border-none px-5 py-2.5 text-sm text-gray-800 placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-400 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            onClick={handleSend}
            disabled={isProcessing || !inputText.trim()}
            className="size-10 rounded-full bg-indigo-500 text-white flex items-center justify-center hover:bg-indigo-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed shrink-0 cursor-pointer"
          >
            <Send className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Message bubble
// ---------------------------------------------------------------------------

type TextMessage = Extract<ChatMessage, { text: string }>

function MessageBubble({ message }: { message: TextMessage }) {
  if (message.kind === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[75%] px-4 py-3 rounded-2xl rounded-br-sm bg-indigo-100 text-indigo-900 text-sm leading-relaxed">
          {message.text}
        </div>
      </div>
    )
  }

  if (!message.text.trim()) return null
  return (
    <div className="flex justify-start">
      <div className="max-w-[75%] px-4 py-3 rounded-2xl rounded-bl-sm bg-gray-200 text-gray-800 text-sm leading-relaxed">
        {message.text}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

export default function App() {
  return (
    <A2UIProvider catalog={customCatalog}>
      <ChatScreen />
    </A2UIProvider>
  )
}
