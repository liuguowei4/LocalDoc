import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Copy, Download, FileImage, FileText, LoaderCircle, RefreshCw, RotateCcw, ScanText, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { downloadBlob, formatBytes } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { t, useI18n } from '@/lib/i18n'
import { isPdf, openSource, type ScanStage, type Source } from '@/features/redact/source'
import { extractPages, plainText, type Results } from './extract'
import { Original } from './Original'

type Props = { files: File[]; onAdd: () => void; onReset: () => void; onEdited:(value:boolean)=>void }
type Progress = { stage: ScanStage; value: number }
type Status = 'complete' | 'failed' | 'stopped' | Progress
const preparing: Progress = { stage: { kind: 'prepare' }, value: 0 }

function progressLabel(stage: ScanStage, count: number) {
  switch (stage.kind) {
    case 'prepare': return t('准备识别', 'Preparing scan')
    case 'load': return t('加载中英文识别引擎', 'Loading English and Chinese OCR')
    case 'text': return t('读取文字层 ', 'Reading PDF text ') + stage.page + ' / ' + count
    case 'ocr': return t('本地识别 ', 'Local OCR ') + stage.page + ' / ' + count
  }
}

function Workspace({ file, source, onEdited }: { file: File; source: Source; onEdited:Props['onEdited'] }) {
  useI18n()
  const [index, navigate] = useState(0)
  const [pages, setPages] = useState<Results>([])
  const [status, setStatus] = useState<Status>(preparing)
  const [mode, setMode] = useState({ preferText: !!source.readText })
  const [confirmMode, setConfirmMode] = useState<boolean>()
  const [copyFallback, setCopyFallback] = useState('')
  const scan = useRef<AbortController | null>(null)
  const page = pages[index]
  const edited = pages.some(p => p && p.text !== p.original)
  useEffect(()=>onEdited(edited),[onEdited,edited])
  const scanning = typeof status === 'object'
  const multiple = source.count > 1
  const whole = status === 'complete' && pages.some(p => p?.text.trim())

  useEffect(() => {
    const controller = new AbortController()
    scan.current = controller
    const { signal } = controller
    setStatus(preparing)
    setPages([])
    extractPages(source, mode.preferText, signal, (i, result) => {
      if (!signal.aborted) setPages(prev => {
        const next = prev.slice()
        next[i] = result
        return next
      })
    }, (stage, value) => {
      if (!signal.aborted) setStatus({stage, value})
    }).then(() => {
      if (!signal.aborted) setStatus('complete')
    }).catch(() => {
      if (!signal.aborted) setStatus('failed')
    })
    return () => controller.abort()
  }, [source, mode])

  function restart(preferText: boolean) {
    if (edited) setConfirmMode(preferText)
    else setMode({preferText})
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(t('文字已复制', 'Text copied'))
    } catch {
      setCopyFallback(text)
    }
  }

  async function download() {
    try {
      // A UTF-8 BOM lets offline Windows editors detect Chinese correctly.
      const blob = new Blob(['\ufeff', plainText(pages)], { type: 'text/plain;charset=utf-8' })
      downloadBlob(blob, (file.name.replace(/\.[^.]+$/, '') || 'LocalDoc') + '.txt')
      toast.success(t('文字已导出 · ', 'Text exported · ') + formatBytes(blob.size))
      await recordTask({tool: 'ocr', names: [file.name], inputBytes: file.size, outputBytes: blob.size})
    } catch {
      toast.error(t('未能导出，请逐页复制文字。', 'Could not export the file. Try copying one page at a time.'))
    }
  }

  return <div className="grid gap-4 lg:grid-cols-2">
    <Original source={source} index={index} navigate={navigate}/>
    <section className="flex min-w-0 flex-col rounded-2xl border bg-card shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 sm:px-4">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
          <ScanText className="size-4 text-primary"/>{t('提取结果', 'Extracted text')}
        </h2>
        <Button size="sm" variant="outline" onClick={() => restart(mode.preferText)} disabled={scanning}>
          <RotateCcw/>{t('重新识别', 'Scan again')}
        </Button>
      </div>
      {source.readText && <div className="space-y-2 border-b p-3 text-xs sm:px-4">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
          {[true, false].map(prefer => <Button key={String(prefer)} variant="ghost" size="xs"
            disabled={scanning} aria-pressed={mode.preferText === prefer}
            className={mode.preferText === prefer ? 'bg-card text-primary shadow-xs' : 'text-muted-foreground'}
            onClick={() => { if (prefer !== mode.preferText) restart(prefer) }}>
            {prefer ? t('优先文字层', 'Use PDF text') : t('整份 OCR', 'OCR all pages')}
          </Button>)}
        </div>
        <p className="leading-5 text-muted-foreground">{mode.preferText
          ? t('仅对没有文字层的页面运行 OCR。文字层可能含隐藏内容，图文混排时可改用整份 OCR。',
            'Only pages without text use OCR. PDF text can include hidden content. For mixed pages, try OCR all pages.')
          : t('仅识别每页可见内容，忽略原文字层。', 'Read visible page images and ignore the PDF text layer.')}</p>
      </div>}
      {scanning && <div role="status" className="space-y-1.5 px-4 pt-3">
        <div className="flex items-center justify-between gap-2 text-xs text-primary">
          <span className="flex items-center gap-1.5"><LoaderCircle className="size-3.5 animate-spin"/>{progressLabel(status.stage,source.count)}</span>
          <Button variant="ghost" size="xs" onClick={() => {scan.current?.abort(); setStatus('stopped')}}>{t('停止识别', 'Stop scan')}</Button>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-[width]" style={{width: status.value + '%'}}/>
        </div>
      </div>}
      {(status === 'stopped' || status === 'failed') && <p role="alert" className="px-4 pt-3 text-xs leading-5 text-amber-700 dark:text-amber-400">
        {status === 'stopped' ? t('识别已停止。', 'Scan stopped. ') : t('识别未完成。', 'Scan failed. ')}
        {t('可复制已完成页面的文字，或重新识别后导出整份 TXT。', 'Copy completed pages or scan again to export the full TXT file.')}
      </p>}
      <div className="flex flex-wrap items-center gap-2 px-4 pt-3 text-xs text-muted-foreground">
        {multiple && <span>{t('第 ' + (index + 1) + ' 页', 'Page ' + (index + 1))}</span>}
        {page && <span className="rounded-full bg-accent px-2 py-1 text-primary">
          {page.method === 'ocr' ? t('中英文 OCR','English + Chinese OCR') : t('PDF 文字层','PDF text')}
        </span>}
        {page && page.text !== page.original && <span>{t('已编辑', 'Edited')}</span>}
        <span className="ml-auto">{Array.from(page?.text ?? '').length}{t(' 个字符', ' characters')}</span>
      </div>
      <textarea key={index} spellCheck={false} autoComplete="off" autoCorrect="off" autoCapitalize="off"
        aria-label={t('提取的文字', 'Extracted text')}
        readOnly={!page}
        className="my-2.5 min-h-48 flex-1 resize-none bg-transparent px-4 py-2 text-[15px] leading-7 break-words outline-offset-[-3px] placeholder:text-muted-foreground"
        value={page?.text ?? ''}
        placeholder={page ? t('此页没有文字。可在这里手动输入。','No text on this page. Type here to add your own.')
          : scanning ? t('正在提取本页文字…', 'Extracting text…') : t('本页未完成识别。', 'This page has not been processed.')}
        onChange={event => {
          if (!page) return
          const text = event.target.value
          setPages(prev => {
            const next = prev.slice()
            next[index] = { ...page, text }
            return next
          })
        }}/>
      <div className="space-y-3 border-t p-3 sm:p-4">
        <p className="text-xs leading-5 text-muted-foreground">
          {t('请对照原稿校对文字。关闭或更换文件前，请先导出修改。', 'Check the text against the original. Export edits before closing or replacing the file.')}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="h-10 flex-1" disabled={!page?.text.trim()} onClick={() => { if (page) void copy(page.text) }}>
            <Copy/>{multiple ? t('复制本页', 'Copy page') : t('复制文字', 'Copy text')}
          </Button>
          {multiple && <Button variant="outline" size="sm" className="h-10 flex-1" disabled={!whole} onClick={() => void copy(plainText(pages))}>
            {t('复制全部', 'Copy all')}
          </Button>}
          <Button size="sm" className="h-10 flex-1" disabled={!whole} onClick={() => void download()}>
            <Download/>{t('导出 TXT', 'Export TXT')}
          </Button>
        </div>
      </div>
    </section>
    <Dialog open={confirmMode !== undefined} onOpenChange={open => { if (!open) setConfirmMode(undefined) }}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold">{t('覆盖已编辑的文字？', 'Replace edited text?')}</DialogTitle>
        <DialogDescription className="text-muted-foreground">
          {t('重新识别会覆盖所有页的修改。请先导出需要保留的文字。', 'Scanning again replaces edits on all pages. Export any text you want to keep first.')}
        </DialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={() => setConfirmMode(undefined)}>{t('取消', 'Cancel')}</Button>
          <Button onClick={() => { setMode({preferText: !!confirmMode}); setConfirmMode(undefined) }}>{t('覆盖并识别', 'Replace and scan')}</Button>
        </div>
      </DialogContent>
    </Dialog>
    <Dialog open={!!copyFallback} onOpenChange={open => { if (!open) setCopyFallback('') }}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold">{t('手动复制', 'Copy manually')}</DialogTitle>
        <DialogDescription className="text-muted-foreground">
          {t('浏览器未允许自动复制。请复制下方已选文字。', 'The browser blocked automatic copying. Copy the selected text below.')}
        </DialogDescription>
        <textarea className="min-h-44 w-full rounded-lg border bg-card p-2" spellCheck={false} aria-label={t('待复制文字', 'Text to copy')}
          value={copyFallback} readOnly onFocus={event => event.target.select()}/>
      </DialogContent>
    </Dialog>
  </div>
}

