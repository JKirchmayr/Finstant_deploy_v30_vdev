'use client'
import { tryParseJSON } from '@/lib/utils'
import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useChatStore } from '@/store/chatStore'
import { v4 } from 'uuid'
import { Message } from './chat.types'
import MainChat from './MainChat'
import { usePathname } from 'next/navigation'
import { Loader } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useStopWebset } from '@/queries/sessions'

const backendURL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:8000'

const Chat = ({
  id,
  isNewSession = true,
  initialMessages = [],
}: {
  id?: string
  isNewSession?: boolean
  initialMessages?: Message[]
}) => {
  const { user, loading } = useAuth()
  const userId = user?.user_id ?? ''
  // console.log({ initialMessages })
  const {
    input,
    append,
    setInput,
    updateListData,
    isStreaming,
    setIsStreaming,
    setIsReading,
    setListProfileData,
    streamListData,
    setIsSearching,
    setMessages,
    clearActiveList,
    openListPanel,
    activeTab,
    setActiveList,
    activeList,
    messages,
    sessionId,
    setSessionId,
  } = useChatStore()

  const [streamingMessage, setStreamingMessage] = useState<string>('')
  const [streamId, setStreamId] = useState<string>('')
  const [websetId, setWebsetId] = useState<string>('')
  const [newColumns, setNewColumns] = useState<any[]>([])
  const [taskId, setTaskId] = useState<number | string>('')
  console.log(isStreaming)

  const endRef = useRef<HTMLDivElement>(null)
  const controllerRef = useRef<AbortController | null>(null)
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const queryClient = useQueryClient()
  const { mutate: stopExa, isPending } = useStopWebset()

  // console.log({ initialMessages })
  useEffect(() => {
    if (!isNewSession && initialMessages.length > 0) {
      setMessages(initialMessages)
      scrollToBottom()
    }
  }, [isNewSession && initialMessages])

  const pathname = usePathname()
  const isCopilot = pathname === '/copilot'

  useEffect(() => {
    if (isCopilot && isNewSession) {
      setSessionId(null)
      setMessages([])
      clearActiveList()
      setIsStreaming(false)
    }
  }, [isCopilot, isNewSession])

  // console.log(!id, isNewSession, isCopilot)

  const handleStopStreaming = () => {
    if (controllerRef.current) {
      controllerRef.current.abort()
      if (sessionId && websetId) {
        stopExa(
          { sessionId: sessionId, userId, webset_id: websetId },
          { onError: e => console.log(e) }
        )
      }
    }
  }

  const scrollToBottom = useCallback(() => {
    if (scrollTimeoutRef.current) return
    scrollTimeoutRef.current = setTimeout(() => {
      const end = endRef.current
      if (end) {
        end.scrollIntoView({ behavior: 'smooth', block: 'end' })
      }
      scrollTimeoutRef.current = null
    }, 100)
    // endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [])

  const handleSend = async (e: React.FormEvent, overrideInput?: string) => {
    let processingBuffer = ''
    e.preventDefault()
    const effectiveInput = ((overrideInput ?? input) || '').trim()
    if (!effectiveInput || !userId.trim() || isStreaming) return

    const promptToSend = effectiveInput

    setStreamingMessage('')

    setStreamId('')
    setWebsetId('')
    const uuid = v4()
    let listMeta: {
      title: string
      type: 'company' | 'investor' | 'transaction' | 'people'
      itemCount: number
    } | null = null
    let schemaColumns: any[] = []
    const listMap = new Map<string, any>()

    append({ role: 'user', content: promptToSend })
    // clear global input state after submission
    setInput('')
    scrollToBottom()
    setIsStreaming(true)
    console.log('isStreaming -> true (handleTaskId)')
    setIsReading(false)
    setIsSearching('streaming')

    //setIsCanvasOpen(false)
    controllerRef.current = new AbortController()

    try {
      const response = await fetch(`${backendURL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          'Cache-Control': 'no-cache',
        },
        body: JSON.stringify({
          user_prompt: promptToSend,
          user_id: userId,
          session_id: sessionId,
          toggle_input: activeTab,
        }),
        signal: controllerRef.current.signal,
      })

      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader available.')

      const decoder = new TextDecoder()

      // let listCardTitle = 'Company List'
      let leftoverChunk = ''
      let finalEventReceived = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          if (processingBuffer.trim()) {
            append({ role: 'assistant', content: processingBuffer })
            processingBuffer = ''
          }
          if (listMap.size > 0) {
            updateListData(uuid, Array.from(listMap.values()), schemaColumns)
          }
          // // Ensure UI streaming flag is cleared immediately when the stream ends
          // setIsStreaming(false)
          // console.log('isStreaming -> false (stream done)')
          finalEventReceived = true
          break
        }

        leftoverChunk += decoder.decode(value, { stream: true })
        const events = leftoverChunk.split('\n\n')
        leftoverChunk = events.pop() || ''

        for (const event of events) {
          if (!event.trim() || !event.startsWith('data:')) continue
          const cleaned = event.replace(/^data:/, '').trim()
          const parsed = tryParseJSON(cleaned)
          if (!parsed) continue

          const { data, event: eventType } = parsed
          // console.log({ data, eventType })
          scrollToBottom()
          if (parsed?.data?.session_id && !sessionId) {
            setSessionId(parsed.data.session_id)
          }
          if (!id && isNewSession && isCopilot) {
            window.history.replaceState({}, '', `/sessions/${parsed.data.session_id}`)
          }

          if (eventType === 'loading') {
            setIsSearching('searching')
          }

          //----New event for ending search------
          if (eventType === 'WEBSET_IDLE') {
            setIsSearching('idle')
          }

          if (data?.meta?.stage === 'final') {
            setIsSearching('idle')
            setIsReading(false)
            if (!id && sessionId && isCopilot) {
              window.history.replaceState({}, '', `/sessions/${sessionId}`)
            }
            if (processingBuffer.trim()) {
              append({ role: 'assistant', content: processingBuffer })
              processingBuffer = ''
              setIsStreaming(false)
            }
            if (listMap.size > 0) {
              const finalListData = Array.from(listMap.values())
              updateListData(uuid, finalListData, schemaColumns)
            }
            break
          }

          //------if searching web-------
          if (eventType === 'web_search') {
            const webSearchStage = data?.meta?.stage
            if (webSearchStage === 'init') {
              setIsSearching('web')
            }
          }

          if (eventType === 'text') {
            if (data?.meta?.stage === 'processing' || data?.meta?.stage === 'summary') {
              setIsSearching('idle')
              processingBuffer += data?.text || ''
              setStreamingMessage(processingBuffer)
            }
          }

          if (eventType === 'list_card') {
            if (processingBuffer.trim()) {
              append({ role: 'assistant', content: processingBuffer })
              processingBuffer = ''
              setStreamingMessage('')
            }
            const listCardData = data || {}
            const itemCount = listCardData.estimated_list_item_count || 0
            const listCardTitle = listCardData.list_title || 'List'
            const entityType = listCardData.entity_type || 'company'
            const taskId = listCardData.task_id || ''

            setIsSearching('idle')
            listMeta = { title: listCardTitle, type: entityType, itemCount }
            // Open panel in loading state without columns; will update when list_schema arrives
            // openListPanel(uuid, listCardTitle, [], itemCount, entityType, [], true)
            // setListProfileData([])
            setIsSearching('searching')
            append({
              id: uuid,
              role: 'inline_list_card',
              content: '',
              data: {
                profile: {
                  title: listCardTitle,
                  estimated_list_item_count: itemCount,
                  type: entityType,
                  columns: schemaColumns,
                },
                list: [],
              },
            })
            // If taskId is present, handle it separately
            if (taskId) {
              // pass the message uuid so the task stream updates the same inline card
              handleTaskId(taskId, listMeta, parsed.data.session_id, uuid)
              break
            }
          }
        }
        console.log('absd')
        if (finalEventReceived) {
          break // This will exit the 'while' loop
        }
      }
    } catch (error) {
      console.error('❌ Error during streaming:', error)
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          append({
            role: 'assistant',
            content: processingBuffer,
          })
          append({
            role: 'assistant',
            content: '***Manually stopped the request.*** 🚫',
          })
          if (listMap.size > 0) {
            const finalListData = Array.from(listMap.values())
            updateListData(uuid, finalListData, schemaColumns)
          }
        } else {
          append({
            role: 'assistant',
            content: `Error: ${error.message}`,
          })
          scrollToBottom()
        }
      } else {
        append({
          role: 'assistant',
          content: 'An error occurred while processing your request.',
        })
      }

      // setIsStreaming(false)
      setStreamingMessage('')
      controllerRef.current = null
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
        scrollTimeoutRef.current = null
      }
    } finally {
      // console.log('finally')
      // if (!id && sessionId && isCopilot) {
      //   window.history.replaceState({}, '', `/sessions/${sessionId}`)
      // }
      // if (!taskId) {
      //   queryClient.invalidateQueries({ queryKey: ['sessions'] })
      //   setIsStreaming(false)
      //   setIsSearching('idle')
      //   setStreamingMessage('')
      //   setIsReading(false)
      //   controllerRef.current = null
      //   if (scrollTimeoutRef.current) {
      //     clearTimeout(scrollTimeoutRef.current)
      //     scrollTimeoutRef.current = null
      //   }
      // }
    }
  }

  console.log({ sessionId })

  const handleTaskId = async (
    taskId: number | string,
    listMeta: {
      title: string
      type: 'company' | 'investor' | 'transaction' | 'people'
      itemCount: number
    } | null,
    sessionId: string,
    messageId?: string
  ) => {
    if (!taskId || !listMeta) return
    console.log('task started', taskId)
    let processingBuffer = ''
    const uuid = messageId ?? v4()
    let schemaColumns: any[] = []
    const listMap = new Map<string, any>()
    setIsStreaming(true)

    try {
      const response = await fetch(`${backendURL}/api/tasks/${taskId}/stream`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          'Cache-Control': 'no-cache',
          'user-id': userId,
          'session-id': sessionId || '',
        },

        // signal: controllerRef.current.signal,
      })

      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader available.')

      const decoder = new TextDecoder()

      // let listCardTitle = 'Company List'
      let leftoverChunk = ''
      let finalEventReceived = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          if (processingBuffer.trim()) {
            append({ role: 'assistant', content: processingBuffer })
            processingBuffer = ''
          }
          if (listMap.size > 0) {
            updateListData(uuid, Array.from(listMap.values()), schemaColumns)
          }
          finalEventReceived = true
          break
        }

        leftoverChunk += decoder.decode(value, { stream: true })
        const events = leftoverChunk.split('\n\n')
        leftoverChunk = events.pop() || ''

        for (const event of events) {
          if (!event.trim() || !event.startsWith('data:')) continue
          const cleaned = event.replace(/^data:/, '').trim()
          const parsed = tryParseJSON(cleaned)
          if (!parsed) continue

          const { data, event: eventType } = parsed
          console.log({ data, eventType })
          scrollToBottom()
          if (parsed?.data?.session_id && !sessionId) {
            setSessionId(parsed.data.session_id)
          }

          if (data?.meta?.stage === 'final') {
            setIsSearching('idle')
            setIsStreaming(false)
            setIsReading(false)
            if (!id && sessionId && isCopilot) {
              window.history.replaceState({}, '', `/sessions/${sessionId}`)
            }
            if (processingBuffer.trim()) {
              append({ role: 'assistant', content: processingBuffer })
              processingBuffer = ''
              setIsStreaming(false)
            }
            if (listMap.size > 0) {
              const finalListData = Array.from(listMap.values())
              updateListData(uuid, finalListData, schemaColumns)
            }
            break
          }

          if (eventType === 'list_schema') {
            const listSchemaData = data || {}
            schemaColumns = Array.isArray(listSchemaData?.columns) ? listSchemaData.columns : []

            // Update active list with columns
            if (listMeta) {
              openListPanel(
                uuid,
                listMeta.title,
                [],
                listMeta.itemCount,
                listMeta.type,
                schemaColumns,
                false
              )
            }
            const currentList = Array.from(listMap.values())
            // update the inline message that represents this list (if present)
            updateListData(uuid, currentList, schemaColumns)
            streamListData(currentList)

            if (schemaColumns.length > 0) {
              setIsReading(true)
              setNewColumns(schemaColumns)
            }
          }

          if (eventType === 'list_row_cells' || eventType === 'list_row_evaluation') {
            const rowData = data || {}

            const itemId = rowData.ITEM_ID || rowData.webset_item_id

            if (rowData?.WEBSET_ID && !websetId) {
              setWebsetId(rowData?.WEBSET_ID)
            }

            if (itemId) {
              const mapKey = itemId.toLowerCase()
              const currentEntity = listMap.get(mapKey) || {}

              listMap.set(mapKey, {
                ...currentEntity,
                ...rowData,
              })

              const currentList = Array.from(listMap.values())
              streamListData(currentList)
              // keep the inline message in sync with incoming rows
              updateListData(uuid, currentList, schemaColumns)
            }
          }
          if (eventType === 'task_completed') {
            setIsStreaming(false)
          }
        }
      }
    } catch (error) {
      console.error('❌ Error during streaming:', error)
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          append({
            role: 'assistant',
            content: processingBuffer,
          })
          append({
            role: 'assistant',
            content: '***Manually stopped the request.*** 🚫',
          })
          if (listMap.size > 0) {
            const finalListData = Array.from(listMap.values())
            updateListData(uuid, finalListData, schemaColumns)
          }
        } else {
          append({
            role: 'assistant',
            content: `Error: ${error.message}`,
          })
          scrollToBottom()
        }
      } else {
        append({
          role: 'assistant',
          content: 'An error occurred while processing your request.',
        })
      }

      setIsStreaming(false)
      setStreamingMessage('')
      controllerRef.current = null
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
        scrollTimeoutRef.current = null
      }
    } finally {
      if (!id && sessionId && isCopilot) {
        window.history.replaceState({}, '', `/sessions/${sessionId}`)
      }
      queryClient.invalidateQueries({ queryKey: ['sessions'] })
      setIsStreaming(false)
      setIsSearching('idle')
      setStreamingMessage('')
      setIsReading(false)
      controllerRef.current = null
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
        scrollTimeoutRef.current = null
      }
    }
  }

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current)
      }
    }
  }, [])

  if (!!id && initialMessages?.length === 0) {
    return (
      <div className="flex flex-1 min-h-0 h-full justify-center items-center">
        <Loader className="animate-spin" />
      </div>
    )
  }

  return (
    <MainChat
      handleStopStreaming={handleStopStreaming}
      endRef={endRef}
      streamingMessage={streamingMessage}
      handleSend={handleSend}
      userId={userId}
      isPending={isPending}
      handleInputChange={e => {
        setInput(e.target.value)
      }}
    />
  )
}

export default React.memo(Chat)
