import { useMemo, useState } from 'react'
import { Clock3, FileStack, Image, Search, ShieldCheck, Trash2, X } from 'lucide-react'
import { titles, type Entry, type Tool, removeTask } from '@/lib/history'
import { formatBytes } from '@/lib/files'
import { useI18n } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

const icons = {pdf: FileStack, redact: ShieldCheck, images: Image}

export function ClearHistory() {
  const { t } = useI18n()
  const [open,setOpen] = useState(false)
  return <>
    <Button variant="outline" onClick={()=>setOpen(true)}><Trash2/>{t('清空历史', 'Clear history')}</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold">{t('清空本地历史？', 'Clear local history?')}</DialogTitle>
        <DialogDescription className="leading-6 text-muted-foreground">
          {t('这会永久删除此浏览器中的文件名、操作记录与节省统计。原文件和已下载的文件不受影响。',
            'This permanently deletes file names, activity and space savings from this browser. Your original files and downloads stay on your device.')}
        </DialogDescription>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={()=>setOpen(false)}>{t('取消', 'Cancel')}</Button>
          <Button variant="destructive" onClick={()=>{void removeTask();setOpen(false)}}>{t('确认清空', 'Clear all')}</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>
}
export function History({entries, available, go}: {entries: Entry[];available: boolean;go: (tool: Tool)=>void}) {
  const { t, locale } = useI18n()
  const date = useMemo(() => new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric', month: locale === 'zh' ? '2-digit' : 'short', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }), [locale])
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('')
  const searchLabel = t('搜索文件名', 'Search by file name')
  const filtered = entries.filter(e => (!filter || e.tool === filter) && e.names.some(name=>name.toLowerCase().includes(query.trim().toLowerCase())))
  return <section className="rounded-2xl border bg-card shadow-xs">
    <div className="flex flex-wrap gap-3 p-4 md:p-5">
      <label className="flex h-10 min-w-36 flex-1 items-center gap-2 rounded-lg border px-3 text-muted-foreground focus-within:border-primary">
        <Search size={17}/><input type="search" value={query} aria-label={searchLabel} onChange={e=>setQuery(e.target.value)} placeholder={searchLabel} className="min-w-0 w-full bg-transparent text-sm text-foreground outline-none!"/>
      </label>
      <select value={filter} aria-label={t('按工具筛选', 'Filter by tool')} onChange={e=>setFilter(e.target.value)} className="h-10 max-w-full rounded-lg border bg-card px-3 text-sm">
        <option value="">{t('全部工具', 'All tools')}</option>
        {Object.keys(icons).map(tool=><option value={tool} key={tool}>{titles[tool as Tool]}</option>)}
      </select>
    </div>
    {!filtered.length && <div className="flex min-h-72 flex-col items-center justify-center gap-3 border-t p-6 text-center">
      <Clock3 className="mb-1 size-10 text-muted-foreground/60"/>
      <h2 className="text-lg font-semibold">
        {!available ? t('无法访问本地存储', 'Local storage unavailable')
          : entries.length ? t('未找到匹配记录', 'No matching entries') : t('还没有处理记录', 'No history yet')}
      </h2>
      <p className="text-sm text-muted-foreground">
        {!available ? t('请在浏览器中允许此站点使用 IndexedDB。', 'Allow this site to use IndexedDB in your browser settings.')
          : entries.length ? t('换个文件名或筛选条件试试。', 'Try another file name or filter.')
          : t('导出文件后，可在这里查看文件名、体积变化和处理时间。', 'After you export a file, its name, size change and processing time will appear here.')}
      </p>
      {!entries.length && <Button className="mt-3" onClick={()=>go('pdf')}>{t('开始处理 PDF', 'Open PDF tools')}</Button>}
    </div>}
    {filtered.map(row=>{
      const Icon = icons[row.tool]
      const saved = row.inputBytes-row.outputBytes
      return <div key={row.id} className="flex flex-wrap items-center gap-3 border-t p-4 md:gap-5 md:p-5">
        <Icon className="size-5 shrink-0 text-primary"/>
        <div className="min-w-0 flex-1 text-sm">
          {row.names.length > 1 ? <details><summary className="cursor-pointer truncate font-medium">{row.names[0]}{t(' 等 ' + row.names.length + ' 个文件', ' (' + row.names.length + ' files)')}</summary>
            <ul className="my-2 max-h-44 list-inside list-disc overflow-auto break-all text-muted-foreground">{row.names.map((n,i)=><li key={i}>{n}</li>)}</ul>
          </details> : <p className="break-all font-medium">{row.names[0]}</p>}
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{titles[row.tool]} · {date.format(row.created)}</p>
        </div>
        <div className="order-last basis-full pl-8 text-xs text-muted-foreground sm:order-none sm:basis-auto sm:text-right">{formatBytes(row.inputBytes)} → {formatBytes(row.outputBytes)}
          {saved>0 && <span className="ml-3 text-emerald-600 sm:mt-1 sm:block dark:text-emerald-400">{t('节省 ', 'Saved ')}{formatBytes(saved)}</span>}
        </div>
        <Button aria-label={t('删除记录 ', 'Delete entry for ') + row.names[0]} title={t('删除这条记录', 'Delete this entry')} size="icon-sm" variant="ghost" onClick={()=>void removeTask(row.id)}><X/></Button>
      </div>
    })}
  </section>
}