export default function OcrTool({ files, onAdd, onReset, onEdited }: Props) {
  useI18n()
  const file = files[0]
  const FileIcon = isPdf(file) ? FileText : FileImage
  const [source, setSource] = useState<Source>()
  const [error, setError] = useState<'password' | 'unreadable'>()
  useEffect(() => {
    const controller = new AbortController()
    openSource(file, controller.signal).then(doc => {
      if (!controller.signal.aborted) setSource(doc)
    }).catch(error => {
      if (!controller.signal.aborted) setError(error?.name === 'PasswordException' ? 'password' : 'unreadable')
    })
    return () => controller.abort()
  }, [file])

  return <section className="space-y-4">
    <header className="flex items-center gap-2 rounded-xl border bg-card p-3">
      <FileIcon className="ml-1 size-5 text-primary"/>
      <span className="min-w-0 flex-1 truncate text-sm font-medium" title={file.name}>{file.name}</span>
      <span className="hidden text-xs text-muted-foreground sm:inline">{formatBytes(file.size)}</span>
      <Button size="sm" variant="outline" onClick={onAdd}><RefreshCw/>{t('更换文件', 'Replace file')}</Button>
      <Button size="icon-sm" variant="ghost" onClick={onReset} aria-label={t('关闭文件', 'Close file')}><X/></Button>
    </header>
    {source ? <Workspace source={source} file={file} onEdited={onEdited}/> : error ?
      <div role="alert" className="flex items-center justify-center gap-2 rounded-xl border bg-card p-8 text-sm">
        <AlertCircle className="size-5 text-destructive"/>
        {error === 'password'
          ? t('该 PDF 受密码保护，请先解密后再打开。', 'This PDF is password protected. Unlock it first.')
          : t('无法读取此文件，请检查格式或更换文件。', 'Could not read this file. Check its format or try another file.')}
      </div>
      : <LoaderCircle aria-label={t('正在打开文件', 'Opening file')} className="mx-auto mt-12 size-7 animate-spin text-primary"/>}
  </section>
}
