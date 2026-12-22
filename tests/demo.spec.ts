import { expect, test } from '@playwright/test'
import { unzipSync } from 'fflate'
import { readFile } from 'node:fs/promises'

test('三组内置示例可直接体验，同时保留各工具的编辑状态',async({page},info)=>{
  await page.setViewportSize({width:1350,height:1020})
  await page.goto('/')
  const shot=async(n:number)=>{
    await page.mouse.move(0,0)
    await page.screenshot({path:info.outputPath('demo-'+n+'.png'),animations:'disabled'})
  }
  const sample=page.getByRole('button',{name:'试用示例'})
  const nav=page.getByRole('navigation')
  await page.getByRole('heading',{name:'本地工作台'}).waitFor()
  await shot(1)
  await nav.getByText('PDF 合并与拆分').click()
  await sample.click()
  await expect(page.locator('article img')).toHaveCount(6)
  await page.getByRole('button',{name:'旋转第 1 页'}).click()
  await shot(2)
  await nav.getByText('智能打码脱敏').click()
  await sample.click()
  await expect(page.getByText('已标记 5 处')).toBeVisible()
  await page.getByRole('button',{name:'缩小预览'}).click()
  await shot(3)
  await page.getByRole('button',{name:'马赛克'}).click()
  await shot(4)
  await nav.getByText('图片与 PDF 压缩').click()
  await sample.click()
  await expect(page.getByText('已处理 3 / 3')).toBeVisible()
  await page.getByRole('slider',{name:'画质对比'}).press('ArrowLeft')
  await shot(5)
  // Reuse the built-in pages for two sample PDFs that fit on one row.
  await nav.getByText('PDF 合并与拆分').click()
  await page.getByRole('button',{name:'按范围拆分'}).click()
  await page.getByRole('textbox',{name:'页码范围'}).fill('2-3,4-6')
  const [archive] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button',{name:'导出 ZIP (2)'}).click(),
  ])
  const samples = Object.values(unzipSync(await readFile(await archive.path())))
  await nav.getByText('图片与 PDF 压缩').click()
  await page.locator('input[type=file]').setInputFiles(samples.map((bytes,i)=>({
    name: i ? '设计提案.pdf' : '项目计划.pdf', mimeType:'application/pdf', buffer:Buffer.from(bytes),
  })))
  await page.getByRole('button',{name:'200 KB',exact:true}).click()
  await expect(page.getByRole('button',{name:'导出 ZIP (2)'})).toBeEnabled()
  await page.waitForFunction(()=>[...document.querySelectorAll<HTMLImageElement>('article img')].filter(el=>el.clientWidth && el.naturalWidth).length===5)
  await page.getByLabel('切换深色模式').click()
  await expect(page.getByText(/已导出 2 个 PDF/)).toBeHidden()
  await page.evaluate(()=>window.scrollTo(0,0))
  await shot(6)
  await page.getByLabel('切换浅色模式').click()
  await nav.getByText('PDF 合并与拆分').click()
  await expect(page.getByRole('article').first().locator('img')).toHaveAttribute('style',/rotate\(90deg\)/)
  await page.setViewportSize({width:390,height:844})
  for(const key of ['pdf','images','redact']){
    await page.goto('/#'+key)
    await expect(page.locator('h1')).toHaveText(({pdf:'PDF 合并与拆分',images:'图片与 PDF 压缩',redact:'智能打码脱敏'} as Record<string,string>)[key])
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await page.screenshot({path:info.outputPath('phone-'+key+'.png'),fullPage:true})
  }
})
