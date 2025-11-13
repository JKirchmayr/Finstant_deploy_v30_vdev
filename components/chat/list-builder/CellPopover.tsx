'use client'

import React from 'react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn, getFavicon } from '@/lib/utils'
import Link from 'next/link'
import { ExternalLink, Globe } from 'lucide-react'
import Image from 'next/image'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

interface CellPopoverProps {
  trigger: React.ReactNode
  children: React.ReactNode
  triggerClassName?: string
  contentClassName?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  matchWidth?: boolean
  contentProps?: React.ComponentProps<typeof PopoverContent>
}

export function CellPopover({
  trigger,
  children,
  triggerClassName,
  contentClassName,
  side = 'right',
  align = 'start',
  matchWidth = true,
  contentProps,
}: CellPopoverProps) {
  const [popoverWidth, setPopoverWidth] = React.useState(0)
  const triggerRef = React.useRef<HTMLDivElement>(null)

  const handleOpenChange = (open: boolean) => {
    if (open && triggerRef.current && matchWidth) {
      setPopoverWidth(triggerRef.current.getBoundingClientRect().width)
    }
  }

  return (
    <Popover onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <div ref={triggerRef} className={cn('cursor-pointer', triggerClassName)}>
          {trigger}
        </div>
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        style={matchWidth && popoverWidth > 0 ? { width: `${popoverWidth}px` } : undefined}
        className={cn(
          'min-w-sm break-words max-h-56 overflow-y-auto thin-scrollbar border border-border shadow-[0_10px_30px_-5px_rgba(0,0,0,0.11)] text-xs rounded-sm bg-accent p-0.5 whitespace-pre-wrap',
          contentClassName
        )}
        {...contentProps}
      >
        {children}
      </PopoverContent>
    </Popover>
  )
}

interface SourceInfoPopoverProps {
  trigger: React.ReactNode
  reasoning?: string
  sources: Array<{
    reasoning?: string
    snippet?: string
    url?: string
  }>
  triggerClassName?: string
  ensureProtocol?: (url?: string) => string | undefined
}

export function SourceInfoPopover({
  trigger,
  reasoning,
  sources,
  triggerClassName,
  ensureProtocol,
}: SourceInfoPopoverProps) {
  const defaultEnsureProtocol = (url?: string) => {
    if (!url) return undefined
    const u = url.trim()
    return u.startsWith('http') ? u : `https://${u}`
  }

  const ensureProtocolFn = ensureProtocol || defaultEnsureProtocol

  const getDomain = (url?: string) => {
    if (!url) return ''
    try {
      const urlObj = new URL(ensureProtocolFn(url) || url)
      return urlObj.hostname.replace('www.', '')
    } catch {
      return url
    }
  }

  return (
    <CellPopover trigger={trigger} triggerClassName={triggerClassName} contentClassName="max-w-sm">
      <div className="text-xs mb-1 p-1.5 rounded-sm bg-background space-y-1">
        <p className="font-semibold ">Reasoning:</p>
        <p className="text-xs">{reasoning}</p>
      </div>
      <div className="flex gap-2 p-1.5 py-2 rounded-sm bg-background items-center">
        <p className="font-semibold ">References:</p>
        <div className="flex gap-1 flex-wrap">
          {sources.map((source, index: number) => {
            const favicon = getFavicon(source.url || '')
            return (
              <div key={index}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Link href={source.url || ''} target="_blank" rel="noopener noreferrer">
                      {favicon ? (
                        <Image
                          src={favicon}
                          alt="icon"
                          width={18}
                          height={18}
                          className="border border-border rounded-sm"
                        />
                      ) : (
                        <Globe className="size-4 text-blue-600 mt-0.5 " />
                      )}
                    </Link>
                  </TooltipTrigger>
                  <TooltipContent
                    className="max-w-xs max-h-40 overflow-y-auto thin-scrollbar bg-background text-foreground border border-border"
                    side="bottom"
                  >
                    <p className="text-xs whitespace-pre-wrap">{source.snippet}</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            )
          })}
        </div>
      </div>
    </CellPopover>
  )
}

interface DescriptionPopoverProps {
  description: string
  triggerClassName?: string
  textClassName?: string
  textStyle?: React.CSSProperties
  name?: string
}

export function DescriptionPopover({
  description,
  triggerClassName,
  textClassName,
  textStyle,
  name,
}: DescriptionPopoverProps) {
  return (
    <CellPopover
      trigger={
        <div className={cn('whitespace-pre-line align-top block', textClassName)} style={textStyle}>
          {description}
        </div>
      }
      triggerClassName={triggerClassName}
    >
      {name && <p className="font-semibold text-xs mb-1 p-1.5 rounded-sm bg-background">{name}</p>}
      <div className="bg-background p-2 rounded-sm">
        <p className="font-semibold text-xs mb-1">Description:</p>
        <p className="text-xs">{description}</p>
      </div>
    </CellPopover>
  )
}

interface CardPopoverProps {
  trigger: React.ReactNode
  children?: React.ReactNode
  triggerClassName?: string
  contentClassName?: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  align?: 'start' | 'center' | 'end'
  matchWidth?: boolean
  contentProps?: React.ComponentProps<typeof PopoverContent>
  cards?: Array<{
    link?: string
    title?: string
    subtitle?: string
    card_type?: string
    logo?: string
  }>
  reasoning?: string // 👈 Add this line
  sources?: Array<{
    // 👈 Add this object array
    reasoning?: string
    snippet?: string
    url?: string
  }>
}

const getAvatar = (name: string) => {
  return `https://ui-avatars.com/api/?name=${name.replace(
    ' ',
    '+'
  )}&background=random&color=fff&size=64`
}

