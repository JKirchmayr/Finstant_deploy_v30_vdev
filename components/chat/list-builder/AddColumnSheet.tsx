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
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/websets/${websetId}/contact-info-enrichment`,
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
      if (response.ok) {
        try {
          const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_prompt: data.description,
              user_id: userId,
              session_id: listSessionId,
            }),
          })

          if (!res.body) throw new Error('No response body')

          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')

            for (const line of lines) {
              if (!line.trim()) continue
              try {
                const data = JSON.parse(line)
                console.log({ data })
              } catch {
                continue
              }
            }
          }
        } catch (error) {
          console.error('❌ Error during streaming:', error)
        }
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
    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/websets/${websetId}/enrichments`,
        {
          method: 'POST',
          headers: {
            'user-id': userId ?? '',
            'list-id': listId ?? '',
            'session-id': listSessionId ?? '',
          },
          body: JSON.stringify({
            webset_id: websetId,
            description: prompt,
            format: outputDataType,
          }),
        }
      )
      const data = await response.json()
      if (response.ok) {
        try {
          const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_prompt: data.description,
              user_id: userId,
              session_id: listSessionId,
            }),
          })

          if (!res.body) throw new Error('No response body')

          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          while (true) {
            const { done, value } = await reader.read()
            if (done) break

            buffer += decoder.decode(value, { stream: true })
            const lines = buffer.split('\n')

            for (const line of lines) {
              if (!line.trim()) continue
              try {
                const data = JSON.parse(line)
                console.log({ data })
              } catch {
                continue
              }
            }
          }
        } catch (error) {
          console.error('❌ Error during streaming:', error)
        }
      }
    } catch (error) {
      console.error('❌ Error during streaming:', error)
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
