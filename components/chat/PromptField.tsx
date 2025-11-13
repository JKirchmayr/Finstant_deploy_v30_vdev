import { cn } from '@/lib/utils'
import { ArrowUp, AtSign, ChevronDown, Loader2, Paperclip } from 'lucide-react'
import React from 'react'
import { useRef, useState, useEffect } from 'react'
import { useChatStore } from '@/store/chatStore'
import { AnimatePresence, motion } from 'framer-motion'

export const PromptField = ({
  handleSend,
  input,
  isLoading,
  messages,
  onStop,
}: {
  handleSend: any
  input: string
  isLoading: any
  onStop: () => void
  messages: any
}) => {
  const { setInput } = useChatStore()
  const { activeTab, setActiveTab } = useChatStore()
  const [isTextareaFocused, setIsTextareaFocused] = useState(false)
  // keep a local input while typing to avoid global store churn
  const [localInput, setLocalInput] = useState<string>(input || '')
  const formRef = useRef<HTMLFormElement | null>(null)

  // if the external `input` prop changes (programmatic), keep local in sync
  useEffect(() => {
    if (input !== undefined && input !== localInput) setLocalInput(input)
  }, [input])

  const suggestionExamples = [
    'List investors investing in German SaaS companies',
    'Find IT services companies in Germany with <50 employees',
    'List M&A transactions in the German SaaS Industry',
  ]

  const internalHandleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!localInput.trim()) return
    setInput(localInput)
    setLocalInput('')
    await handleSend(e, localInput)
  }

  return (
    <div className="relative">
      <AnimatePresence>
        {isTextareaFocused && messages.length <= 0 && (
          <motion.div
            className={cn(
              'absolute origin-bottom inset-x-0 -top-29 z-10 transition-all duration-300 ease-out'
            )}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.3 }}
            key="suggestions"
          >
            <div className="rounded-lg border border-border bg-background p-3">
              <p className="text-xs font-medium text-muted-foreground mb-1">Examples:</p>
              <ul className="space-y-1 text-xs text-foreground/80">
                {suggestionExamples.map(example => (
                  <li
                    key={example}
                    className="border-b border-border/60 pb-1 last:border-none last:pb-0 cursor-pointer hover:bg-accent/50"
                    onClick={() => {
                      // set both local and store so UI and global state are consistent
                      setLocalInput(example)
                      setInput(example)
                    }}
                  >
                    {example}
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <form
        ref={formRef}
        onSubmit={internalHandleSend}
        className="focus-within:border-gray-300 bg-background border-gray-300 relative rounded-xl border transition-shadow z-20"
      >
        <div className="@container/textarea bg-background relative z-10 grid min-h-[100px] rounded-xl overflow-hidden">
          <div className="px-3 pt-1">
            <div className="grid grid-cols-3 text-xs p-1 w-full rounded-md gap-2 bg-accent/60">
              <button
                type="button"
                className={cn(' h-7 rounded-md cursor-pointer hover:border border-border', {
                  'shadow-[0px_0px_5px_2px_#cbd5e0] hover:bg-muted': activeTab === 'create_table',
                })}
                onClick={() => setActiveTab('create_table')}
              >
                Create Table
              </button>
              <button
                type="button"
                className={cn(' h-7 rounded-md cursor-pointer hover:border border-border', {
                  'shadow-[0px_0px_5px_2px_#cbd5e0] hover:bg-muted': activeTab === 'research',
                })}
                onClick={() => setActiveTab('research')}
              >
                Research
              </button>
              <button
                type="button"
                className={cn(' h-7 rounded-md cursor-pointer hover:border border-border', {
                  'shadow-[0px_0px_5px_2px_#cbd5e0] hover:bg-muted': activeTab === 'edit_table',
                })}
                onClick={() => setActiveTab('edit_table')}
              >
                Edit Table
              </button>
            </div>
          </div>
          <textarea
            value={localInput}
            onChange={e => setLocalInput(e.target.value)}
            autoFocus
            rows={4}
            onFocus={() => setIsTextareaFocused(true)}
            onBlur={() => {
              setTimeout(() => {
                setIsTextareaFocused(false)
              }, 200)
            }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                formRef.current?.requestSubmit()
              }
            }}
            placeholder="Enter your prompt here..."
            data-enhancing="false"
            id="chat-main-textarea"
            name="content"
            className={cn(
              'resize-none max-h-[160px] overflow-auto w-full flex-1 p-3 pb-1.5 text-xs outline-none ring-0 placeholder:text-gray-500'
              // { "max-h-[150px]": messages.length > 0 }
            )}
          />
          <div className="flex justify-between gap-2 pb-2 px-2">
            <div className="ml-auto flex items-center gap-1">
              <button
                className="inline-flex shrink-0 cursor-pointer select-none items-center text-xs font-normal justify-center gap-1.5 whitespace-nowrap text-nowrap border-none outline-none transition-all  [&>svg]:pointer-events-none [&>svg]:size-4 [&_svg]:shrink-0  text-background bg-foreground hover:bg-gray-700 px-3 py-1 rounded"
                type={isLoading ? 'button' : 'submit'}
                disabled={!localInput.trim().length && !isLoading}
                onClick={isLoading ? onStop : undefined}
              >
                {isLoading ? (
                  <span className="flex items-center gap-1">
                    <Loader2 className="animate-spin size-4 [animation-duration:0.3s]" />
                    <span>Stop</span>
                  </span>
                ) : (
                  'Create List'
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  )
}
