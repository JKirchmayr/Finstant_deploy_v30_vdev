'use client'

import React from 'react'
import { ColumnDef } from '@tanstack/react-table'
import { useChatStore } from '@/store/chatStore'
import { Checkbox } from '@/components/ui/checkbox'
import { DynamicHeader } from './DynamicHeader'
import { DynamicCell } from './DynamicCell'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { SchemaColumnType } from '../chat.types'
import { RowHeightValue } from '@/types/data-grid'
import { useTableMatrix } from '../TableMatrixContext'

const toTitle = (key: string) => {
  if (!key) return ''
  return key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/\b\w/g, s => s.toUpperCase())
}

export const generateColumns = (
  type: 'company' | 'investor' | 'transaction' | 'people',
  rowHeight: RowHeightValue,
  isStreaming: boolean,
  schemaColumnsInput: SchemaColumnType[]
): ColumnDef<any>[] => {
  let columns: ColumnDef<any>[] = [
    {
      id: 'select',
      size: 50,
      maxSize: 50,
      header: ({ table }) => (
        <div className="flex justify-center items-center">
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
            disabled={isStreaming}
            className={isStreaming ? 'cursor-not-allowed' : 'cursor-pointer'}
          />
        </div>
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={value => row.toggleSelected(!!value)}
          aria-label="Select row"
          disabled={isStreaming}
          className={isStreaming ? 'cursor-not-allowed' : 'cursor-pointer'}
        />
      ),
    },
    {
      id: 'rowNumber',
      size: 50,
      maxSize: 50,
      header: () => <p className="w-full text-center">#</p>,
      cell: ({ row }) => (
        <div className="text-center font-medium tabular-nums">{row.index + 1}</div>
      ),
    },
  ]

  const { setIsAddColumnSheetOpen } = useTableMatrix()
  const { isReading } = useChatStore()
  const schemaColumns = Array.isArray(schemaColumnsInput) ? (schemaColumnsInput as any[]) : []
  // icon mapping now handled inside DynamicHeader
  console.log(schemaColumns)
  const sorted = [...schemaColumns].sort(
    (a, b) => (a?.column_position || 0) - (b?.column_position || 0)
  )

  const dynamicCols: ColumnDef<any>[] = sorted.map((schema: SchemaColumnType) => {
    const key = (schema?.key || '').toString()
    const columnId = schema?.column_id || ''
    const label = schema?.column_name || toTitle(key)
    const dataType = (schema?.data_type || '').toString().toLowerCase()
    const meta = schema?.metadata || {}

    if (!key || !columnId) {
      return {
        id: `col_${Math.random().toString(36).slice(2)}`,
        header: () => <span />,
        cell: () => <span />,
      }
    }

    return {
      id: columnId,
      accessorFn: originalRow => {
        const cellData = originalRow?.cells?.[columnId]
        return cellData?.value
      },
      header: ({ column }) => (
        <DynamicHeader
          label={label}
          iconKey={meta.icon}
          sortable={!!meta.sortable}
          filterable={!!meta.filterable}
          column={column}
        />
      ),
      cell: ({ row }) => {
        const cellData = row?.original?.cells?.[columnId] || null
        return (
          <DynamicCell
            cell={cellData}
            rowHeight={rowHeight}
            isStreaming={isStreaming}
            isReading={isReading}
            {...row.original}
          />
        )
      },
      size: key === 'DESCRIPTION' ? 300 : undefined,
      // maxSize: key ==='DESCRIPTION' ? 140 : undefined,
    }
  })

  const addColumns: ColumnDef<any>[] = [
    {
      id: 'addColumn',
      header: () => (
        <Button
          variant="ghost"
          size="icon"
          className="w-full h-7 text-center disabled:cursor-not-allowed "
          disabled={isStreaming}
          onClick={() => setIsAddColumnSheetOpen(true)}
        >
          <Plus />
        </Button>
      ),
      cell: () => <p className="w-full text-center"></p>,
      minSize: 90,
      size: 90,
      maxSize: 90,
    },
  ]

  return [...columns, ...dynamicCols, ...addColumns]
}
