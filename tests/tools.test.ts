import { afterEach, expect, it } from 'vitest'
import { matchingTools, sectionFor, sectionModes, sections } from '@/components/tools'
import { toolKeys } from '@/lib/history'
import { setLocale } from '@/lib/i18n'

afterEach(()=>setLocale('zh'))

it('maps every legacy editor to exactly one section',()=>{
  expect(sections.flatMap(section=>sectionModes[section]).sort()).toEqual([...toolKeys].sort())
  for(const section of sections) {
    for(const mode of sectionModes[section]) expect(sectionFor(mode)).toBe(section)
  }
})

it.each(['zh','en'] as const)('finds both directions by name and keeps the recent mode for broad searches in %s', locale=>{
  setLocale(locale)
  const recent = ['toImages','compress'] as const
  const search = (query:string)=>matchingTools(query,[],[...recent])
  expect(search('').map(sectionFor)).toEqual(sections)
  expect(search('PDF').filter(key=>sectionFor(key)==='convert')).toEqual(['toImages'])
  expect(search('指定大小')).toEqual(['compress'])
  for(const query of ['图片转PDF','Images to PDF']) expect(search(query)).toEqual(['toPdf'])
  for(const query of ['PDF 转图片','PDF to Images']) expect(search(query)).toEqual(['toImages'])
  for(const query of ['图片压缩','Image compression']) expect(search(query)).toEqual(['images'])
  for(const query of ['PDF 压缩','PDF compression']) expect(search(query)).toEqual(['compress'])
  for(const query of ['分别压缩','批量压缩 PDF','batch PDF']) expect(search(query)).toEqual(['compress'])
  for(const query of ['证件水印','图片水印','PDF水印','图片与 PDF 水印','Image & PDF Watermark']) expect(search(query)).toEqual(['watermark'])
  for(const query of ['合同对比','差异','PDF对比','image diff','compare']) expect(search(query)).toEqual(['compare'])
})

it('offers comparison only for a pair or a single starting file',()=>{
  const pdf=new File(['A'],'draft.pdf'),image=new File(['B'],'scan.png')
  expect(matchingTools('',[pdf,image])).toEqual(['compare'])
  expect(matchingTools('',[image])).toContain('compare')
  expect(matchingTools('',[pdf,pdf,pdf])).not.toContain('compare')
})
