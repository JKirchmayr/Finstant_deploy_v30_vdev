'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { getLineCount } from '@/utils/table'
import { RowHeightValue } from '@/types/data-grid'
import { ExternalLink, Info } from 'lucide-react'
import { format } from 'date-fns'
import { EntityData } from '../chat.types'
import { useTableMatrix } from '../TableMatrixContext'
import { SourceInfoPopover, DescriptionPopover, CardPopover } from './CellPopover'

function transformRowToEntityData(row: any): EntityData {
  const cells = row?.cells || {}
  const evaluation_data = row?.evaluation_data || {}

  // Find the cell IDs by their KEY.
  const nameCell = Object.values(cells).find((c: any) => c.key === 'NAME') as any
  const descCell = Object.values(cells).find((c: any) => c.key === 'DESCRIPTION') as any

  return {
    NAME: nameCell?.value || 'N/A',
    LOGO: nameCell?.logo || '',
    DESCRIPTION: descCell?.value || '',
    EVALUATIONS: evaluation_data?.evaluations || [],
  }
}

interface CellData {
  column_id: any
  key: string
  value: any
  type: string
  logo?: string
  sources?: Array<{
    snippet?: string
    url?: string
    reasoning?: string
  }>
  reasoning?: string
}

interface DynamicCellProps {
  cell: CellData | null | undefined
  rowHeight: RowHeightValue
  className?: string
  isStreaming: boolean
  isReading: boolean
  [key: string]: any
}

const ensureProtocol = (url?: string) => {
  if (!url) return undefined
  const u = url.trim()
  return u.startsWith('http') ? u : `https://${u}`
}

export function DynamicCell({
  cell,
  rowHeight,
  className,
  isStreaming,
  isReading,
  ...rest
}: DynamicCellProps) {
  const { openEntityPopup } = useTableMatrix()
  const lineCount = getLineCount(rowHeight)

  const isEmpty = !cell || cell.value === null || cell.value === undefined || cell.value === ''

  if (isEmpty && isReading) {
    return <PulseLoading />
  }

  if (!isReading && isEmpty) {
    return <span className={cn('text-muted-foreground', className)}>n/a</span>
  }

  if (isEmpty) {
    return <span className={cn('text-muted-foreground', className)}>n/a</span>
  }

  const cellType = (cell.type || '').toLowerCase()
  const value = cell.value

  console.log({ rest })
  console.log(cell)

  // URL type cell
  if (cellType === 'url') {
    const url = ensureProtocol(value)
    return (
      <Link
        href={url || '#'}
        target="_blank"
        rel="noopener noreferrer"
        className={cn('text-blue-600 hover:underline truncate flex items-center gap-1', className)}
      >
        {value}
        <ExternalLink className="size-3 shrink-0" />
      </Link>
    )
  }

  if (cell.key.toUpperCase() === 'CONTACTS') {
    const cardsFromCell = Array.isArray((cell as any).cards)
      ? (cell as any).cards
      : Array.isArray(value)
        ? value
        : []

    const displayText = typeof value === 'string' ? value : `${cardsFromCell.length} contacts found`

    return (
      <CardPopover
        trigger={
          <div className={cn('flex items-start gap-2 group h-full', className)}>
            <span
              className="whitespace-pre-line align-top flex-1"
              style={{
                WebkitLineClamp: lineCount,
                WebkitBoxOrient: 'vertical',
                display: '-webkit-box',
                overflow: 'hidden',
              }}
            >
              {value}
            </span>
            <Info className="size-3 shrink-0 mt-1 text-muted-foreground group-hover:text-foreground transition-colors" />
          </div>
        }
        cards={cardsFromCell}
        reasoning={cell.reasoning}
        sources={cell.sources}
      />
    )
  }

  // Number type cell
  if (cellType === 'number') {
    return (
      <span className={cn('block h-full whitespace-normal tabular-nums', className)}>
        {typeof value === 'number'
          ? new Intl.NumberFormat().format(value)
          : value || <span className="text-muted-foreground">n/a</span>}
      </span>
    )
  }

  // Date/Datetime type cell
  if (cellType === 'date' || cellType === 'datetime') {
    try {
      const dateValue = typeof value === 'string' ? new Date(value) : value
      return (
        <span className={cn('tabular-nums', className)}>
          {dateValue ? (
            format(dateValue, 'dd/MM/yyyy')
          ) : (
            <span className="text-muted-foreground">n/a</span>
          )}
        </span>
      )
    } catch {
      return <span className={cn('text-muted-foreground', className)}>n/a</span>
    }
  }

  // String type with logo (typically NAME column)
  if ((cell.logo && cellType === 'string') || cell.key.toLowerCase() === 'name') {
    const fallbackUrl = `https://ui-avatars.com/api/?name=${value}&background=random`

    return (
      <button
        className={cn(
          'flex items-center gap-2 text-left hover:underline cursor-pointer',
          className
        )}
        onClick={() => {
          const entity = transformRowToEntityData(rest)
          openEntityPopup(entity)
        }}
      >
        <div className="relative shrink-0">
          <Image
            src={cell?.logo || `https://ui-avatars.com/api/?name=${value}&background=random`}
            alt={value || ''}
            width={24}
            height={24}
            className="rounded object-cover overflow-hidden"
            onError={e => {
              ;(e.currentTarget as HTMLImageElement).src = fallbackUrl
            }}
            unoptimized
          />
        </div>

        <span
          className="whitespace-pre-line align-top flex-1"
          style={{
            WebkitLineClamp: lineCount,
            WebkitBoxOrient: 'vertical',
            display: '-webkit-box',
            overflow: 'hidden',
          }}
        >
          {value}
        </span>
      </button>
    )
  }

  // String type with source information (typically cells with citations)
  if (cell.sources && cell.sources.length > 0 && cellType === 'string') {
    return (
      <SourceInfoPopover
        trigger={
          <div className={cn('flex items-start gap-2 group h-full', className)}>
            <span
              className="whitespace-pre-line align-top flex-1"
              style={{
                WebkitLineClamp: lineCount,
                WebkitBoxOrient: 'vertical',
                display: '-webkit-box',
                overflow: 'hidden',
              }}
            >
              {value}
            </span>
            <Info className="size-3 shrink-0 mt-1 text-muted-foreground group-hover:text-foreground transition-colors" />
          </div>
        }
        sources={cell.sources}
        reasoning={cell.reasoning}
        ensureProtocol={ensureProtocol}
      />
    )
  }

  if (cell.key.toLowerCase() === 'description' && typeof value === 'string') {
    return (
      <DescriptionPopover
        description={value}
        triggerClassName={cn('whitespace-pre-line align-top block', className)}
        textStyle={{
          WebkitLineClamp: lineCount,
          WebkitBoxOrient: 'vertical',
          display: '-webkit-box',
          overflow: 'hidden',
        }}
      />
    )
  }

  // Default string type

  return (
    <span
      className={cn('whitespace-pre-line align-top block', className)}
      style={{
        WebkitLineClamp: lineCount,
        WebkitBoxOrient: 'vertical',
        display: '-webkit-box',
        overflow: 'hidden',
      }}
    >
      {value}
    </span>
  )
}

const PulseLoading = () => {
  return (
    <p className="flex gap-1 items-center animate-pulse">
      <span className="animate-ping size-1 bg-green-600 rounded-full mx-1" />
      Reading
    </p>
  )
}
