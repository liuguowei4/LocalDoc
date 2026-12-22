import { ArrowUpRight, FolderOpen } from 'lucide-react'
import { t } from '@/lib/i18n'
import { MiniArt, UploadArt } from './Artwork'
import type { Tool } from '@/lib/history'
import { sectionFor, sectionShort, sectionTitle, toolbox, type Section } from './tools'
import { Button } from './ui/button'

const related: Record<Section, Section[]> = {
  pdf: ['convert','compress'], compress: ['convert','pdf'], convert: ['compress','pdf'],
  ocr: ['redact','compare'], redact: ['watermark','ocr'], watermark: ['redact','convert'], compare:['ocr','redact'],
}

export function DropZone({tool, choose, go, dragging}: {tool:Tool;choose:()=>void;go:(tool:Section)=>void;dragging:boolean}) {
  const meta = toolbox[tool].input
  const section = sectionFor(tool)
  const auto = section==='convert'||section==='compress'
  return <>
    <div className={'drop-zone '+(dragging?'is-dragging':'')} onClick={choose}>
      <UploadArt tool={tool} />
      <h2>{dragging?t('松开鼠标以添加文件','Drop to add files'):auto?t('拖拽图片或 PDF 到这里','Drop images or PDFs here'):meta.heading}</h2>
      <p>{auto?t('根据文件类型自动切换模式，图片和 PDF 请分批添加。','Mode follows the file type. Add images and PDFs separately.'):meta.hint}</p>
      <Button size="lg" className="pick-files"><FolderOpen className="size-5" strokeWidth={2}/>{auto?t('选择文件','Choose files'):meta.choose}</Button>
    </div>
    <div className="more-tools">
      <h2>{t('更多工具','More tools')}</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:gap-5">
        {related[section].map(key=><button className="tool-card group" key={key} onClick={()=>go(key)}>
          <MiniArt tool={key}/>
          <div className="text-left">
            <h3>{sectionTitle(key)}</h3>
            <p>{sectionShort(key)}</p>
          </div>
          <ArrowUpRight strokeWidth={1.8} className="ml-auto size-5 shrink-0 self-start text-muted-foreground/70 transition group-hover:text-primary" />
        </button>)}
      </div>
    </div>
  </>
}
