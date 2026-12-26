import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type Ref } from 'react'
import { ChevronLeft, ChevronRight, Hand, LoaderCircle, Minus, Plus, Scan, Undo2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import { categoryLabels, type Mask, type Rect } from './detection'
import { paint, type Style } from './masks'
import type { Source } from './source'

type EditorProps = {
  masks: Mask[]
  style: Style
  draw: boolean
  locked: boolean
  add: (mask: Mask) => void
  remove: (mask: Mask) => void
}

type Position = { x: number; y: number }

function region(start: Position, end: Position): Rect {
  return {
    x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    w: Math.abs(start.x - end.x), h: Math.abs(start.y - end.y),
  }
}

function Editor({ original, masks, style, draw, locked, add, remove }: EditorProps & { original: HTMLCanvasElement }) {
  const { t } = useI18n()
  const labels = categoryLabels(t)
  const removeLabel = (mask: Mask) => t('移除' + labels[mask.kind] + '遮罩', 'Remove mask · ' + labels[mask.kind])
  const { width, height } = original
  const ref = useRef<HTMLCanvasElement>(null)
  const origin = useRef<(Position & { id: number }) | null>(null)
  const [selection, setSelection] = useState<Rect>()

  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.drawImage(original, 0, 0)
    paint(ctx, masks, style)
  }, [original, masks, style])

  const location = (event: PointerEvent) => {
    const rect = ref.current!.getBoundingClientRect()
    return {
      x: width * Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: height * Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    }
  }
  const css = (r: Rect) => ({
    left: r.x / width * 100 + '%', top: r.y / height * 100 + '%',
    width: r.w / width * 100 + '%', height: r.h / height * 100 + '%',
  })
  const end = () => {
    origin.current = null
    setSelection(undefined)
  }

  return (
    <div className="relative w-full overflow-hidden bg-white shadow-md select-none">
      <canvas
        ref={ref}
        aria-label={t('脱敏预览，可拖动框选', 'Redaction preview. Drag to draw a mask.')}
        width={width}
        height={height}
        className={'block w-full ' + (draw && !locked ? 'touch-none cursor-crosshair' : '')}
        onPointerDown={(event) => {
          if (locked || !draw || event.button !== 0 || !event.isPrimary) return
          origin.current = { ...location(event), id: event.pointerId }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (origin.current?.id === event.pointerId) setSelection(region(origin.current, location(event)))
        }}
        onPointerUp={(event) => {
          if (!origin.current || origin.current.id !== event.pointerId) return
          const rect = region(origin.current, location(event))
          if (!locked && rect.w >= 1 && rect.h >= 1) add({ ...rect, kind: 'manual' })
          end()
        }}
        onPointerCancel={end}
        onLostPointerCapture={end}
      />
      {masks.map((mask, index) => (
        <button
          key={index}
          type="button"
          style={css(mask)}
          className="group absolute grid place-items-center text-white hover:ring-2 hover:ring-primary focus-visible:ring-2 focus-visible:ring-primary"
          title={removeLabel(mask)}
          aria-label={removeLabel(mask) + ' ' + (index + 1)}
          disabled={locked}
          onClick={() => remove(mask)}
        >
          <X className="size-4 rounded-full bg-primary p-0.5 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" />
        </button>
      ))}
      {selection && <div style={css(selection)} className="pointer-events-none absolute border border-primary bg-primary/30"/>}
    </div>
  )
}

type Props = Omit<EditorProps, 'draw'> & {
  ref: Ref<HTMLDivElement>
  onReady: (index?: number) => void
  source: Source
  index: number
  navigate: (index: number) => void
  undo: () => void
  canUndo: boolean
}

