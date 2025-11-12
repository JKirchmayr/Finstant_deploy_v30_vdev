'use client'
import React from 'react'
import { PromptField } from '@/components/chat/PromptField'
import { TabKey } from './Suggestions'
import { Messages } from './Messages'
import { useChatStore } from '@/store/chatStore'
import { AnimatePresence, motion } from 'framer-motion'
import ListBuilder from './list-builder'
import { NoList } from './list-builder/NoList'
import { TableMatrixProvider } from './TableMatrixContext'
import { EntityPopup } from './list-builder/EntityDetails'

interface MainChatProps {
  handleSend: (e: React.FormEvent, overrideInput?: string) => Promise<void>
  handleInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  handleStopStreaming: () => void
  endRef: React.RefObject<HTMLDivElement>
  streamingMessage: string
  userId: string
  isPending: boolean
}

export default function MainChat({
  handleSend,
  handleStopStreaming,
  endRef,
  streamingMessage,
  userId,
  isPending,
}: MainChatProps) {
  const { messages, input, setInput, isStreaming, activeListData, activeList, isCopilotOpen } =
    useChatStore()

  return (
    <TableMatrixProvider>
      <div className="flex h-full overflow-hidden relative ">
        <AnimatePresence initial={false}>
          {isCopilotOpen && (
            <motion.div
              key="copilot-panel"
              className="flex flex-col h-full min-h-0 "
              style={{ width: isCopilotOpen ? '30%' : '0%' }}
              initial={{ opacity: 0, width: 0 }}
              animate={{ opacity: 1, width: '30%' }}
              exit={{ opacity: 0, width: 0 }}
              transition={{ duration: 0.1 }}
            >
              <div className="flex-1 min-h-0 flex flex-col">
                <Messages
                  messages={messages}
                  isStreaming={isStreaming}
                  streamingMessage={streamingMessage}
                  endRef={endRef}
                  userId={userId}
                />
              </div>
              <div className="flex-shrink-0 p-2 bg-background min-h-fit">
                <PromptField
                  handleSend={handleSend}
                  input={input}
                  isLoading={isStreaming}
                  messages={messages}
                  onStop={handleStopStreaming}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          <div className="flex-1 relative" style={{ width: isCopilotOpen ? '70%' : '100%' }}>
            {!activeList.title ? <NoList /> : <ListBuilder />}
          </div>
        </AnimatePresence>
        <EntityPopup />
      </div>
    </TableMatrixProvider>
  )
}