const ensureProtocol = (url?: string) => {
  if (!url) return undefined
  const u = url.trim()
  return u.startsWith('http') ? u : `https://${u}`
}

// export function CardPopover({
//   trigger,
//   children,
//   triggerClassName,
//   contentClassName,
//   contentProps,
//   cards,
// }: CardPopoverProps) {
//   const cardList = Array.isArray(cards) && cards.length > 0 ? cards : placeholderCards

//   return (
//     <CellPopover
//       trigger={trigger}
//       triggerClassName={triggerClassName}
//       contentClassName={cn('max-w-xs p-1.5', contentClassName)}
//       contentProps={contentProps}
//     >
//       <div className="p-1.5 bg-background rounded-sm">
//         <h4 className="font-semibold text-xs text-muted-foreground pb-2">Contacts:</h4>
//         <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto">
//           {cardList.map((card, index) => {
//             const fallbackUrl = getAvatar(card?.title || '')
//             const link = card?.link || ''
//             const linkIsEmail = typeof link === 'string' && link.includes('@')

//             return (
//               <div
//                 key={index}
//                 className="p-0.5 rounded-md flex items-center gap-2.5 border border-border transition-colors hover:bg-accent"
//               >
//                 <Image
//                   src={card?.logo || fallbackUrl}
//                   alt={card?.title || ''}
//                   width={32}
//                   height={32}
//                   className="rounded-full object-cover flex-shrink-0"
//                   unoptimized
//                   onError={e => {
//                     ;(e.currentTarget as HTMLImageElement).src = fallbackUrl
//                   }}
//                 />

//                 <div className="space-y-0 leading-tight">
//                   <p className="font-semibold text-sm">{card?.title}</p>
//                   <p className="text-xs text-muted-foreground">{card?.subtitle}</p>

//                   <a
//                     href={linkIsEmail ? `mailto:${link}` : ensureProtocol(link)}
//                     target={linkIsEmail ? undefined : '_blank'}
//                     rel={linkIsEmail ? undefined : 'noopener noreferrer'}
//                     className="text-xs text-blue-600 hover:underline break-all"
//                     onClick={e => e.stopPropagation()}
//                   >
//                     {link}
//                   </a>
//                 </div>
//               </div>
//             )
//           })}
//         </div>
//       </div>
//     </CellPopover>
//   )
// }
export function CardPopover({
  trigger,
  children,
  triggerClassName,
  contentClassName,
  contentProps,
  cards,
  reasoning,
  sources,
}: CardPopoverProps) {
  const cardList = Array.isArray(cards) ? cards : []

  const getDomain = (url?: string) => {
    if (!url) return ''
    try {
      const urlObj = new URL(ensureProtocol(url) || url)
      return urlObj.hostname.replace('www.', '')
    } catch {
      return url
    }
  }

  return (
    <CellPopover
      trigger={trigger}
      triggerClassName={triggerClassName}
      contentClassName={cn('max-w-xs p-0.5', contentClassName)}
      contentProps={contentProps}
    >
      <div className=" space-y-1 ">
        {cardList.length > 0 && (
          <div className="p-1.5 bg-background rounded-sm">
            <h4 className="font-semibold text-xs text-muted-foreground pb-2">Contacts:</h4>
            <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto thin-scrollbar">
              {cardList.map((card, index) => {
                const fallbackUrl = getAvatar(card?.title || '')
                const link = card?.link || ''
                const linkIsEmail = typeof link === 'string' && link.includes('@')

                return (
                  <div
                    key={index}
                    className="p-0.5 rounded-md flex items-center gap-2.5 border border-border transition-colors hover:bg-accent"
                  >
                    <Image
                      src={card?.logo || fallbackUrl}
                      alt={card?.title || ''}
                      width={32}
                      height={32}
                      className="rounded-full object-cover flex-shrink-0"
                      unoptimized
                      onError={e => {
                        ;(e.currentTarget as HTMLImageElement).src = fallbackUrl
                      }}
                    />

                    <div className="space-y-0 leading-tight">
                      <p className="font-semibold text-sm">{card?.title}</p>
                      <p className="text-xs text-muted-foreground">{card?.subtitle}</p>

                      <a
                        href={linkIsEmail ? `mailto:${link}` : ensureProtocol(link)}
                        target={linkIsEmail ? undefined : '_blank'}
                        rel={linkIsEmail ? undefined : 'noopener noreferrer'}
                        className="text-xs text-blue-600 hover:underline break-all"
                        onClick={e => e.stopPropagation()}
                      >
                        {link}
                      </a>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {reasoning && (
          <div className="text-xs p-1.5 rounded-sm bg-background space-y-1 border-t border-border pt-2">
            <p className="font-semibold ">Reasoning:</p>
            <p className="text-xs">{reasoning}</p>
          </div>
        )}

        {sources && sources.length > 0 && (
          <div className="flex gap-2 p-1.5 py-2 rounded-sm bg-background items-center border-t border-border">
            <p className="font-semibold ">References:</p>
            <div className="flex gap-1 flex-wrap">
              {sources.map((source, index: number) => {
                const favicon = getFavicon(source.url || '')
                return (
                  <div key={index}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Link
                          href={ensureProtocol(source.url) || ''}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {favicon ? (
                            <Image
                              src={favicon}
                              alt="icon"
                              width={18}
                              height={18}
                              className="border border-border rounded-sm"
                            />
                          ) : (
                            <Globe className="size-4 text-blue-600 mt-0.5 " />
                          )}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent
                        className="max-w-xs max-h-40 overflow-y-auto thin-scrollbar bg-background text-foreground border border-border"
                        side="bottom"
                      >
                        <p className="text-xs whitespace-pre-wrap">{source.snippet}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </CellPopover>
  )
}