export function Preview({ ref, onReady, source, index, navigate, undo, canUndo, ...editor }: Props) {
  const { t } = useI18n()
  const [preview, setPreview] = useState<{index: number; canvas: HTMLCanvasElement}>()
  const [failed, setFailed] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [draw, setDraw] = useState(true)
  const viewport = useRef<HTMLDivElement>(null)
  const pan = useRef<Position | null>(null)

  useEffect(() => {
    let active = true
    onReady(undefined)
    setFailed(false)
    viewport.current?.scrollTo(0, 0)
    source.render(index).then(({canvas}) => {
      if (!active) return
      setPreview({ index, canvas })
      onReady(index)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [source, index, onReady])

  return (
    <div ref={ref} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-border p-2.5">
        <div className="flex items-center gap-1">
          <Button size="sm" variant={draw ? 'secondary' : 'ghost'} className={draw ? 'bg-accent text-primary' : ''} onClick={() => setDraw(true)} aria-pressed={draw}>
            <Scan /> {t('手动框选', 'Draw mask')}
          </Button>
          <Button size="icon-sm" variant={draw ? 'ghost' : 'secondary'} title={t('平移预览', 'Pan preview')} aria-label={t('平移预览', 'Pan preview')} aria-pressed={!draw} onClick={() => setDraw(false)}>
            <Hand/>
          </Button>
          <Button size="icon-sm" variant="ghost" title={t('撤销上一次编辑', 'Undo last edit')} aria-label={t('撤销上一次编辑', 'Undo last edit')} onClick={undo} disabled={!canUndo || editor.locked}>
            <Undo2/>
          </Button>
        </div>
        <div className="flex items-center">
          <Button size="icon-sm" variant="ghost" aria-label={t('缩小预览', 'Zoom out')} onClick={() => setZoom(zoom - 25)} disabled={zoom <= 50}><Minus/></Button>
          <Button size="xs" variant="ghost" className="w-14 tabular-nums" title={t('适应宽度', 'Fit to width')} onClick={() => setZoom(100)}>{zoom}%</Button>
          <Button size="icon-sm" variant="ghost" aria-label={t('放大预览', 'Zoom in')} onClick={() => setZoom(zoom + 25)} disabled={zoom >= 300}><Plus/></Button>
        </div>
      </div>
      <div ref={viewport} className={'h-[52vh] min-h-72 flex-auto overflow-auto bg-muted/75 p-3 sm:p-5 ' + (draw ? '' : 'cursor-grab active:cursor-grabbing')}
        onPointerDown={(event) => {
          if (draw || event.pointerType !== 'mouse' || event.button !== 0) return
          const el = event.currentTarget
          pan.current = { x: event.clientX + el.scrollLeft, y: event.clientY + el.scrollTop }
          el.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          if (pan.current && event.pointerType === 'mouse') {
            event.currentTarget.scrollTo(pan.current.x - event.clientX, pan.current.y - event.clientY)
          }
        }}
        onLostPointerCapture={() => { pan.current = null }}
      >
        <div className="mx-auto flex min-h-full items-center justify-center" style={{ width: zoom + '%' }}>
          {failed ? <p role="alert" className="text-sm text-destructive">{t('页面渲染失败，请检查文件', 'Could not display this page. Check the file and try again.')}</p>
            : preview?.index === index
              ? <Editor key={index} {...editor} locked={editor.locked || !draw} draw={draw} original={preview.canvas}/>
              : <LoaderCircle className="size-6 animate-spin text-primary" aria-label={t('页面加载中', 'Loading page')}/>}
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
        <span>{draw ? t('拖动补框，点击遮罩移除', 'Drag to add a mask. Click a mask to remove it.')
          : t('可滑动预览，切换至框选模式编辑', 'Drag to pan. Choose Draw mask to edit.')}</span>
        <div className="flex shrink-0 items-center gap-1 tabular-nums">
          <Button size="icon-sm" variant="ghost" disabled={!index || editor.locked} aria-label={t('上一页', 'Previous page')} onClick={() => navigate(index - 1)}><ChevronLeft/></Button>
          {index + 1} / {source.count}
          <Button size="icon-sm" variant="ghost" disabled={index + 1 >= source.count || editor.locked} aria-label={t('下一页', 'Next page')} onClick={() => navigate(index + 1)}><ChevronRight/></Button>
        </div>
      </div>
    </div>
  )
}
