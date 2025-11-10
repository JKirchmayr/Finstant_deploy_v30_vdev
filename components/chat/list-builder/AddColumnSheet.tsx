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

const dataTypes = ['text', 'number', 'date', 'link']

export function AddColumnSheet() {
  const { activeList, setActiveList, activeListMessageId, messages, setMessages, activeListData } =
    useChatStore()
  const { setIsAddColumnSheetOpen, isAddColumnSheetOpen } = useTableMatrix()
  const [selectedTab, setSelectedTab] = useState<'available-fields' | 'data-discovery'>(
    'available-fields'
  )
  const [columns, setColumns] = useState<SchemaColumnType[]>([])
  const [outputDataType, setOutputDataType] = useState<string>('text')
  const [prompt, setPrompt] = useState<string>('')
  // console.log({ activeListData })
  const availableColumns =
    activeList?.columns?.filter((column: SchemaColumnType) => column.default_visible === false) ||
    []
  const handleSave = () => {
    if (!availableColumns) {
      setIsAddColumnSheetOpen(false)
      return
    }
    // const existing = Array.isArray(activeList?.columns)
    //   ? (activeList.columns as SchemaColumnType[])
    //   : []

    // let maxIdNum = existing
    //   .map(col => parseInt(String(col.column_id).replace(/[^0-9]/g, ''), 10))
    //   .filter(n => !Number.isNaN(n))
    //   .reduce((a, b) => Math.max(a, b), 0)

    // let maxPosition = existing
    //   .map(col => Number(col.column_position) || 0)
    //   .reduce((a, b) => Math.max(a, b), 0)

    // const usedIds = new Set(existing.map(col => col.column_id))
    // const usedPositions = new Set(existing.map(col => col.column_position))
    // const existingKeys = new Set(existing.map(col => col.key))
    // const newKeys = new Set<string>()

    // const adjustedNewColumns: SchemaColumnType[] = []
    // for (const col of columns) {
    //   // Skip duplicates by key (already present or repeated in selection)
    //   if (existingKeys.has(col.key) || newKeys.has(col.key)) continue

    //   let updated: SchemaColumnType = { ...col }

    //   // Resolve ID/position conflicts against existing/added
    //   if (usedIds.has(updated.column_id) || usedPositions.has(updated.column_position)) {
    //     maxIdNum += 1
    //     maxPosition += 1
    //     updated = {
    //       ...updated,
    //       column_id: `c${maxIdNum}`,
    //       column_position: maxPosition,
    //     }
    //   }

    //   usedIds.add(updated.column_id)
    //   usedPositions.add(updated.column_position)
    //   newKeys.add(updated.key)
    //   adjustedNewColumns.push(updated)
    // }

    // const merged = [...existing, ...adjustedNewColumns]

    // slected columns default_visible to true

    const newCols = columns.map(column => ({ ...column, default_visible: true }))

    const merged = activeList.columns.map(column =>
      newCols.find(newCol => newCol.key === column.key)
        ? { ...column, default_visible: true }
        : column
    )
    // console.log({ merged })
    setMessages(
      messages.map(message =>
        message.id === activeListMessageId
          ? { ...message, data: { ...message.data, columns: merged } }
          : message
      )
    )
    setActiveList(activeList.title, activeList.type, merged, activeList.isLoading)
    setColumns([])
    setIsAddColumnSheetOpen(false)
  }

  //   console.log({ activeListMessageId })

  useEffect(() => {
    setColumns([])
  }, [isAddColumnSheetOpen])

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
                type="multiple"
                className="grid grid-cols-2 gap-2"
                size="sm"
                variant="default"
              >
                {availableColumns.map(column => (
                  <ToggleGroupItem
                    value={column.column_id}
                    key={column.column_id}
                    className="cursor-pointer rounded-sm border  "
                    onClick={() => setColumns([...columns, column])}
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
            onClick={handleSave}
          >
            Save changes
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
