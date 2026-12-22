import { expect, test, type Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
const {PNG}=createRequire(import.meta.url)('pngjs')

async function exported(page:Page,name:string){
  const [file] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name,exact:true}).click()])
  return readFile(await file.path())
}

test('首页筛选兼容工具，搜索支持中英文快捷键和键盘选择',async({page})=>{
  await page.goto('/')
  const grid=page.locator('.home-grid')
  await expect(grid.getByRole('button')).toHaveCount(7)
  const nav=page.getByRole('navigation')
  for(const label of ['图片与 PDF 互转','图片与 PDF 压缩','图片与 PDF 水印','图片与 PDF 对比']){
    await expect(grid.getByText(label,{exact:true})).toHaveCount(1)
    await expect(nav.getByText(label,{exact:true})).toHaveCount(1)
  }
  await page.keyboard.press('Control+k')
  const modal=page.getByRole('dialog')
  await expect(modal.getByRole('option')).toHaveCount(7)
  await page.keyboard.press('ArrowDown')
  await expect(modal.getByRole('option').nth(1)).toHaveAttribute('aria-selected','true')
  await modal.getByRole('combobox').fill('watermark')
  await expect(modal.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(page.locator('h1')).toHaveText('图片与 PDF 水印')
  await page.getByRole('navigation').getByText('工具首页').click()
  await page.getByRole('button',{name:/搜索工具/}).click()
  await modal.getByRole('combobox').fill('无法匹配')
  await expect(modal.getByText(/没有匹配/)).toBeVisible()
  await modal.getByRole('combobox').fill('指定大小')
  await expect(modal.getByRole('option')).toHaveCount(1)
  await page.keyboard.press('Enter')
  await expect(page.locator('h1')).toHaveText('图片与 PDF 压缩')
  await page.getByRole('navigation').getByText('工具首页').click()
  await page.locator('.home-drop').evaluate(async el=>{
    const dataTransfer = new DataTransfer()
    const bytes=await new Promise<Blob>(r=>document.createElement('canvas').toBlob(b=>r(b!)))
    for (const name of ['a.png','b.png'])dataTransfer.items.add(new File([bytes],name,{type:'image/png'}))
    el.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}))
  })
  await expect(modal.getByRole('group').getByRole('button')).toHaveCount(3)
  await modal.getByText('图片与 PDF 互转',{exact:true}).click()
  await expect(page.locator('h1')).toHaveText('图片与 PDF 互转')
  await expect(page.getByRole('button',{name:'图片转 PDF',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('article img')).toHaveCount(2)
  await page.getByRole('navigation').getByText('工具首页').click()
  await expect(page.locator('.recent-tools')).toContainText('图片与 PDF 互转')
  await page.locator('.recent-tools').getByText('图片与 PDF 互转').click()
  await expect(page.locator('article img')).toHaveCount(2)
})

test('多页水印预览、校验、编辑、扁平化导出和语言切换',async({page},info)=>{
  const doc=await PDFDocument.create()
  doc.addPage([380,200]).drawText('LocalDoc watermark demo',{x:20,y:140})
  doc.addPage([400,300])
  await page.goto('/#watermark')
  await page.locator('input[type=file]').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer:Buffer.from(await doc.save())})
  const button=(name:string)=>page.getByRole('button',{name,exact:true})
  const input=page.getByRole('textbox',{name:'水印文字'})
  await button('下一页').click()
  await input.fill(' ')
  await expect(button('导出水印 PDF')).toBeDisabled()
  await button('租房').click()
  await expect(input).toHaveValue(/租赁/)
  await input.fill('TEST ONLY')
  await page.locator('input[type=file]').setInputFiles({name:'replacement.png',mimeType:'image/png',buffer:Buffer.from('broken')})
  await expect(page.getByRole('dialog')).toContainText('替换已编辑的文件')
  await button('取消').click()
  await expect(input).toHaveValue('TEST ONLY')
  await page.locator('input[type=date]').fill('2030-01-01')
  await page.getByRole('slider',{name:'不透明度'}).press('End')
  await button('红色').click()
  await page.locator('.language-switch').click()
  await expect(page.getByLabel('Watermark text')).toHaveValue('TEST ONLY')
  await page.getByRole('combobox',{name:'Export format'}).selectOption('png')
  const out=PNG.sync.read(await exported(page,'Export watermarked PNG'))
  expect([out.width,out.height]).toEqual([800,600])
  let dark=0
  for(let i=0;i<out.data.length;i+=4) if(out.data[i]>150&&out.data[i+1]<120) dark++
  expect(dark).toBeGreaterThan(300)
  await page.getByRole('combobox',{name:'Export format'}).selectOption('pdf')
  const pdf=await PDFDocument.load(await exported(page,'Export watermarked PDF'))
  expect(pdf.getPages().map(p=>p.getSize())).toEqual([{width:380,height:200},{width:400,height:300}])
  expect(pdf.getPages().every(p=>p.node.Resources()?.toString().includes('/Image'))).toBeTruthy()
  await page.setViewportSize({width:320,height:768})
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.screenshot({path:info.outputPath('mobile-watermark.png'),fullPage:true})
})

test('全部工具示例在小屏中英文可用',async({page},info)=>{
  await page.setViewportSize({width:360,height:780})
  await page.goto('/')
  const errors:string[]=[]
  page.on('pageerror',error=>errors.push(error.message))
  const ready:Record<string,string>={compress:'导出压缩 PDF',toPdf:'导出 PDF',toImages:'下载当前页',ocr:'导出 TXT',watermark:'导出水印 PDF',compare:'导出对比报告'}
  for(const [name,label] of Object.entries(ready)){
    await page.goto('/#'+name)
    await page.getByRole('button',{name:'试用示例'}).click()
    await expect(page.getByRole('button',{name:label,exact:true})).toBeEnabled({timeout:35000})
    await page.screenshot({path:info.outputPath(name+'.png'),fullPage:true})
    for (const w of [320,390,768,1024,1350]){
      await page.setViewportSize({width:w,height:900})
      for(let i=0;i<2;i++){
        const width=await page.evaluate(()=>document.documentElement.scrollWidth)
        expect.soft(width,name+' at '+w+' locale '+i).toBeLessThanOrEqual(w)
        await page.locator('.language-switch').click()
      }
    }
    await page.screenshot({path:info.outputPath(name+'-desktop.png'),fullPage:true})
    await page.setViewportSize({width:360,height:780})
  }
  expect(errors).toEqual([])
})
