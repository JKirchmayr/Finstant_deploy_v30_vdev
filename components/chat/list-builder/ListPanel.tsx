'use client'

import React, { useMemo, useState } from 'react'
import { useChatStore } from '@/store/chatStore'
import { motion } from 'framer-motion'
import { ColumnDef } from '@tanstack/react-table'
import { AddColumnProvider } from '@/context/newColumn'
import { generateColumns } from './columns'
import { useIsMobile } from '@/hooks/use-mobile'
import MatrixDataTable from './MatrixDataTable'
import { RowHeightValue } from '@/types/data-grid'

interface ListBuilderProps {
  listData: any[]
  title: string
  type: 'company' | 'investor' | 'transaction' | 'people'
}

export default function ListPanel({ listData, title, type }: ListBuilderProps) {
  const [rowHeight, setRowHeight] = useState<RowHeightValue>('short')
  const { isStreaming, activeList } = useChatStore()
  const columns = () => generateColumns(type, rowHeight, isStreaming, activeList.columns)


  const initialColumnVisibility = useMemo(() => {
    const visibility: Record<string, boolean> = {
      select: true,
      rowNumber: true,
    }
    for (const col of activeList.columns) {
      // TanStack: false => hidden, true/undefined => visible
      if (col && col.column_id) {
        if (col.default_visible === false) {
          visibility[col.column_id] = false
        } else {
          // leave as true/undefined to keep visible; setting true explicitly is fine
          visibility[col.column_id] = true
        }
      }
    }
    return visibility
  }, [activeList.columns])

  // console.log(columns())

  return (
    <div className="flex-1 overflow-auto pt-3 pb-0 pl-0 pr-0">
      <MatrixDataTable
        data={listData}
        columns={columns()}
        isLoading={(isStreaming && listData.length === 0) || (activeList?.isLoading ?? false)}
        defaultPinnedColumns={['select', 'rowNumber','c1']}
        initialColumnVisibility={initialColumnVisibility}
        rowHeight={rowHeight}
        setRowHeight={setRowHeight}
      />
    </div>
  )
}
