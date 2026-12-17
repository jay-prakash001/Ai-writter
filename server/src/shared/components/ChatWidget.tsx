import { useEffect, useRef, useState } from 'react'
import { extractFileContent } from '../../utils/file-extraction'

interface ChatWidgetProps {
  title?: string
  getContext: () => string
  onApply?: (markdown: string) => Promise<void>
}

interface Message {
  role: 'user' | 'assistant'
  content: string
  displayContent?: string
}

function extractProposedDocument(content: string): string | null {
  const openingFence = content.match(/```(?:markdown|md)[^\S\r\n]*(?:\r?\n)/i)
  if (!openingFence || openingFence.index === undefined) return null

  const start = openingFence.index + openingFence[0].length
  const remainder = content.slice(start)
  const closingFence = remainder.match(/(?:^|\r?\n)[ \t]*```[ \t]*(?=\r?$|\r?\n|$)/m)
  if (!closingFence || closingFence.index === undefined) return null

  const proposed = remainder.slice(0, closingFence.index).replace(/^\r?\n/, '').trimEnd()
  return proposed || null
}

function getFileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`
}

export default function ChatWidget({ title = 'Writing assistant', getContext, onApply }: ChatWidgetProps) {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [attachments, setAttachments] = useState<File[]>([])
  const [streaming, setStreaming] = useState(false)
  const [processingFile, setProcessingFile] = useState<string | null>(null)
  const [applyingIndex, setApplyingIndex] = useState<number | null>(null)
  const [decisions, setDecisions] = useState<Record<number, 'accepted' | 'rejected'>>({})
  const listRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const getContextRef = useRef(getContext)
  getContextRef.current = getContext

  useEffect(() => {
    fetch('/api/chat')
      .then(r => r.json())
      .then(data => setEnabled(!!data.enabled))
      .catch(() => setEnabled(false))
  }, [])

  useEffect(() => {
    if (!open || !listRef.current) return
    listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages, open, streaming])

  if (!enabled) return null

  async function send() {
    const text = input.trim()
    if ((!text && attachments.length === 0) || streaming) return
    const filesToRead = attachments
    let nextMessages = messages
    setStreaming(true)

    try {
      const extractedFiles: Array<{ name: string; content: string }> = []
      for (const file of filesToRead) {
        setProcessingFile(file.name)
        extractedFiles.push({ name: file.name, content: await extractFileContent(file) })
      }

      const requestText = text || 'Please inspect the attached file(s) and follow my instructions.'
      const attachmentContext = extractedFiles.map(({ name, content }) =>
        `--- BEGIN ATTACHED FILE: ${name} ---\n${content}\n--- END ATTACHED FILE: ${name} ---`,
      )
      const userMessage: Message = {
        role: 'user',
        content: [requestText, ...attachmentContext].join('\n\n'),
        displayContent: [
          requestText,
          extractedFiles.length > 0 ? `📎 ${extractedFiles.map(file => file.name).join(', ')}` : '',
        ].filter(Boolean).join('\n'),
      }
      nextMessages = [...messages, userMessage]
      setMessages([...nextMessages, { role: 'assistant', content: '' }])
      setInput('')
      setAttachments(current => current.filter(file => !filesToRead.includes(file)))
      setProcessingFile(null)

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages.map(({ role, content }) => ({ role, content })),
          context: getContextRef.current(),
        }),
      })

      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: 'Server error' }))
        setMessages([...nextMessages, { role: 'assistant', content: `⚠ ${err.error}` }])
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let content = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n')
        buffer = parts.pop() ?? ''
        for (const line of parts) {
          if (!line.startsWith('data: ')) continue
          const data = line.slice(6).trim()
          if (data === '[DONE]') continue
          try {
            const parsed = JSON.parse(data)
            if (parsed.token) {
              content += parsed.token
              setMessages([...nextMessages, { role: 'assistant', content }])
            } else if (parsed.error) {
              content = `⚠ ${parsed.error}`
              setMessages([...nextMessages, { role: 'assistant', content }])
            }
          } catch { /* ignore partial JSON */ }
        }
      }
    } catch (err) {
      setMessages([...nextMessages, {
        role: 'assistant',
        content: `⚠ ${err instanceof Error ? err.message : 'Failed'}`,
      }])
    } finally {
      setProcessingFile(null)
      setStreaming(false)
    }
  }

  return (
    <>
      <button
        type="button"
        title={title}
        aria-label={title}
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-8 right-6 z-50 w-11 h-11 rounded-full bg-text-primary text-white text-lg shadow-medium hover:bg-text-secondary transition-colors"
      >
        ✦
      </button>

      {open && (
        <div
          className="fixed bottom-24 right-6 z-50 w-80 max-h-[70vh] flex flex-col bg-white border border-border rounded-lg shadow-elevated overflow-hidden"
          onDragOver={event => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }}
          onDrop={event => {
            event.preventDefault()
            if (streaming) return
            const selected = Array.from(event.dataTransfer.files)
            setAttachments(current => {
              const existingKeys = new Set(current.map(getFileKey))
              return [...current, ...selected.filter(file => !existingKeys.has(getFileKey(file)))]
            })
          }}
        >
          <div className="flex items-center justify-between px-3 py-2 border-b border-border">
            <span className="text-label font-semibold text-text-primary">{title}</span>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setOpen(false)}
              className="text-text-tertiary hover:text-text-primary px-1"
            >
              ×
            </button>
          </div>

          <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[200px]">
            {messages.length === 0 && (
              <p className="text-caption text-text-tertiary text-center py-6">
                Ask anything about this document…
              </p>
            )}
            {messages.map((m, i) => (
              <div key={i}>
                <div
                  className={[
                    'text-body whitespace-pre-wrap rounded-md px-2.5 py-2',
                    m.role === 'user'
                      ? 'bg-text-primary text-white ml-6'
                      : 'bg-surface-subtle text-text-primary mr-6',
                  ].join(' ')}
                >
                  {m.displayContent ?? (m.content || (streaming && i === messages.length - 1 ? '…' : ''))}
                </div>
                {m.role === 'assistant' && !streaming && onApply && extractProposedDocument(m.content) && (
                  decisions[i] ? (
                    <p className="text-caption text-text-tertiary mt-1 mr-6 text-right">
                      {decisions[i] === 'accepted' ? 'Applied to document' : 'Dismissed'}
                    </p>
                  ) : (
                    <div className="flex justify-end gap-2 mt-1 mr-6">
                      <button
                        type="button"
                        disabled={applyingIndex !== null}
                        onClick={() => setDecisions(d => ({ ...d, [i]: 'rejected' }))}
                        className="px-2 py-1 text-caption border border-border rounded-md text-text-secondary hover:bg-surface-subtle disabled:opacity-40"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        disabled={applyingIndex !== null}
                        onClick={async () => {
                          const markdown = extractProposedDocument(m.content)
                          if (!markdown) return
                          setApplyingIndex(i)
                          try {
                            await onApply(markdown)
                            setDecisions(d => ({ ...d, [i]: 'accepted' }))
                          } catch (err) {
                            setMessages(ms => [
                              ...ms,
                              { role: 'assistant', content: `⚠ ${err instanceof Error ? err.message : 'Could not apply changes'}` },
                            ])
                          } finally {
                            setApplyingIndex(null)
                          }
                        }}
                        className="px-2 py-1 text-caption bg-accent text-white rounded-md hover:bg-accent-hover disabled:opacity-40"
                      >
                        {applyingIndex === i ? 'Applying…' : 'Apply changes'}
                      </button>
                    </div>
                  )
                )}
              </div>
            ))}
            {processingFile && (
              <p className="text-caption text-text-tertiary" role="status" aria-live="polite">
                Reading {processingFile}…
              </p>
            )}
          </div>

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-1.5 px-3 pt-2 border-t border-border">
              {attachments.map((file, index) => (
                <span
                  key={getFileKey(file)}
                  className="inline-flex max-w-full items-center gap-1 rounded-md bg-surface-subtle px-2 py-1 text-caption text-text-secondary"
                >
                  <span className="max-w-48 truncate" title={file.name}>{file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    disabled={streaming}
                    onClick={() => setAttachments(current => current.filter((_, i) => i !== index))}
                    className="text-text-tertiary hover:text-text-primary disabled:opacity-40"
                  >
                    ×
                  </button>
                </span>
              ))}
              <p className="w-full text-caption text-text-tertiary">
                Files are extracted in this browser; extracted text is sent to your configured AI provider.
              </p>
            </div>
          )}

          <div className="flex gap-2 p-3 border-t border-border">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.docm,.dotx,.dotm,.xls,.xlsx,.xlsm,.xltx,.xltm,.ppt,.pptx,.pptm,.potx,.potm,.ppsx,.ppsm,.odt,.ods,.odp,.odg,.rtf,.csv,.md,.markdown,.txt,.text,.log,.json,.xml,.yaml,.yml,.tsv,.svg,.html,.htm,.epub,.tex,.latex,.zip,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,image/*"
              className="hidden"
              onChange={event => {
                const selected = Array.from(event.currentTarget.files ?? [])
                setAttachments(current => {
                  const existingKeys = new Set(current.map(getFileKey))
                  return [...current, ...selected.filter(file => !existingKeys.has(getFileKey(file)))]
                })
                event.currentTarget.value = ''
              }}
            />
            <button
              type="button"
              title="Upload files"
              aria-label="Upload files"
              disabled={streaming}
              onClick={() => fileInputRef.current?.click()}
              className="w-8 h-8 rounded-md border border-border text-text-secondary hover:bg-surface-subtle disabled:opacity-40 flex items-center justify-center"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M5.5 8.5 9.9 4.1a2.1 2.1 0 0 1 3 3l-5.7 5.7a3.2 3.2 0 0 1-4.5-4.5l5.5-5.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  void send()
                }
              }}
              rows={1}
              placeholder={attachments.length > 0 ? 'Add instructions…' : 'Ask anything…'}
              className="flex-1 text-body border border-border rounded-md px-2 py-1.5 resize-none focus:outline-none focus:border-accent"
            />
            <button
              type="button"
              disabled={streaming || (!input.trim() && attachments.length === 0)}
              onClick={() => void send()}
              className="w-8 h-8 rounded-md bg-accent text-white disabled:opacity-40"
            >
              ↑
            </button>
          </div>
        </div>
      )}
    </>
  )
}
