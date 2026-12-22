import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Download, FileSearch, Images, LoaderCircle, ScanText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Source } from '@/features/redact/source'
import { downloadBlob, outputStem } from '@/lib/files'
import { recordTask } from '@/lib/history'
import { t } from '@/lib/i18n'
import type { Change } from './diff'
import type { DocumentText } from './extract'
import { context, kind, labels, pageAt, pageLabel, reportText, sides, sideTitle, span, visibleSpace, type Pair, type Side } from './report'
import { Panes } from './Panes'
import { useComparison } from './useComparison'

function Fragment({doc,side,change,selected}:{doc:DocumentText;side:Side;change:Change;selected:boolean}){
  const [start,end]=span(change,side)
  if(start===end)return null
  const {before,value,after}=context(doc.text,start,end)
  const changed=!selected&&value.length>280 ? value.slice(0,180)+' … '+value.slice(-80) : value
  return <span className="change-line" data-side={side}>
    <b aria-label={sideTitle(side)}>{side===0?'−':'+'}</b>
    <span>{before}<mark>{changed.trim()?changed:visibleSpace(changed)}</mark>{after}</span>
  </span>
}

const pageSize=50
function ChangeList({docs,changes,index,select}:{
  docs:Pair<DocumentText>;changes:Change[];index:number;select:(index:number)=>void
}){
  const list=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const box=list.current
    const active=box?.querySelector<HTMLElement>('[aria-current=true]')
    if(!box||!active)return
    const y=active.offsetTop
    if(y<box.scrollTop || y+active.offsetHeight>box.scrollTop+box.clientHeight) box.scrollTop=y
  },[index])
  if(!changes.length) return <div className="no-changes">
    <FileSearch size={28} className="text-muted-foreground"/>
    <strong>{docs.some(d=>!d.text.trim())?t('未提取到可比文字','No comparable text extracted'):t('未发现文字差异','No text differences found')}</strong>
    <p>{t('这只代表已提取的文字。请切换到画面差异，复核签章、图片和版面。','This only covers extracted text. Check visual differences for signatures, images and layout.')}</p>
  </div>
  const start=Math.floor(Math.max(0,index)/pageSize)*pageSize
  return <>
    <div className="change-header">
      <strong>{t(changes.length+' 处差异',changes.length+(changes.length===1?' change':' changes'))}</strong>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon-sm" aria-label={t('上一处','Previous change')} disabled={index<=0} onClick={()=>select(index-1)}><ChevronLeft/></Button>
        <span className="text-xs tabular-nums">{index+1} / {changes.length}</span>
        <Button variant="ghost" size="icon-sm" aria-label={t('下一处','Next change')} disabled={index===changes.length-1} onClick={()=>select(index+1)}><ChevronRight/></Button>
      </div>
    </div>
    <div className="change-list" ref={list}>
      {start>0&&<Button variant="ghost" size="sm" onClick={()=>select(start-1)}>{t('上一组','Previous group')}</Button>}
      {changes.slice(start,start+pageSize).map((change,i)=>{
        const a=pageLabel(docs[0],change.a,change.endA), b=pageLabel(docs[1],change.b,change.endB)
        return <button className="change-item" key={start+i} aria-current={index===start+i} onClick={()=>select(start+i)}>
          <span className="change-caption"><b data-kind={kind(change)}>{labels()[kind(change)]}</b>
            {a===b?t('第 '+a+' 页','Page '+a):t('原稿 '+a+' → 修订稿 '+b,'Original '+a+' → Revision '+b)}</span>
          {sides.map(side=><Fragment key={side} doc={docs[side]} selected={index===start+i} {...{side,change}}/>)}
        </button>
      })}
      {start+pageSize<changes.length&&<Button variant="ghost" size="sm" onClick={()=>select(start+pageSize)}>{t('下一组','Next group')}</Button>}
    </div>
  </>
}

function Notes({docs}:{docs:Pair<DocumentText>}){
  const all=docs.flatMap(doc=>doc.pages)
  const empty=all.filter(p=>p.start===p.end).length
  const ocr=all.filter(p=>p.method==='ocr').length
  const mixed=all.some(p=>p.mixed)
  return <div className="review-notes">
    {docs[0].pages.length!==docs[1].pages.length&&<p>{t('页数不同，请核对新增或删除的页面。','Page counts differ. Check added or deleted pages.')}</p>}
    {!!empty&&<p>{t('有 '+empty+' 页未读到文字，请用画面差异复核。',empty+' page(s) had no readable text. Check visual differences.')}</p>}
    {!!ocr&&<p>{t(ocr+' 页使用了本地 OCR，可能存在漏字或误识。请核对原件。',ocr+' page(s) used local OCR. Check the originals for missed or misread text.')}</p>}
    {mixed&&<p>{t('检测到图文混排，文字层可能不完整。可勾选「整份 OCR」复核。','Mixed content detected. Try OCR on all pages to review text inside images.')}</p>}
  </div>
}

