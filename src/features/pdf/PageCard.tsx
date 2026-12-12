import { useEffect, useRef, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { FileWarning, GripVertical, LoaderCircle, RotateCw, Trash2, ZoomIn } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import type { PageRef } from './pages'
import type { PdfClient } from './client'

const sourceColors = [
  'bg-blue-500', 'bg-violet-500', 'bg-teal-500', 'bg-amber-500',
  'bg-rose-500', 'bg-cyan-500', 'bg-indigo-500', 'bg-lime-500',
]

export function PdfPreview({ page, client, large = false }: {
  page: PageRef
  client: PdfClient
  large?: boolean
}) {
  const { t } = useI18n()
  const container = useRef<HTMLSpanElement>(null)
  const [src, setSrc] = useState<string>()
  const [error, setError] = useState(false)
  const { id, source, index, turn } = page
  // CSS rotates the square thumbnail immediately. The full preview uses native orientation.
  const renderTurn = large ? turn : 0
  useEffect(() => {
    const node = container.current
    if (!node) return
    const controller = new AbortController()
    let url: string | undefined
    const load = async () => {
      try {
        const blob = await client.thumbnail({ id, source, index, turn: renderTurn }, controller.signal, large)
        if (controller.signal.aborted) return
        url = URL.createObjectURL(blob)
        setSrc(url)
      } catch {
        if (!controller.signal.aborted) setError(true)
      }
    }
    let observer: IntersectionObserver | undefined
    if (large || typeof IntersectionObserver === 'undefined') void load()
    else {
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return
        observer?.disconnect()
        void load()
      }, { rootMargin: '360px' })
      observer.observe(node)
    }
    return () => {
      observer?.disconnect()
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [client, id, source, index, large, renderTurn])

  return (
    <span ref={container} className={cn('flex items-center justify-center text-muted-foreground', large ? 'min-h-40' : 'aspect-square w-full')}>
      {error ? (
        <span className="inline-flex items-center gap-1 text-xs"><FileWarning size={16} />{t('预览失败', 'Preview failed')}</span>
      ) : src ? (
        <img
          className={cn('pointer-events-none object-contain shadow-sm transition-transform duration-200', large ? 'max-h-[72dvh] max-w-full' : 'max-h-full max-w-full')}
          src={src}
          alt={t(`原文件第 ${index + 1} 页`, `Original page ${index + 1}`)}
          style={{ transform: `rotate(${turn - renderTurn}deg)` }}
          decoding="async"
          draggable={false}
        />
      ) : <LoaderCircle className="size-5 animate-spin" aria-label={t('正在渲染预览', 'Rendering preview')} />}
    </span>
  )
}

interface PageCardProps {
  page: PageRef
  position: number
  filename: string
  client: PdfClient
  disabled: boolean
  onRotate: () => void
  onDelete: () => void
  onPreview: () => void
}

export function PageCard({ page, position, filename, client, disabled, onRotate, onDelete, onPreview }: PageCardProps) {
  const { t } = useI18n()
  const sortable = useSortable({ id: page.id, disabled })
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = sortable
  const original = t(`原第 ${page.index + 1} 页`, `Original page ${page.index + 1}`)
  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'relative min-w-0 select-none rounded-xl border border-border bg-card p-1.5 shadow-xs hover:border-primary/50',
        isDragging && 'z-30 border-primary shadow-xl ring-2 ring-primary/25',
      )}
    >
      <button
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        type="button"
        aria-label={t(`拖动第 ${position} 页排序`, `Drag page ${position} to reorder`)}
        aria-roledescription={t('可排序的 PDF 页面', 'Sortable PDF page')}
        className="relative block w-full cursor-grab rounded-lg bg-muted p-3 outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
      >
        <PdfPreview client={client} page={page} />
        <span className="absolute left-1.5 top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-card px-1 text-[11px] font-semibold tabular-nums shadow-sm">
          {position}
        </span>
        <GripVertical className="absolute right-1 top-2 size-4 text-muted-foreground" />
      </button>
      <div className="flex min-w-0 items-center gap-1.5 px-1.5 pt-2 text-xs" title={`${filename} · ${original}`}>
        <span className={cn('size-1.5 shrink-0 rounded-full', sourceColors[page.source % sourceColors.length])} />
        <span className="truncate">{filename}</span>
        <span className="shrink-0 text-muted-foreground">· {page.index + 1}</span>
      </div>
      <div className="mt-1 flex items-center justify-between px-0.5 text-muted-foreground">
        <Button variant="ghost" size="icon-sm" title={t('查看大图', 'Enlarge preview')}
          aria-label={t(`预览第 ${position} 页`, `Preview page ${position}`)} onClick={onPreview}>
          <ZoomIn />
        </Button>
        <Button variant="ghost" size="icon-sm" title={t('顺时针旋转 90°', 'Rotate 90° clockwise')}
          aria-label={t(`旋转第 ${position} 页`, `Rotate page ${position}`)} disabled={disabled} onClick={onRotate}>
          <RotateCw />
        </Button>
        <Button className="hover:bg-red-500/10 hover:text-red-500" variant="ghost" size="icon-sm" title={t('删除页面', 'Delete page')}
          aria-label={t(`删除第 ${position} 页`, `Delete page ${position}`)} disabled={disabled} onClick={onDelete}>
          <Trash2 />
        </Button>
      </div>
    </article>
  )
}
