import { useEffect, useMemo, useState } from 'react'
import { Archive, ChevronLeft, ChevronRight, Download, FileText, LoaderCircle, RefreshCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatBytes } from '@/lib/files'
import { t, useI18n } from '@/lib/i18n'
import { cn } from '@/lib/utils'
import { archiveImages } from '../images/archive'
import { openSource, type Source } from '../redact/source'
import { outputStem, renderPage, selectPages, type ConvertProps, type Raster } from './conversion'
import { barClass, inputClass, panelClass, Quality, useBlobUrl, useExport } from './controls'

type Picture = Awaited<ReturnType<typeof renderPage>>
const defaults: Raster = { format: 'png', quality: 90, dpi: 144 }

export default function PdfToImages({ files: [file], onAdd, onReset, onEdited }: ConvertProps & { onEdited: (edited: boolean) => void }) {
  useI18n()
  const [source, setSource] = useState<Source>()
  const [loadError, setLoadError] = useState<'locked' | 'unreadable'>()
  const [range, setRange] = useState('')
  const [position, setPosition] = useState(0)
  const [raster, setRaster] = useState<Raster>(defaults)
  const [preview, setPreview] = useState<{ index: number; raster: Raster; image?: Picture }>()
  const { busy, run, actions } = useExport('toImages')
  const pages = useMemo(() => selectPages(source?.count ?? 0, range), [source, range])
  const current = pages[position] ?? 0
  const ready = preview?.index === current && preview.raster === raster
  const image = ready ? preview.image : undefined
  const url = useBlobUrl(image?.blob)
  const edited = busy || range.trim().length > 0 || position > 0 || raster.format !== defaults.format ||
    raster.quality !== defaults.quality || raster.dpi !== defaults.dpi
  useEffect(() => onEdited(edited), [edited, onEdited])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    openSource(file, signal).then(doc => {
      if (!signal.aborted) setSource(doc)
    }).catch(error => {
      if (!signal.aborted) setLoadError(error instanceof Error && /passwor|encrypt/i.test(error.message) ? 'locked' : 'unreadable')
    })
    return () => controller.abort()
  }, [file])

  const valid = pages.length > 0
  useEffect(() => {
    if (!source || !valid) return
    const controller = new AbortController()
    const { signal } = controller
    // Coalesce slider changes. Preview and download always share the same encoded bytes.
    const timer = window.setTimeout(() => {
      renderPage(source, current, raster, signal).then(image => {
        if (!signal.aborted) setPreview({ index: current, raster, image })
      }).catch(() => {
        if (!signal.aborted) setPreview({ index: current, raster })
      })
    }, 120)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [source, current, raster, valid])

  const base = outputStem(file.name)
  const extension = raster.format === 'jpeg' ? 'jpg' : 'png'
  const filename = (index: number) => `${base}-${String(index + 1).padStart(Math.max(3, String(source?.count ?? 0).length), '0')}.${extension}`
  function download(zip: boolean) {
    if (!source || !image || !valid) return
    const doc = source
    const selected = image
    void run([file], zip ? pages.length : 1, async (signal, tick) => {
      if (!zip) return { blob: selected.blob, filename: filename(current) }
      const result = []
      for (const [i, index] of pages.entries()) {
        signal.throwIfAborted()
        const { blob } = index === current ? selected : await renderPage(doc, index, raster, signal)
        result.push({ blob, outputName: filename(index) })
        tick(i + 1)
      }
      return { blob: await archiveImages(result, signal), filename: `${base}-${extension}.zip` }
    })
  }

  return <section className="space-y-5" aria-label={t('页面转图片', 'Convert PDF pages')}>
    <div className={barClass}>
      <div className="flex min-w-0 max-w-full flex-auto items-center gap-2 text-sm">
        <FileText className="size-4 text-primary"/><span className="truncate font-medium" title={file.name}>{file.name}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(file.size)}</span>
      </div>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="outline" disabled={busy} onClick={onAdd}><RefreshCcw/>{t('更换文件', 'Replace file')}</Button>
        <Button size="icon-sm" variant="ghost" disabled={busy} aria-label={t('清空', 'Clear')} onClick={onReset}><X/></Button>
      </div>
    </div>
    {loadError ? <p role="alert" className="rounded-xl bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
      {loadError === 'locked'
        ? t('此 PDF 受密码保护，请先解锁。', 'Unlock this password-protected PDF before converting it.')
        : t('无法读取 PDF，请检查文件或更换文件。', 'Could not read this PDF. Check the file or choose another one.')}
    </p> : !source ? <p role="status" className="flex items-center justify-center gap-2 py-24 text-sm text-muted-foreground">
      <LoaderCircle className="size-5 animate-spin"/>{t('正在读取 PDF…', 'Reading PDF…')}
    </p> : <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="min-w-0 overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-1 border-b px-3 py-2 text-sm">
          <span className="font-medium">{t('导出预览', 'Export preview')}</span>
          <div className="flex items-center gap-1 text-xs tabular-nums">
            <Button size="icon-sm" variant="ghost" aria-label={t('上一页', 'Previous page')} disabled={busy || position === 0} onClick={() => setPosition(position - 1)}><ChevronLeft/></Button>
            <span>{valid ? current + 1 : '–'} / {source.count}</span>
            <Button size="icon-sm" variant="ghost" aria-label={t('下一页', 'Next page')} disabled={busy || position + 1 >= pages.length} onClick={() => setPosition(position + 1)}><ChevronRight/></Button>
          </div>
        </div>
        <div className="flex h-[40vh] min-h-60 items-center justify-center bg-muted/75 p-4 sm:h-[54vh] sm:min-h-96">
          {!valid ? <p className="text-sm text-muted-foreground">{t('请修改页码范围', 'Check the page range')}</p>
            : ready && !image ? <p role="alert" className="text-sm text-destructive">{t('该页转换失败，请选择其他页面。', 'Unable to convert this page. Try another page.')}</p>
            : !url ? <LoaderCircle className="size-6 animate-spin text-primary" aria-label={t('正在转换页面', 'Converting page')}/>
            : <img src={url} alt={t(`第 ${current + 1} 页预览`, `Page ${current + 1} preview`)} className="max-h-full max-w-full object-contain shadow-md"/>}
        </div>
        {valid && image && <p className="truncate border-t px-4 py-3 text-center text-xs text-muted-foreground tabular-nums">
          {extension.toUpperCase()} · {image.width} × {image.height} px · {formatBytes(image.blob.size)}
        </p>}
      </div>
      <aside className={panelClass}>
        <fieldset className="min-w-0 space-y-4 text-sm font-medium" disabled={busy}>
          <div>
            <label htmlFor="image-page-range">{t('页码范围', 'Page range')}</label>
            <input id="image-page-range" maxLength={500} value={range} aria-invalid={!valid} autoComplete="off"
              className={cn(inputClass, !valid && 'border-destructive')} aria-describedby="image-range-hint"
              placeholder={t('全部页面', 'All pages')} onChange={e => { setPosition(0); setRange(e.target.value) }}/>
            <p id="image-range-hint" className={cn('mt-1.5 text-xs leading-5 font-normal text-muted-foreground', !valid && 'text-destructive')}>
              {valid ? t(`已选 ${pages.length} 页。留空全选，可输入 1-3,5`, `Selected ${pages.length}. Leave blank for all or enter 1-3,5.`)
                : t(`请填写 1 至 ${source.count} 以内的有效页码`, `Enter a valid range from 1 to ${source.count}.`)}
            </p>
          </div>
          <div role="group" aria-label={t('图片格式', 'Image format')} className="flex rounded-lg bg-muted p-1">
            {(['png', 'jpeg'] as const).map(format => (
              <Button key={format} size="sm" variant="ghost" aria-pressed={raster.format === format}
                className={cn('flex-1 text-muted-foreground', raster.format === format && 'bg-card text-primary shadow-sm hover:bg-card')}
                onClick={() => setRaster({ ...raster, format })}>{format === 'png' ? 'PNG' : 'JPG'}</Button>
            ))}
          </div>
          <label className="block">{t('渲染分辨率', 'Render resolution')}
            <select value={raster.dpi} onChange={e => setRaster({ ...raster, dpi: Number(e.target.value) })} className={inputClass}>
              {[72, 108, 144].map(value => <option key={value} value={value}>{value} dpi</option>)}
            </select>
          </label>
          {raster.format === 'jpeg' && <Quality value={raster.quality} change={quality => setRaster({ ...raster, quality })}/>}
          <p className="text-xs leading-5 font-normal text-muted-foreground">
            {t('超大页面会缩小至长边不超过 5000 像素，约 1400 万像素以内。', 'Large pages are scaled down to at most 5,000 px per side and about 14 MP.')}
          </p>
        </fieldset>
        {actions(<div className="space-y-2">
          <Button className="w-full" variant={pages.length > 1 ? 'outline' : 'default'} onClick={() => download(false)} disabled={!valid || !image}>
            <Download/>{t('下载当前页', 'Download current page')}
          </Button>
          {pages.length > 1 && <Button className="w-full" onClick={() => download(true)} disabled={!image}>
            <Archive/>{t('打包下载 ZIP', 'Download ZIP')}
          </Button>}
        </div>)}
      </aside>
    </div>}
  </section>
}
