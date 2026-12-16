import { memo, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/lib/i18n'
import type { Source } from '@/features/redact/source'

type Props = { source: Source; index: number; navigate: (index: number) => void }

export const Original = memo(function Original({ source, index, navigate }: Props) {
  const { t } = useI18n()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [zoom, setZoom] = useState(100)
  const frame = useRef<HTMLDivElement>(null)
  const holder = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let disposed = false
    const target = holder.current!
    frame.current?.scrollTo(0, 0)
    setStatus('loading')
    source.render(index).then(({ canvas }) => {
      if (disposed) return
      // Display the source canvas itself rather than allocating a second
      // full-resolution bitmap for the preview.
      canvas.className = 'block w-full bg-white shadow-sm'
      target.replaceChildren(canvas)
      setStatus('ready')
    }).catch(() => { if (!disposed) setStatus('error') })
    return () => {
      disposed = true
      target.replaceChildren()
    }
  }, [source, index])

  return <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs">
    <div className="flex flex-wrap items-center justify-between gap-1 border-b px-3 py-2.5">
      <h2 className="pl-1 text-sm font-semibold">{t('原稿预览', 'Original')}</h2>
      <div className="flex items-center">
        <Button variant="ghost" size="icon-sm" aria-label={t('缩小预览', 'Zoom out')} disabled={zoom <= 50} onClick={() => setZoom(zoom - 25)}><Minus/></Button>
        <Button variant="ghost" size="xs" className="w-14 tabular-nums" title={t('适应宽度', 'Fit to width')} onClick={() => setZoom(100)}>{zoom}%</Button>
        <Button variant="ghost" size="icon-sm" aria-label={t('放大预览', 'Zoom in')} disabled={zoom >= 300} onClick={() => setZoom(zoom + 25)}><Plus/></Button>
      </div>
    </div>
    <div ref={frame} className="h-[32vh] min-h-44 flex-auto overflow-auto bg-muted/70 p-3 sm:p-5 lg:h-[49vh]">
      {status !== 'ready' && <div className="grid h-full place-items-center text-sm text-muted-foreground">
        {status === 'loading' ? <LoaderCircle className="size-5 animate-spin text-primary" aria-label={t('正在加载预览', 'Loading preview')}/> :
          <p role="alert">{t('无法显示该页预览。', 'Could not preview this page.')}</p>}
      </div>}
      <div ref={holder} role="img" aria-label={t('原稿第 ' + (index + 1) + ' 页', 'Original page ' + (index + 1))}
        className="mx-auto flex min-h-full items-center" hidden={status !== 'ready'} style={{width: zoom + '%'}}/>
    </div>
    {source.count > 1 && <div className="flex items-center justify-center gap-1 border-t py-2 text-xs tabular-nums">
      <Button variant="ghost" size="icon-sm" aria-label={t('上一页', 'Previous page')} disabled={!index} onClick={() => navigate(index - 1)}><ChevronLeft/></Button>
      <select value={index} aria-label={t('选择页码', 'Page number')} onChange={event => navigate(Number(event.target.value))}
        className="rounded-md border bg-card px-2 py-1.5">
        {Array.from({ length: source.count }, (_, i) => <option key={i} value={i}>{i + 1} / {source.count}</option>)}
      </select>
      <Button variant="ghost" size="icon-sm" aria-label={t('下一页', 'Next page')} disabled={index >= source.count - 1} onClick={() => navigate(index + 1)}><ChevronRight/></Button>
    </div>}
  </section>
})
