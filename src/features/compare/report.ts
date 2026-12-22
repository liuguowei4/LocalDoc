import { t } from '@/lib/i18n'
import type { Change } from './diff'
import type { DocumentText } from './extract'

export type Pair<T> = [T,T]
export type Side = 0 | 1
export const sides = [0,1] as const
export const sideTitle = (side:Side) => side === 0 ? t('原稿','Original') : t('修订稿','Revision')
export const span = (change:Change, side:Side):Pair<number> =>
  side===0 ? [change.a,change.endA] : [change.b,change.endB]
export const kind = (change:Change) => change.a===change.endA ? 'add' : change.b===change.endB ? 'remove' : 'edit'
export const labels = () => ({add:t('新增','Added'),remove:t('删除','Removed'),edit:t('修改','Changed')})

export function pageAt(doc:DocumentText, offset:number){
  let lo=0,hi=doc.pages.length
  while(lo+1<hi){
    const mid=(lo+hi)>>1
    if(doc.pages[mid].start<=offset) lo=mid
    else hi=mid
  }
  return lo
}

export function pageLabel(doc:DocumentText,start:number,end:number) {
  const from=pageAt(doc,start)+1
  const to=pageAt(doc,Math.max(start,end-1))+1
  return (from===to ? String(from) : from+'–'+to)
}

export function context(text:string,start:number,end:number){
  let from=Math.max(start-32,0), to=Math.min(end+32,text.length)
  if(from>0 && /[\uDC00-\uDFFF]/.test(text[from])) from--
  if(to<text.length && /[\uDC00-\uDFFF]/.test(text[to])) to++
  const before=text.slice(from,start).split('\n').at(-1)!
  const after=text.slice(end,to).split('\n')[0]
  const value=text.slice(start,end)
  return {before,value,after}
}

export const visibleSpace = (value:string) => value.replaceAll('\n','↵').replaceAll('\t','⇥').replaceAll(' ','·')

export function reportText(files:Pair<File>,docs:Pair<DocumentText>,changes:Change[],ignore:boolean) {
  const rows=['LocalDoc · '+t('文字对比报告','Text comparison report')]
  for(const side of sides){
    const {pages}=docs[side]
    const ocr=pages.filter(p=>p.method==='ocr').length
    const empty=pages.filter(p=>p.end===p.start).length
    const mixed=pages.filter(p=>p.mixed).length
    rows.push(sideTitle(side)+' · '+files[side].name+' · '+pages.length+t(' 页',' page(s)')+' · OCR '+ocr+
      t(' · 未提取到文字 ',' · No text ')+empty+t(' · 图文混排 ',' · Mixed content ')+mixed)
  }
  rows.push(ignore?t('已忽略空白和换行','Whitespace ignored'):t('包含空白和换行','Whitespace included'),
    t('仅对比提取到的文字。请核对原件、签章、版面及 OCR 识别结果。','Extracted text only. Review the originals, signatures, layout and OCR accuracy.'),
    t('文字差异共 ','Text changes · ')+changes.length)
  for(const [i,c] of changes.entries()){
    rows.push('',(i+1)+'. '+labels()[kind(c)])
    for(const side of sides){
      const [start,end]=span(c,side)
      const doc=docs[side]
      const {before,value,after}=context(doc.text,start,end)
      rows.push(sideTitle(side)+t(' 第 ',' p. ')+pageLabel(doc,start,end)+t(' 页','')+' · '+(value ? JSON.stringify(value) : '∅'),
        '  '+before+value+after)
    }
  }
  return rows.join('\r\n')
}