export function Review({sources,files}:{sources:Pair<Source>;files:Pair<File>}){
  const scan=useComparison(sources)
  const {changes,docs,progress}=scan
  const [visual,setVisual]=useState(false)
  const [index,setIndex]=useState(-1)
  const [pages,setPages]=useState<Pair<number>>([0,0])
  const selected=changes?.[index]
  function select(i:number){
    const item=changes?.[i]
    if(!docs||!item)return
    setIndex(i)
    setPages([pageAt(docs[0],item.a),pageAt(docs[1],item.b)])
  }
  useEffect(()=>{
    if(!visual && changes?.length)select(0)
    else setIndex(-1)
  },[changes])
  function setPage(side:Side,value:number){
    setPages(prev=>side===0?[value,prev[1]]:[prev[0],value])
    setIndex(-1)
  }
  function exportReport(){
    if(!changes||!docs)return
    const report=new Blob(['\uFEFF',reportText(files,docs,changes,scan.ignore)],{type:'text/plain;charset=utf-8'})
    downloadBlob(report,outputStem(files[1].name)+t('-文字对比报告.txt','-text-comparison.txt'))
    void recordTask({tool:'compare',names:files.map(f=>f.name),inputBytes:files[0].size+files[1].size,outputBytes:report.size})
  }
  return <div className="review">
    <div className="compare-toolbar">
      <div className="compare-toggle" role="group" aria-label={t('对比方式','Comparison mode')}>
        <button aria-pressed={!visual} onClick={()=>setVisual(false)}><ScanText size={16}/>{t('文字差异','Text changes')}</button>
        <button aria-pressed={visual} onClick={()=>setVisual(true)}><Images size={16}/>{t('画面差异','Visual changes')}</button>
      </div>
      {!visual&&<>
        <label><input type="checkbox" checked={scan.ignore} onChange={e=>scan.setIgnore(e.target.checked)}/>{t('忽略空白','Ignore whitespace')}</label>
        <label><input type="checkbox" checked={scan.force} onChange={e=>scan.restart(e.target.checked)}/>{t('整份 OCR','OCR all pages')}</label>
        <Button size="sm" className="export-report" onClick={exportReport} disabled={!changes}><Download/>{t('导出对比报告','Export report')}</Button>
      </>}
      {visual&& !changes && !scan.failed && !scan.paused && <Button size="sm" variant="outline" onClick={scan.cancel}>{t('停止文字识别','Stop reading text')}</Button>}
    </div>
    <div className="review-grid" data-visual={visual}>
      <Panes {...{sources,docs,changes,selected,pages,setPage,visual}}/>
      {!visual&&<section className="review-rail" aria-label={t('文字差异列表','List of text changes')}>
        {changes&&docs?<ChangeList {...{docs,changes,index,select}}/>:
          <div className="no-changes" role="status">
            {scan.failed||scan.paused ? <>
              <p>{scan.paused?t('已停止文字对比','Text comparison stopped'):t('文字对比失败。可重试或切换到画面差异。','Text comparison failed. Retry or check visual changes.')}</p>
              <Button variant="outline" size="sm" onClick={()=>scan.restart(scan.force)}>{t('重新对比','Retry comparison')}</Button>
            </>:<>
              <LoaderCircle className="animate-spin text-primary"/>
              <span>{progress?sideTitle(progress.side)+' · '+(progress.method==='ocr'?'OCR':t('读取文字','Reading text'))+' · '+progress.page+' / '+sources[progress.side].count:t('正在对比文字…','Comparing text…')}</span>
              <progress max="100" className="h-1.5 max-w-full accent-primary" value={progress?.percent}/>
              <Button variant="outline" size="sm" onClick={scan.cancel}>{t('停止','Stop')}</Button>
            </>}
          </div>}
      </section>}
    </div>
    {!visual&&docs&&<Notes docs={docs}/>}
  </div>
}
