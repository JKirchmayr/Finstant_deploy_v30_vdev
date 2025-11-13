// hooks/useDataEnrichment.ts
import { useChatStore } from '@/store/chatStore'
import { useAuthStore } from '@/store/authStore'
import { useTableMatrix } from '@/components/chat/TableMatrixContext'
import { SchemaColumnType } from '@/components/chat/chat.types'
import { tryParseJSON } from '@/lib/utils'
import { toast } from 'sonner'
import { v4 } from 'uuid'

/**
 * This hook encapsulates all logic for data enrichment API calls,
 * including validation, task polling, and streaming updates to the chat store.
 */
export const useDataEnrichment = () => {
  const { user } = useAuthStore()
  const {
    activeList,
    append,
    activeListData,
    updateListData,
    streamListData,
    setIsStreaming,
    setIsReading,
  } = useChatStore()
  const { setIsAddColumnSheetOpen } = useTableMatrix()

  // --- Derived State ---
  // All ID logic is now encapsulated in the hook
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

  // --- Internal Task Streaming Function ---
  const handleTaskId = async (taskId: number | string) => {
    console.log({ taskId })
    if (!taskId) return
    console.log('task started', taskId)

    const uuid = v4()
    let schemaColumns: SchemaColumnType[] = [] // Give this a proper type
    const listMap = new Map<string, any>()
    setIsStreaming(true)

    // Create an inline list card message
    try {
      const listTitle = activeList?.title || 'List'
      const itemCount = Array.isArray(activeListData) ? activeListData.length : 0
      const entityType = activeList?.type || 'company'

      append({
        id: uuid,
        role: 'inline_list_card',
        content: '',
        data: {
          profile: {
            title: listTitle,
            estimated_list_item_count: itemCount,
            type: entityType,
            columns: [],
          },
          list: [],
        },
      })
    } catch (err) {
      console.warn('Could not append inline list card for AddColumnSheet task stream', err)
    }

    // Handle the streaming response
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
        }
      )

      if (!response.ok) throw new Error(`HTTP ${response.status}: ${response.statusText}`)

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No reader available.')

      const decoder = new TextDecoder()
      let leftoverChunk = ''
      let finalEventReceived = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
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

          if (eventType === 'list_schema') {
            const listSchemaData = data || {}
            schemaColumns = Array.isArray(listSchemaData?.columns) ? listSchemaData.columns : []
            const currentList = Array.from(listMap.values())
            updateListData(uuid, currentList, schemaColumns)
            streamListData(currentList)
          }

          if (eventType === 'list_row_cells' || eventType === 'list_row_evaluation') {
            const rowData = data || {}
            const itemId = rowData.ITEM_ID || rowData.webset_item_id
            setIsReading(true)
            if (itemId) {
              const mapKey = itemId.toLowerCase()
              const currentEntity = listMap.get(mapKey) || {}
              listMap.set(mapKey, { ...currentEntity, ...rowData })

              const currentList = Array.from(listMap.values())
              streamListData(currentList)
              updateListData(uuid, currentList, schemaColumns)
            }
          }
          if (eventType === 'task_completed') {
            setIsStreaming(false)
            setIsReading(false)
          }
        }
        if (finalEventReceived) {
          setIsStreaming(false)
          if (listMap.size > 0) {
            const finalListData = Array.from(listMap.values())
            updateListData(uuid, finalListData, schemaColumns)
          }
          setIsReading(false)
          break
        }
      }
    } catch (error) {
      console.error('❌ Error during streaming:', error)
      setIsStreaming(false)
      setIsReading(false)
      // Handle streaming errors appropriately
    }
  }

  // --- Returned Function 1: Handle "Available Fields" ---
  const handleSend = async () => {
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
        setIsAddColumnSheetOpen(false) // Close sheet on success
      } else {
        toast.error(data?.message || 'Failed to start task.')
      }
    } catch (error) {
      console.error('❌ Error in handleSend:', error)
      toast.error('An error occurred while sending the request.')
    }
  }

  // --- Returned Function 2: Handle "Data Discovery" ---
  const handleDiscoverData = async (prompt: string, outputDataType: string) => {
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
      if (data?.task_id) {
        handleTaskId(data.task_id)
        setIsAddColumnSheetOpen(false) // Close sheet on success
      } else {
        toast.error(data?.message || 'Unexpected response from server. Please try again.')
      }
    } catch (error) {
      console.error('❌ Error in handleDiscoverData:', error)
      toast.error('An error occurred while discovering data.')
    }
  }

  // Expose only the functions the component needs to call
  return { handleSend, handleDiscoverData }
}
