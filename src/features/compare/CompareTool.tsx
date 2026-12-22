import { useEffect, useState } from 'react'
import { ArrowLeftRight, FilePlus2, FileText, FolderOpen, LoaderCircle, Repeat2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatBytes } from '@/lib/files'
import { t } from '@/lib/i18n'
import { openSource, type Source } from '@/features/redact/source'
import { Review } from './Review'
import { sides, sideTitle, type Pair, type Side } from './report'
import './compare.css'

interface Props {
  left?:File
  right?:File
  choose:()=>void
  chooseSide:(side:Side)=>void
  setPair:(left?:File,right?:File)=>void
  dragging:boolean
}

function Documents({left,right}:{left:File;right:File}){
  const [sources,setSources]=useState<Pair<Source>>()
  const [failed,setFailed]=useState<Side>()
  useEffect(()=>{
    const controller=new AbortController()
    const open=async(file:File,side:Side)=>{
      try{
        const source=await openSource(file,controller.signal)
        if(!source.count)throw new Error()
        return source
      }catch(error){
        if(!controller.signal.aborted){
          setFailed(side)
          controller.abort()
        }
        throw error
      }
    }
    void Promise.all([open(left,0),open(right,1)]).then(result=>{
      if(!controller.signal.aborted)setSources(result)
    }).catch(()=>{/* The failing side is shown above its replacement action. */})
    return ()=>controller.abort()
  },[left,right])
  if(failed!==undefined)return <p role="alert" className="rounded-xl border border-destructive/40 bg-card p-5 text-sm">
    {sideTitle(failed)} · {t('无法打开文件。请检查是否已加密或损坏，并更换这一侧的文件。','Cannot open this file. Check for encryption or damage, then replace it.')}
  </p>
  if(!sources)return <div role="status" className="flex justify-center gap-2 py-12"><LoaderCircle className="animate-spin"/>{t('正在读取两份文件…','Opening both files…')}</div>
  return <Review sources={sources} files={[left,right]}/>
}

export default function CompareTool({left,right,choose,chooseSide,setPair,dragging}:Props){
  const ready=!!(left&&right)
  return <div className="compare" data-dragging={dragging}>
    <div className="pair-files" data-ready={ready}>
      {sides.map(side=>{
        const file=side===0?left:right
        const label=sideTitle(side)
        return <button key={side} data-compare-slot={side} onClick={()=>chooseSide(side)}
          aria-label={file?t('更换','Replace ')+label:t('选择','Choose ')+label}
          className="pair-file">
          <span className="pair-icon">{file?<FileText/>:<FilePlus2/>}</span>
          <span className="min-w-0">
            <span className="pair-label">{label}{file && ' · '+formatBytes(file.size)}</span>
            {file?<strong className="block truncate" title={file.name}>{file.name}</strong>:
              <span className="mt-2 block text-sm text-muted-foreground">{t('拖入文件或点击选择','Drop a file or click to browse')}</span>}
          </span>
          {file&&<Repeat2 size={17} className="text-muted-foreground"/>}
        </button>
      })}
      <Button className="swap-pair" variant="outline" size="icon" title={t('交换左右','Swap sides')}
        aria-label={t('交换左右','Swap sides')} onClick={()=>setPair(right,left)} disabled={!left&&!right}>
        <ArrowLeftRight size={16}/>
      </Button>
    </div>
    {!ready && <div className="grid justify-items-center gap-4 text-center">
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={choose}><FolderOpen/>{left||right?t('添加另一份文件','Add the other file'):t('一次选择两份文件','Choose both files')}</Button>
        {(left||right)&&<Button variant="outline" onClick={()=>setPair()}>{t('清空','Clear')}</Button>}
      </div>
      <p className="text-sm leading-6 text-muted-foreground">{t('支持 PDF、JPG、PNG 和 WebP，可混选。扫描件和图片将自动使用本地中英文 OCR。','Mix PDFs, JPGs, PNGs and WebPs. Local English and Chinese OCR runs automatically on scans and images.')}</p>
    </div>}
    {left&&right&&<>
      <div className="pair-reset"><Button size="sm" variant="ghost" onClick={()=>setPair()}><X/>{t('清空','Clear')}</Button></div>
      <Documents left={left} right={right}/>
    </>}
  </div>
}
