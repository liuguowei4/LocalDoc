import { ArrowUpRight, FolderOpen } from 'lucide-react'
import { t } from '@/lib/i18n'
import { MiniArt, UploadArt } from './Artwork'
import { titles, type Tool } from '@/lib/history'
import { toolbox } from './tools'
import { Button } from './ui/button'

const related: Record<Tool, Tool[]> = {
  pdf: ['compress','toImages'], compress: ['pdf','images'], toImages: ['toPdf','pdf'],
  toPdf: ['toImages','images'], images: ['toPdf','watermark'], ocr: ['redact','toImages'],
  redact: ['watermark','ocr'], watermark: ['redact','toPdf'],
}

export function DropZone({tool, choose, go, dragging}: {tool:Tool;choose:()=>void;go:(tool:Tool)=>void;dragging:boolean}) {
  const meta = toolbox[tool].input
  return <>
    <div className={'drop-zone '+(dragging?'is-dragging':'')} onClick={choose}>
      <UploadArt tool={tool} />
      <h2>{dragging?t('松开鼠标以添加文件','Drop to add files'):meta.heading}</h2>
      <p>{meta.hint}</p>
      <Button size="lg" className="pick-files"><FolderOpen className="size-5" strokeWidth={2}/>{meta.choose}</Button>
    </div>
    <div className="more-tools">
      <h2>{t('更多工具','More tools')}</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
        {related[tool].map(key=><button className="tool-card group" key={key} onClick={()=>go(key)}>
          <MiniArt tool={key}/>
          <div className="text-left">
            <h3>{titles[key]}</h3>
            <p>{toolbox[key].short}</p>
          </div>
          <ArrowUpRight strokeWidth={1.8} className="ml-auto size-5 shrink-0 self-start text-muted-foreground/70 transition group-hover:text-primary" />
        </button>)}
      </div>
    </div>
  </>
}
