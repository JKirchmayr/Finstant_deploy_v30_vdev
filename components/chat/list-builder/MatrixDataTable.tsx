'use client'

import React, {
  CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import * as XLSX from 'xlsx'
import {
  Column,
  ColumnDef,
  ColumnFiltersState,
  SortingState,
  VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { Download, ListChecks, Maximize2, Minimize2, Plus, Trash } from 'lucide-react'
import { Button } from '@/components/ui/button'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Skeleton } from '@/components/ui/skeleton'
import Image from 'next/image'
import { toast } from 'sonner'
import { useChatStore } from '@/store/chatStore'
import { useIsMobile } from '@/hooks/use-mobile'
import { AddToListDialog, CreateNewListDialog } from './ListDialogs'
import { useDeleteSessionListItems } from '@/queries/sessions'
import { cn } from '@/lib/utils'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { TableRowsIcon } from '@/components/icons/table-icon'
import { useAuthStore } from '@/store/authStore'
import { RowHeightValue } from '@/types/data-grid'
import { useTableMatrix } from '../TableMatrixContext'
import { getLineCount, getRowHeightValue } from '@/utils/table'

interface IChatDataTableProps<T extends any> {
  data: T[]
  columns: ColumnDef<T>[]
  isLoading: boolean
  defaultPinnedColumns?: string[]
  initialColumnVisibility?: VisibilityState
  rowHeight: RowHeightValue
  setRowHeight: (height: RowHeightValue) => void
}

// Helper function to compute pinning styles for columns
const getPinningStyles = <T,>(column: Column<T>): CSSProperties => {
  const isPinned = column.getIsPinned()
  return {
    left: isPinned === 'left' ? `${column.getStart('left')}px` : undefined,
    right: isPinned === 'right' ? `${column.getAfter('right')}px` : undefined,
    position: isPinned ? 'sticky' : 'relative',
    width: column.getSize(),
    zIndex: isPinned ? 1 : 0,
  }
}

const MatrixDataTable = <T extends any>({
  data,
  columns,
  isLoading,
  defaultPinnedColumns,
  initialColumnVisibility,
  rowHeight,
  setRowHeight,
}: IChatDataTableProps<T>) => {
  const [sorting, setSorting] = useState<SortingState>([])
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([])
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    initialColumnVisibility || {}
  )
  const [rowSelection, setRowSelection] = useState({})
  const isMobile = useIsMobile()
  const tableRef = useRef<HTMLDivElement>(null)
  const [isScrolledX, setIsScrolledX] = useState(false)
  const { user } = useAuthStore()

  const table = useReactTable({
    data,
    columns,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    columnResizeMode: 'onChange',
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
    initialState: {
      columnPinning: {
        left: isMobile ? [] : defaultPinnedColumns,
        right: [],
      },
      columnVisibility: initialColumnVisibility,
    },
    onStateChange: state => {
      setRowSelection([])
      // Reset scroll position when column state changes
      // if (tableRef.current) {
      //   tableRef.current.scrollLeft = 0
      //   setIsScrolledX(false)
      // }
    },
  })

  useEffect(() => {
    table.setColumnPinning({
      left: isMobile ? [] : defaultPinnedColumns,
      right: [],
    })
  }, [isMobile, table, defaultPinnedColumns])

  useEffect(() => {
    if (initialColumnVisibility) {
      setColumnVisibility(initialColumnVisibility)
    }
  }, [initialColumnVisibility])

  // useEffect(() => {
  //   if (data.length > 0) {
  //     setSorting([])
  //   }
  // }, [data])

  useEffect(() => {
    const checkScroll = () => {
      if (tableRef.current) {
        setIsScrolledX(tableRef.current.scrollLeft > 0)
      }
    }

    const element = tableRef.current
    if (element) {
      element.scrollLeft = 0
      setIsScrolledX(false)

      element.addEventListener('scroll', checkScroll)
      return () => element.removeEventListener('scroll', checkScroll)
    }
  }, [])

  const { isStreaming, deleteRows, activeListItemCount } = useChatStore()

  const exportToCSV = (data: any[], filename = 'export.csv') => {
    if (!data.length) return

    const headers = Object.keys(data[0])
    const csvRows = [
      headers.join(','),
      ...data.map(row =>
        headers
          .map(field => {
            const val = row[field]
            const escaped = typeof val === 'string' ? `"${val.replace(/"/g, '""')}"` : val
            return escaped ?? ''
          })
          .join(',')
      ),
    ]

    const csvContent = csvRows.join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', filename)
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const exportToExcel = (data: any[], filename = 'export.xlsx') => {
    if (!data.length) return

    const worksheet = XLSX.utils.json_to_sheet(data)
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')

    XLSX.writeFile(workbook, filename)
  }

  const selectedRows = table.getSelectedRowModel().rows.map(row => row.original)
  const handleExport = (format: 'csv' | 'excel') => {
    const exportData = selectedRows.length ? selectedRows : data
    const filename = `${selectedRows.length ? 'selected' : 'all'}-data.${
      format === 'csv' ? 'csv' : 'xlsx'
    }`

    format === 'csv' ? exportToCSV(exportData, filename) : exportToExcel(exportData, filename)
  }

  const { mutate: deleteRowItems, isPending } = useDeleteSessionListItems()

  const handleDeleteSelected = () => {
    if (selectedRows.length === 0) {
      toast.warning('No data selected, Please select data to Delete')
      return
    }
    console.log({ selectedRows })
    const selectedRowsIds = selectedRows.map(row => (row as any).webset_item_id)
    console.log({ selectedRowsIds })
    deleteRows(selectedRowsIds)
    deleteRowItems(
      {
        sessionId: (selectedRows[0] as any)?.SESSION_ID || (selectedRows[0] as any)?.session_id,
        webset_id: (selectedRows[0] as any)?.WEBSET_ID || (selectedRows[0] as any)?.webset_id,
        item_ids: selectedRows.map(row => (row as any).ITEM_ID || (row as any).webset_item_id),
        userId: user?.user_id || '',
      },
      {
        onSuccess: () => {
          toast.success('Data Deleted Successfully')
        },
        onError: () => {
          toast.error('Failed to delete data')
        },
      }
    )
  }

  const rowDisabled = selectedRows?.length <= 0 || isStreaming
  const tableBodyRef = useRef<HTMLTableSectionElement>(null)

  return (
    <div className="w-full flex h-full flex-col gap-3">
      <div className="">
        <div className="pt-2 pb-0 pr-2 pl-2">
          <div
            className={cn(
              'flex justify-between items-center gap-2 overflow-hidden transition-transform duration-300'
            )}
          >
            <div className="flex gap-2 shrink-0 min-h-[28px] items-center">
              {!rowDisabled && (
                <Button
                  variant="secondary"
                  size="xs"
                  className="h-7 hover:bg-gray-300 gap-0.5 "
                  onClick={handleDeleteSelected}
                >
                  Delete <Trash className="size-4 ml-1" />
                </Button>
              )}
              {!rowDisabled && (
                <AddToListDialog
                  initialSelected={selectedRows.map(item => ({
                    NAME: (item as any)?.NAME || (item as any)?.TARGET_NAME,
                    ITEM_ID: (item as any)?.ITEM_ID,
                    LOGO: (item as any).LOGO || (item as any)?.PROFILE_PIC_URL || '',
                  }))}
                  onConfirm={() => setRowSelection([])}
                >
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={rowDisabled}
                    className="h-7 hover:bg-gray-300"
                  >
                    Add to list <ListChecks />
                  </Button>
                </AddToListDialog>
              )}
            </div>
            <div className="flex gap-2 items-center pr-0">
              <div className="hidden sm:flex gap-2">
                <ToggleGroup
                  type="single"
                  variant="default"
                  value={rowHeight || 'short'}
                  onValueChange={value => {
                    if (!value) return
                    setRowHeight(value as RowHeightValue)
                  }}
                  className="flex border rounded-md"
                >
                  <ToggleGroupItem
                    value="short"
                    className="flex items-center gap-2 px-2 py-1 h-7 cursor-pointer bg-accent data-[state=on]:bg-background"
                    title="Collapse all rows"
                  >
                    <TableRowsIcon rows={3} size={20} />
                  </ToggleGroupItem>

                  <ToggleGroupItem
                    value="extra-tall"
                    className="flex items-center gap-2 px-2 py-1 h-7 cursor-pointer bg-accent data-[state=on]:bg-background"
                    title="Expand all rows"
                  >
                    <TableRowsIcon rows={2} size={20} />
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              {!rowDisabled && (
                <CreateNewListDialog
                  initialSelected={selectedRows.map(item => ({
                    NAME: (item as any)?.NAME || (item as any)?.TARGET_NAME,
                    ITEM_ID: (item as any)?.ITEM_ID,
                    LOGO: (item as any).LOGO || (item as any)?.PROFILE_PIC_URL || '',
                  }))}
                  onConfirm={() => setRowSelection([])}
                >
                  <Button
                    variant="secondary"
                    size="xs"
                    disabled={rowDisabled}
                    className="h-7 hover:bg-gray-300 gap-1"

                    // onClick={handleDeleteSelected}
                  >
                    Create List <Plus />
                  </Button>
                </CreateNewListDialog>
              )}
              <Button
                variant="secondary"
                size="xs"
                className="h-7 py-1 text-xs hover:bg-gray-300"
                onClick={() => handleExport('excel')}
                disabled={isStreaming}
              >
                <span className="hidden sm:block">Download</span> <Download className="size-4 " />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div
        className="flex flex-col w-full bg-white border border-l-0 overflow-x-auto"
        ref={tableRef}
      >
        <Table
          className="w-full bg-background [&_td]:border-border table-fixed border-separate border-spacing-0 [&_tfoot_td]:border-t [&_tr]:border-none [&_tr:not(:last-child)_td]:border-b [&_thead]:border-b-0 [&_th]:px-4 [&_td]:pl-4 [&_th:has([role=checkbox])]:pr-0 [&_td:first-child]:!px-4 [&_th:first-child]:!px-4"
          style={{ minWidth: table.getTotalSize() }}
        >
          <TableHeader className="bg-white text-[13px] h-8 sticky top-0 z-10 border-b border-gray-300">
            {table.getHeaderGroups().map(headerGroup => (
              <TableRow key={headerGroup.id} className="bg-muted/50 border-b-0">
                {headerGroup.headers.map((header, headerIndex) => {
                  const { column } = header
                  const isPinned = column.getIsPinned()
                  const isLastLeftPinned = isPinned === 'left' && column.getIsLastColumn('left')
                  const isFirstRightPinned =
                    isPinned === 'right' && column.getIsFirstColumn('right')
                  const isLastVisibleHeader =
                    headerIndex === headerGroup.headers.length - 1 && !isPinned
                  const canResize = header.column.getCanResize()

                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        'text-foreground/70 group [&[data-pinned][data-last-col]]:border-border border-b border-gray-300 bg-muted/90 relative h-10 truncate data-pinned:backdrop-blur-xs [&:not([data-pinned]):has(+[data-pinned])_div.cursor-col-resize:last-child]:opacity-0 [&[data-last-col=left]_div.cursor-col-resize:last-child]:opacity-0 [&[data-pinned=left][data-last-col=left]]:border-r [&[data-pinned=right]:last-child_div.cursor-col-resize:last-child]:opacity-0 [&[data-pinned=right][data-last-col=right]]:border-l-0',
                        {
                          'border-r border-gray-300': !isLastVisibleHeader || isPinned || canResize,
                        }
                      )}
                      colSpan={header.colSpan}
                      style={{ ...getPinningStyles(column) }}
                      data-pinned={isPinned || undefined}
                      data-last-col={
                        isLastLeftPinned ? 'left' : isFirstRightPinned ? 'right' : undefined
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate w-full flex">
                          {header.isPlaceholder
                            ? null
                            : flexRender(header.column.columnDef.header, header.getContext())}
                        </span>

                        {header.column.getCanResize() && (
                          <div
                            {...{
                              onDoubleClick: () => header.column.resetSize(),
                              onMouseDown: header.getResizeHandler(),
                              onTouchStart: header.getResizeHandler(),
                              className:
                                'absolute top-0 hover:border-r right-0 h-full w-4 cursor-col-resize user-select-none touch-none z-10 flex justify-center pointer-events-auto',
                            }}
                          />
                        )}
                      </div>
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody className=" max-h-[400px] overflow-auto" ref={tableBodyRef}>
            {isLoading ? (
              [...Array(activeListItemCount || 5)].map((_, i) => (
                <TableRow key={i} className="border-b border-gray-300">
                  {table.getVisibleLeafColumns().map(column => {
                    const isPinned = column.getIsPinned()
                    const isLastLeftPinned = isPinned === 'left' && column.getIsLastColumn('left')
                    const isFirstRightPinned =
                      isPinned === 'right' && column.getIsFirstColumn('right')

                    return (
                      <TableCell
                        key={column.id}
                        className={cn(
                          // Base skeleton styles
                          'py-4 min-h-[73px] border-r border-gray-300',
                          // Pinning styles (copied from your data cell's classes)
                          'align-middle [&[data-pinned][data-last-col]]:border-border data-pinned:bg-background/90 truncate data-pinned:backdrop-blur-xs [&[data-pinned=left][data-last-col=left]]:border-r [&[data-pinned=right][data-last-col=right]]:border-l'
                        )}
                        // Apply pinning styles from your helper
                        style={{ ...getPinningStyles(column) }}
                        // Apply pinning data attributes
                        data-pinned={isPinned || undefined}
                        data-last-col={
                          isLastLeftPinned ? 'left' : isFirstRightPinned ? 'right' : undefined
                        }
                      >
                        <Skeleton className="w-full h-4 bg-gray-100" />
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))
            ) : (
              <>
                {table.getRowModel().rows.length ? (
                  <>
                    {table.getRowModel().rows.map((row, index) => {
                      const isLastRow = index === table.getRowModel().rows.length - 5
                      return (
                        <TableRow
                          key={row.id}
                          className="min-h-6 border-b transition-colors hover:bg-gray-100/80"
                        >
                          {row.getVisibleCells().map((cell: any) => {
                            const { column } = cell
                            const isPinned = column.getIsPinned()
                            const isLastLeftPinned =
                              isPinned === 'left' && column.getIsLastColumn('left')
                            const isFirstRightPinned =
                              isPinned === 'right' && column.getIsFirstColumn('right')

                            return (
                              <TableCell
                                key={cell.id}
                                className="py-2.5 hover:bg-accent align-middle [&[data-pinned][data-last-col]]:border-border data-pinned:bg-background/90 truncate data-pinned:backdrop-blur-xs [&[data-pinned=left][data-last-col=left]]:border-r [&[data-pinned=right][data-last-col=right]]:border-l border-r border-gray-300"
                                style={{ ...getPinningStyles(column) }}
                                data-pinned={isPinned || undefined}
                                data-last-col={
                                  isLastLeftPinned
                                    ? 'left'
                                    : isFirstRightPinned
                                      ? 'right'
                                      : undefined
                                }
                              >
                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                              </TableCell>
                            )
                          })}
                        </TableRow>
                      )
                    })}

                    {/* Additional placeholder rows placed below all data rows when not streaming */}
                    {isStreaming &&
                      Array.from({
                        length: Math.max(0, (activeListItemCount || 0) - data.length),
                      }).map((_, i) => (
                        <TableRow key={`filler-${i}`} className="border-b border-gray-300">
                          {table.getVisibleLeafColumns().map(column => {
                            const isPinned = column.getIsPinned()
                            const isLastLeftPinned =
                              isPinned === 'left' && column.getIsLastColumn('left')
                            const isFirstRightPinned =
                              isPinned === 'right' && column.getIsFirstColumn('right')

                            return (
                              <TableCell
                                key={column.id}
                                className={cn(
                                  // Base skeleton styles
                                  'py-4 min-h-[73px] border-r border-gray-300',
                                  // Pinning styles (copied from your data cell's classes)
                                  'align-middle [&[data-pinned][data-last-col]]:border-border data-pinned:bg-background/90 truncate data-pinned:backdrop-blur-xs [&[data-pinned=left][data-last-col=left]]:border-r [&[data-pinned=right][data-last-col=right]]:border-l'
                                )}
                                // Apply pinning styles from your helper
                                style={{ ...getPinningStyles(column) }}
                                // Apply pinning data attributes
                                data-pinned={isPinned || undefined}
                                data-last-col={
                                  isLastLeftPinned
                                    ? 'left'
                                    : isFirstRightPinned
                                      ? 'right'
                                      : undefined
                                }
                              >
                                <Skeleton className="w-full h-4 bg-gray-100" />
                              </TableCell>
                            )
                          })}
                        </TableRow>
                      ))}
                  </>
                ) : (
                  <TableRow>
                    <TableCell colSpan={columns.length}>
                      <div className="h-40 text-center text-lg font-medium flex justify-center items-center flex-col shrink-0">
                        <Image
                          src="/images/no-data.png"
                          alt="No data"
                          width={150}
                          height={150}
                          className="shrink-0"
                          style={{ mixBlendMode: 'multiply' }}
                          unoptimized
                        />
                        <p className="text-sm text-muted-foreground"> No results.</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

export default MatrixDataTable
