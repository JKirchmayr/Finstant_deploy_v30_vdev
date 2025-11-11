'use client'

import React from 'react'
import { motion } from 'framer-motion'
import ListPanel from './ListPanel'
import { PanelLeftCloseIcon, PanelLeftOpenIcon, Table2Icon } from 'lucide-react'

import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Button } from '@/components/ui/button'
import { useChatStore } from '@/store/chatStore'
import { AddColumnSheet } from './AddColumnSheet'

export default function ListBuilder() {
  const { isCopilotOpen, setIsCopilotOpen, activeListData, activeList } = useChatStore()
  const toggleChatPanel = () => {
    setIsCopilotOpen(!isCopilotOpen)
  }

  return (
    <motion.div
      className="absolute right-0 top-0 z-30 flex h-full w-full flex-col border-l bg-background md:relative "
      // style={{ width: isMobile ? '100%' : !isCopilotOpen ? '100%' : '65%' }}
      initial={{ opacity: 0, x: 0 }}
      animate={{ opacity: 1 }}
      exit={{ x: '100%' }}
      // transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      // exit={{ opacity: 0, width: 0 }}
      // transition={{ duration: 0.1 }}
    >
      <div className="flex items-center justify-start">
        <Tooltip>
          <TooltipTrigger asChild className="hidden md:block">
            <Button
              variant="secondary"
              size="icon"
              className="rounded-none flex justify-center items-center [&_svg]:mx-auto border border-border border-t-0 border-l-0"
              onClick={toggleChatPanel}
              // disabled={isStreaming}
            >
              {isCopilotOpen ? (
                <PanelLeftCloseIcon className="stroke-[1.8px]" />
              ) : (
                <PanelLeftOpenIcon className="stroke-[1.8px]" />
              )}
            </Button>
          </TooltipTrigger>
          {/* <TooltipContent side="left" align="center">
            <p>{!isCopilotOpen ? 'Open Chat Panel' : 'Expand List Panel'}</p>
          </TooltipContent> */}
        </Tooltip>
        <p className="font-medium mb-0 pl-2 flex items-center gap-1 px-4">
          <Table2Icon className="size-4 stroke-[1.8px]" />
          <span>{activeList.title || 'Top 10 ai companies in usa in 2025'}</span>
        </p>
      </div>
      <ListPanel listData={activeListData} title={activeList.title} type={activeList.type} />
      <AddColumnSheet />
    </motion.div>
  )
}
