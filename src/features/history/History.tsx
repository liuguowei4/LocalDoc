import { useState } from 'react'
import { Clock3, FileStack, Image, Search, ShieldCheck, Trash2, X } from 'lucide-react'
import { titles, type Entry, type Tool, removeTask } from '@/lib/history'
import { formatBytes } from '@/lib/files'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

const icons = {pdf: FileStack, redact: ShieldCheck, images: Image}
const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'})

export function ClearHistory() {
  const [open,setOpen] = useState(false)
  return <>
    <Button variant="outline" onClick={()=>setOpen(true)}><Trash2/>清空历史</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogTitle className="text-lg font-semibold">清空本地历史？</DialogTitle>
        <DialogDescription className="leading-6 text-muted-foreground">这会永久删除此浏览器中的文件名、操作记录与节省统计。原文件和已下载的文件不受影响。</DialogDescription>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={()=>setOpen(false)}>取消</Button>
          <Button variant="destructive" onClick={()=>{void removeTask();setOpen(false)}}>确认清空</Button>
        </div>
      </DialogContent>
    </Dialog>
  </>
}
export function History({entries, available, go}: {entries: Entry[];available: boolean;go: (tool: Tool)=>void}) {
  const [query,setQuery] = useState('')
  const [filter,setFilter] = useState('')
  const filtered = entries.filter(e => (!filter || e.tool === filter) && e.names.some(name=>name.toLowerCase().includes(query.trim().toLowerCase())))
  return <section className="rounded-2xl border bg-card shadow-xs">
    <div className="flex flex-wrap gap-3 p-4 md:p-5">
      <label className="flex h-10 min-w-36 flex-1 items-center gap-2 rounded-lg border px-3 text-muted-foreground focus-within:border-primary">
        <Search size={17}/><input type="search" value={query} aria-label="搜索文件名" onChange={e=>setQuery(e.target.value)} placeholder="搜索文件名" className="w-full bg-transparent text-sm text-foreground outline-none!"/>
      </label>
      <select value={filter} aria-label="按工具筛选" onChange={e=>setFilter(e.target.value)} className="h-10 rounded-lg border bg-card px-3 text-sm">
        <option value="">全部工具</option>
        {Object.keys(icons).map(tool=><option value={tool} key={tool}>{titles[tool as Tool]}</option>)}
      </select>
    </div>
    {!filtered.length && <div className="flex min-h-72 flex-col items-center justify-center gap-3 border-t p-6 text-center">
      <Clock3 className="mb-1 size-10 text-muted-foreground/60"/>
      <h2 className="text-lg font-semibold">{!available?'无法访问本地存储':entries.length?'未找到匹配记录':'还没有处理记录'}</h2>
      <p className="text-sm text-muted-foreground">{!available?'请在浏览器中允许此站点使用 IndexedDB。':entries.length?'换个文件名或筛选条件试试。':'导出文件后，可在这里查看文件名、体积变化和处理时间。'}</p>
      {!entries.length && <Button className="mt-3" onClick={()=>go('pdf')}>开始处理 PDF</Button>}
    </div>}
    {filtered.map(row=>{
      const Icon = icons[row.tool]
      const saved = row.inputBytes-row.outputBytes
      return <div key={row.id} className="flex flex-wrap items-center gap-3 border-t p-4 md:gap-5 md:p-5">
        <Icon className="size-5 shrink-0 text-primary"/>
        <div className="min-w-0 flex-1 text-sm">
          {row.names.length > 1 ? <details><summary className="cursor-pointer truncate font-medium">{row.names[0]} 等 {row.names.length} 个文件</summary>
            <ul className="my-2 max-h-44 list-inside list-disc overflow-auto break-all text-muted-foreground">{row.names.map((n,i)=><li key={i}>{n}</li>)}</ul>
          </details> : <p className="break-all font-medium">{row.names[0]}</p>}
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{titles[row.tool]} · {date.format(row.created)}</p>
        </div>
        <div className="order-last basis-full pl-8 text-xs text-muted-foreground sm:order-none sm:basis-auto sm:text-right">{formatBytes(row.inputBytes)} → {formatBytes(row.outputBytes)}
          {saved>0 && <span className="ml-3 text-emerald-600 sm:mt-1 sm:block dark:text-emerald-400">节省 {formatBytes(saved)}</span>}
        </div>
        <Button aria-label={'删除记录 '+row.names[0]} title="删除这条记录" size="icon-sm" variant="ghost" onClick={()=>void removeTask(row.id)}><X/></Button>
      </div>
    })}
  </section>
}
