import { Button } from '@/components/ui/button'
import { ButtonGroup } from '@/components/ui/button-group'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useChatStore } from '@/store/chatStore'
import { useEffect, useMemo, useState } from 'react'
import { SchemaColumnType } from '../chat.types'
import { useTableMatrix } from '../TableMatrixContext'
import { tryParseJSON } from '@/lib/utils'
import { useAuthStore } from '@/store/authStore'
import { toast } from 'sonner'
import { v4 } from 'uuid'

const dataTypes = ['text', 'number', 'date', 'link']

export function AddColumnSheet() {
  const { user } = useAuthStore()
  const { activeList, activeListMessageId, messages, setMessages, activeListData, sessionId } =
    useChatStore()
  const { setIsAddColumnSheetOpen, isAddColumnSheetOpen } = useTableMatrix()
  const [selectedTab, setSelectedTab] = useState<'available-fields' | 'data-discovery'>(
    'available-fields'
  )
  const [columns, setColumns] = useState<SchemaColumnType | null>(null)
  const [outputDataType, setOutputDataType] = useState<string>('text')
  const [prompt, setPrompt] = useState<string>('')
  // console.log({ activeListData })
  const userId = user?.user_id ?? ''
  const listId =
    Array.isArray(activeListData) &&
    activeListData.length > 0 &&
    typeof activeListData[0] === 'object'
      ? ((activeListData[0] as { list_id?: string }).list_id ?? null)
      : null
  const websetId =
    Array.isArray(activeListData) &&
    activeListData.length > 0 &&
    typeof activeListData[0] === 'object'
      ? ((activeListData[0] as { webset_id?: string }).webset_id ?? null)
      : null

  const listSessionId =
    Array.isArray(activeListData) &&
    activeListData.length > 0 &&
    typeof activeListData[0] === 'object'
      ? ((activeListData[0] as { session_id?: string }).session_id ?? null)
      : null
  // console.log({ activeList })
  const availableColumns =
    activeList?.columns?.filter((column: SchemaColumnType) => column.default_visible === false) ||
    []
  // const handleSave = () => {
  //   if (!availableColumns) {
  //     setIsAddColumnSheetOpen(false)
  //     return
  //   }

  //   const newCols = columns.map(column => ({ ...column, default_visible: true }))

  //   const merged = activeList.columns.map(column =>
  //     newCols.find(newCol => newCol.key === column.key)
  //       ? { ...column, default_visible: true }
  //       : column
  //   )
  //   // console.log({ merged })
  //   setMessages(
  //     messages.map(message =>
  //       message.id === activeListMessageId
  //         ? { ...message, data: { ...message.data, columns: merged } }
  //         : message
  //     )
  //   )
  //   setActiveList(activeList.title, activeList.type, merged, activeList.isLoading)
  //   setColumns([])
  //   setIsAddColumnSheetOpen(false)
  // }

  //   console.log({ activeListMessageId })
  // console.log({ listId, websetId, userId, sessionId, listSessionId })

  const handleSend = async () => {
    const listMap = new Map<string, any>()
    if (!websetId || !listId) {
      toast.error('Please select a list and webset to send the request.')
      return
    }
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/enrichments/websets/${websetId}/contact-info`,
        {
          method: 'POST',
          headers: {
            'user-id': userId ?? '',
            'session-id': listSessionId ?? '',
            'list-id': listId ?? '',
          },
        }
      )
      const data = await response.json()
      if (data?.task_id) {
        handleTaskId(data.task_id)
        return
      }
    } catch (error) {
      console.error('❌ Error during streaming:', error)
    }
  }
  const handleDiscoverData = async () => {
    const listMap = new Map<string, any>()
    if (!websetId || !listId) {
      toast.error('Please select a list and webset to send the request.')
      return
    }
    if (!prompt.trim()) {
      toast.error('Please enter a description for the data discovery request.')
      return
    }
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/enrichments/websets/${websetId}/custom`,
        {
          method: 'POST',
          headers: {
            'user-id': userId ?? '',
            'list-id': listId ?? '',
            'session-id': listSessionId ?? '',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            webset_id: websetId,
            description: prompt,
            format: outputDataType,
          }),
        }
      )
      if (!response.ok) {
        const errorData = await response.json().catch(() => null)
        const message =
          errorData?.detail || errorData?.message || `Request failed with status ${response.status}`
        toast.error(message)
        return
      }
      const data = await response.json()
      setIsAddColumnSheetOpen(false)
      if (data?.task_id) {
        handleTaskId(data.task_id)
        return
      }
      toast.error('Unexpected response from server. Please try again.')
    } catch (error) {
      console.error('❌ Error during streaming:', error)
    }
  }

  const handleTaskId = async (taskId: number | string) => {
    console.log({ taskId })
    if (!taskId) return
    console.log('task started', taskId)
    let processingBuffer = ''
    const uuid = v4()
    let schemaColumns: any[] = []
    const listMap = new Map<string, any>()

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/tasks/${taskId}/stream`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'text/event-stream',
            'Cache-Control': 'no-cache',
            'user-id': userId ?? '',
            'session-id': listSessionId ?? '',
          },

          // signal: controllerRef.current.signal,
        }
      )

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
          // if (processingBuffer.trim()) {
          //   append({ role: 'assistant', content: processingBuffer })
          //   processingBuffer = ''
          // }
          // if (listMap.size > 0) {
          //   updateListData(uuid, Array.from(listMap.values()), schemaColumns)
          // }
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
          //   scrollToBottom()
          //   if (parsed?.data?.session_id && !sessionId) {
          //     setSessionId(parsed.data.session_id)
          //   }

          //   if (eventType === 'loading') {
          //     setIsSearching('searching')
          //   }

          //   //----New event for ending search------
          //   if (eventType === 'WEBSET_IDLE') {
          //     setIsSearching('idle')
          //   }

          //   if (data?.meta?.stage === 'final') {
          //     setIsSearching('idle')
          //     setIsReading(false)
          //     if (!id && sessionId && isCopilot) {
          //       window.history.replaceState({}, '', `/sessions/${sessionId}`)
          //     }
          //     if (processingBuffer.trim()) {
          //       append({ role: 'assistant', content: processingBuffer })
          //       processingBuffer = ''
          //       setIsStreaming(false)
          //     }
          //     if (listMap.size > 0) {
          //       const finalListData = Array.from(listMap.values())
          //       updateListData(uuid, finalListData, schemaColumns)
          //     }
          //     break
          //   }

          //   //------if searching web-------
          //   if (eventType === 'web_search') {
          //     const webSearchStage = data?.meta?.stage
          //     if (webSearchStage === 'init') {
          //       setIsSearching('web')
          //     }
          //   }

          //   if (eventType === 'text') {
          //     if (data?.meta?.stage === 'processing' || data?.meta?.stage === 'summary') {
          //       setIsSearching('idle')
          //       processingBuffer += data?.text || ''
          //       setStreamingMessage(processingBuffer)
          //     }
          //   }

          //   if (eventType === 'list_schema') {
          //     const listSchemaData = data || {}
          //     schemaColumns = Array.isArray(listSchemaData?.columns) ? listSchemaData.columns : []

          //     // Update active list with columns
          //     if (listMeta) {
          //       openListPanel(
          //         uuid,
          //         listMeta.title,
          //         [],
          //         listMeta.itemCount,
          //         listMeta.type,
          //         schemaColumns,
          //         false
          //       )
          //     }
          //     if (schemaColumns.length > 0) {
          //       setIsReading(true)
          //       setNewColumns(schemaColumns)
          //     }
          //   }

          //   if (eventType === 'list_row_cells' || eventType === 'list_row_evaluation') {
          //     const rowData = data || {}

          //     const itemId = rowData.ITEM_ID || rowData.webset_item_id

          //     if (rowData?.WEBSET_ID && !websetId) {
          //       setWebsetId(rowData?.WEBSET_ID)
          //     }

          //     if (itemId) {
          //       const mapKey = itemId.toLowerCase()
          //       const currentEntity = listMap.get(mapKey) || {}

          //       listMap.set(mapKey, {
          //         ...currentEntity,
          //         ...rowData,
          //       })

          //       streamListData(Array.from(listMap.values()))
          //     }
          //   }
        }
        if (finalEventReceived) {
          break // This will exit the 'while' loop
        }
      }
    } catch (error) {
      console.error('❌ Error during streaming:', error)
      //   if (error instanceof Error) {
      //     if (error.name === 'AbortError') {
      //       append({
      //         role: 'assistant',
      //         content: processingBuffer,
      //       })
      //       append({
      //         role: 'assistant',
      //         content: '***Manually stopped the request.*** 🚫',
      //       })
      //       if (listMap.size > 0) {
      //         const finalListData = Array.from(listMap.values())
      //         updateListData(uuid, finalListData, schemaColumns)
      //       }
      //     } else {
      //       append({
      //         role: 'assistant',
      //         content: `Error: ${error.message}`,
      //       })
      //       scrollToBottom()
      //     }
      //   } else {
      //     append({
      //       role: 'assistant',
      //       content: 'An error occurred while processing your request.',
      //     })
      //   }

      //   setIsStreaming(false)
      //   setStreamingMessage('')
      //   controllerRef.current = null
      //   if (scrollTimeoutRef.current) {
      //     clearTimeout(scrollTimeoutRef.current)
      //     scrollTimeoutRef.current = null
      //   }
      // } finally {
      //   if (!id && sessionId && isCopilot) {
      //     window.history.replaceState({}, '', `/sessions/${sessionId}`)
      //   }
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
    }
  }

  // useEffect(() => {
  //   setColumns(null)
  // }, [isAddColumnSheetOpen])

  return (
    <Sheet open={isAddColumnSheetOpen} onOpenChange={setIsAddColumnSheetOpen}>
      <SheetContent side="right" hideCloseButton>
        <SheetHeader className="px-4 py-2">
          <SheetTitle hidden />
          <ToggleGroup
            type="single"
            value={selectedTab}
            onValueChange={value => {
              if (!value) return
              setSelectedTab(value as 'available-fields' | 'data-discovery')
            }}
            className="w-full grid grid-cols-2 p-1 border-border border bg-accent gap-1"
            variant="outline"
            size="sm"
          >
            <ToggleGroupItem
              value="available-fields"
              className="!rounded-md text-[13px] border-border bg-transparent data-[state=on]:shadow-[0px_0px_5px_3px_rgb(0,0,0,0.1)] data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:hover:bg-background cursor-pointer"
            >
              Available Fields
            </ToggleGroupItem>
            <ToggleGroupItem
              value="data-discovery"
              className="!rounded-md text-[13px] border-border bg-transparent data-[state=on]:shadow-[0px_0px_5px_3px_rgb(0,0,0,0.1)] data-[state=on]:bg-background data-[state=on]:text-foreground data-[state=on]:hover:bg-background cursor-pointer"
            >
              Data Discovery
            </ToggleGroupItem>
          </ToggleGroup>
        </SheetHeader>
        <div className="grid flex-1 auto-rows-min gap-2 px-4">
          {selectedTab === 'available-fields' && (
            <>
              <Label className="text-[13px]">Add Columns:</Label>
              <ToggleGroup
                type="single"
                className="grid grid-cols-2 gap-2"
                size="sm"
                variant="default"
              >
                {availableColumns.map(column => (
                  <ToggleGroupItem
                    value={column.column_id}
                    key={column.column_id}
                    className="cursor-pointer rounded-sm border  "
                    onClick={() => setColumns(column)}
                  >
                    {column.column_name}
                  </ToggleGroupItem>
                ))}
                {availableColumns.length === 0 && (
                  <p className="font-medium col-span-2 text-muted-foreground italic text-[13px]">
                    No new columns available to add
                  </p>
                )}
              </ToggleGroup>
            </>
          )}
          {selectedTab === 'data-discovery' && (
            <div className="flex flex-col gap-6">
              <div className="flex flex-col gap-2">
                <Label className="text-[13px]">Select Output Data Type</Label>
                <ToggleGroup
                  type="single"
                  onValueChange={value => setOutputDataType(value)}
                  variant="default"
                  className="w-full grid-cols-4"
                  size="sm"
                >
                  {dataTypes.map(dataType => (
                    <ToggleGroupItem
                      value={dataType}
                      key={dataType}
                      className="cursor-pointer  border-border border flex-1 capitalize"
                    >
                      {dataType}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              <div className="flex flex-col gap-2">
                <Label className="text-[13px]">Enter your prompt here:</Label>
                <Textarea
                  value={prompt}
                  onChange={e => setPrompt(e.target.value)}
                  className="min-h-36 border-primary/30 resize-none"
                  rows={15}
                />
              </div>
            </div>
          )}
        </div>
        <SheetFooter className="grid grid-cols-2 gap-4">
          <SheetClose asChild>
            <Button variant="secondary">Close</Button>
          </SheetClose>
          <Button
            type="button"
            className="bg-accent text-primary hover:text-background"
            onClick={() => {
              if (selectedTab === 'available-fields') {
                handleSend()
              } else {
                handleDiscoverData()
              }
            }}
          >
            Save changes
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
