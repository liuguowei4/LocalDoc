import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, LoaderCircle, Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Source } from '@/features/redact/source'
import { t } from '@/lib/i18n'
import { boxesFor, type DocumentText, type PageText } from './extract'
import { sideTitle, sides, span, type Pair, type Side } from './report'
import { compareVisual } from './visual'
import type { Change } from './diff'

type Preview = {source:Source;index:number;image?:HTMLCanvasElement}
function usePage(source:Source,index:number){
  const [preview,setPreview]=useState<Preview>()
  useEffect(()=>{
    let current=true
    void source.render(index).then(({canvas})=>{
      if(current)setPreview({source,index,image:canvas})
    }).catch(()=>{if(current)setPreview({source,index})})
    return ()=>{current=false}
  },[source,index])
  return preview?.source===source&&preview.index===index?preview:undefined
}

interface PageProps {
  side:Side
  page?:PageText
  preview?:Preview
  changes?:Change[]
  selected?:Change
  overlay?:HTMLCanvasElement
  zoom:number
}

function PageView({side,page,preview,changes,selected,overlay,zoom}:PageProps){
  const holder=useRef<HTMLDivElement>(null)
  const viewport=useRef<HTMLDivElement>(null)
  const marks=useRef<HTMLCanvasElement>(null)
  const image=preview?.image
  useLayoutEffect(()=>{
    if(!image)return
    image.className='compare-canvas'
    holder.current?.replaceChildren(image)
    return ()=>image.remove()
  },[image])
  useLayoutEffect(()=>{
    const layer=marks.current, frame=viewport.current
    if(!image||!layer||!frame)return
    const scale=Math.min(1,2400/Math.max(image.width,image.height))
    layer.width=Math.round(image.width*scale)||1
    layer.height=Math.round(image.height*scale)||1
    const ctx=layer.getContext('2d')!
    if(overlay){
      ctx.drawImage(overlay,0,0,layer.width,layer.height)
      return
    }
    if(!page||!changes)return
    ctx.scale(layer.width/image.width,layer.height/image.height)
    let focus:{x:number;y:number}|undefined
    for(const change of changes){
      const [start,end]=span(change,side)
      const active=selected===change
      const color=side===0?'#ed395b':'#059664'
      for(const box of boxesFor(page,start,end)){
        const {x,y,w,h,angle}=box
        ctx.save()
        ctx.rotate(angle)
        ctx.fillStyle=color
        ctx.globalAlpha=active ? .38 : .22
        ctx.fillRect(x-1,y-1,w+2,h+2)
        if(active){
          ctx.globalAlpha=.93
          ctx.lineWidth=Math.max(2,h*.075)
          ctx.strokeStyle=color
          ctx.strokeRect(x-1,y-1,w+2,h+2)
          const px=x+w/2,py=y+h/2
          focus??={x:px*Math.cos(angle)-py*Math.sin(angle),y:px*Math.sin(angle)+py*Math.cos(angle)}
        }
        ctx.restore()
      }
    }
    if(focus){
      frame.scrollTop=focus.y/image.height*layer.clientHeight-frame.clientHeight/2
      frame.scrollLeft=focus.x/image.width*layer.clientWidth-frame.clientWidth/2
    }
  },[image,overlay,page,changes,selected,side,zoom])
  if(!image)return <div className="preview-frame grid place-items-center p-4 text-center text-sm text-muted-foreground">
    {preview?t('页面预览失败，请用原文件复核。','Preview unavailable. Check the original.'):<LoaderCircle className="animate-spin"/>}
  </div>
  return <div className="preview-frame" ref={viewport} tabIndex={0} aria-label={sideTitle(side)+t('预览',' preview')}>
    <div className="compare-sheet" style={{width:zoom+'%'}}>
      <div ref={holder}/>
      <canvas className="compare-marks" ref={marks} aria-hidden="true"/>
    </div>
  </div>
}

interface PanesProps {
  sources:Pair<Source>
  docs?:Pair<DocumentText>
  changes?:Change[]
  selected?:Change
  pages:Pair<number>
  setPage:(side:Side,value:number)=>void
  visual:boolean
}
export function Panes({sources,docs,changes,selected,pages,setPage,visual}:PanesProps){
  const [zoom,setZoom]=useState(100)
  const a=usePage(sources[0],pages[0])
  const b=usePage(sources[1],pages[1])
  const difference=useMemo(()=>visual&&a?.image&&b?.image ? compareVisual(a.image,b.image) : undefined,[visual,a,b])
  const ratio=difference?.ratio??0
  const percent=ratio>0&&ratio<.0001?'<0.01%':(ratio*100).toFixed(2)+'%'
  return <div className="compare-panes">
    <div className="pair-previews">
      {sides.map(side=>{
        const count=sources[side].count, index=pages[side]
        const page=docs?.[side].pages[index]
        const label=sideTitle(side)
        return <section key={side} data-compare-slot={side}>
          <div className="page-controls">
            <b>{label}</b>
            {page&&<small>{page.method==='ocr'?'OCR':t('文字层','Text')}</small>}
            <div className="flex items-center">
              <Button size="icon-sm" variant="ghost" aria-label={label+t('上一页',' previous page')} disabled={!index} onClick={()=>setPage(side,index-1)}><ChevronLeft/></Button>
              <select aria-label={label+t('页码',' page')} value={index} onChange={e=>setPage(side,Number(e.target.value))}>
                {Array.from({length:count},(_,i)=><option key={i} value={i}>{i+1} / {count}</option>)}
              </select>
              <Button size="icon-sm" variant="ghost" aria-label={label+t('下一页',' next page')} disabled={index===count-1} onClick={()=>setPage(side,index+1)}><ChevronRight/></Button>
            </div>
          </div>
          <PageView {...{side,page,zoom}} preview={side?b:a} overlay={difference?.overlay}
            changes={visual?undefined:changes} selected={visual?undefined:selected}/>
        </section>
      })}
    </div>
    <div className="preview-footer">
      <div className="flex items-center gap-1">
        <Button size="icon-sm" variant="outline" disabled={zoom<=100} onClick={()=>setZoom(zoom-25)} aria-label={t('缩小两侧','Zoom out both')}><Minus/></Button>
        <button className="w-12 font-semibold tabular-nums" onClick={()=>setZoom(100)} title={t('适应宽度','Fit width')}>{zoom}%</button>
        <Button size="icon-sm" variant="outline" disabled={zoom>=300} onClick={()=>setZoom(zoom+25)} aria-label={t('放大两侧','Zoom in both')}><Plus/></Button>
      </div>
      {visual ? difference && <span role="status"><b className="text-pink-700 dark:text-pink-300">{t('当前两页像素变化 ','Changed pixels on these pages ')+percent}</b>
        {difference.resized&&t(' · 页宽高比不同',' · Different aspect ratios')}</span> :
        <span>{t('红色为原文，绿色为修订内容。可分别翻页。','Red shows original text, green shows revisions. Pages turn independently.')}</span>}
    </div>
    {visual && <p className="px-1 text-xs leading-5 text-muted-foreground">{t('粉色标出当前两页的画面差异。请分别选取对应页。页面按宽高缩放对齐，扫描偏移和压缩也可能产生高亮。','Pink marks visual differences on the selected pages. Match the pages on each side. Resizing, scan shifts and compression may also cause highlights.')}</p>}
  </div>
}
