import { test, expect } from '@playwright/test'

test('工作台、深色模式、文件拖放与历史偏好均在本机运行', async ({page},testInfo)=>{
  const errors:string[] = []
  const external:string[] = []
  page.on('pageerror',e=>errors.push(e.message))
  page.context().on('request', req=>{
    if(/^https?:/.test(req.url()) && !req.url().startsWith('http://127.0.0.1:24197/')) external.push(req.url())
  })
  await page.goto('/')
  await expect(page.getByRole('heading',{name:'本地工作台'})).toBeVisible()
  await page.screenshot({path:testInfo.outputPath('desktop.png')})
  await page.getByLabel('切换深色模式').click()
  await page.reload()
  await expect(page.locator('html')).toHaveClass('dark')
  await page.screenshot({path:testInfo.outputPath('dark.png')})
  await page.getByLabel('切换浅色模式').click()
  await page.getByRole('button',{name:/设置/}).click()
  await page.getByLabel('记录处理历史').click()
  await page.keyboard.press('Escape')
  await page.getByRole('navigation').getByText('PDF 合并与拆分').click()
  await page.getByText('试用示例').click()
  await page.getByText('导出合并 PDF').waitFor()
  await page.waitForFunction(()=>document.querySelectorAll('main img[src^="blob:"]').length===6)
  await page.screenshot({path:testInfo.outputPath('workspace.png')})
  const downloading = page.waitForEvent('download')
  await page.getByText('导出合并 PDF').click()
  await downloading
  await page.getByRole('button',{name:'历史记录'}).click()
  await expect(page.getByText('还没有处理记录')).toBeVisible()
  await page.getByRole('button',{name:/设置/}).click()
  await page.getByLabel('记录处理历史').click()
  await page.keyboard.press('Escape')
  await page.getByRole('navigation').getByText('图片与 PDF 压缩').click()
  await expect(page.getByRole('button',{name:'图片压缩',exact:true})).toHaveAttribute('aria-pressed','true')
  await page.locator('.drop-zone').evaluate(async (el)=>{
    const canvas=document.createElement('canvas')
    const blob = await new Promise<Blob>(resolve=>canvas.toBlob(b=>resolve(b!)))
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File([blob],'sample.png',{type:'image/png'}))
    el.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer}))
  })
  await expect(page.getByText('已处理 1 / 1')).toBeVisible()
  const zip=page.waitForEvent('download')
  await page.getByText('打包下载 ZIP').click()
  await zip
  await page.getByRole('button',{name:'历史记录'}).click()
  await expect(page.getByRole('paragraph').filter({hasText:/^sample\.png$/})).toBeVisible()
  await page.getByText('清空历史',{exact:true}).click()
  await page.getByText('确认清空').click()
  await expect(page.getByText('还没有处理记录')).toBeVisible()
  expect(errors).toEqual([])
  expect(external).toEqual([])
})

test('小屏导航可用，没有水平溢出', async ({page},testInfo)=>{
  await page.setViewportSize({width:390,height:844})
  await page.goto('/')
  await expect(page.getByText('选择文件',{exact:true})).toBeVisible()
  await page.screenshot({path:testInfo.outputPath('mobile.png')})
  for(const name of ['智能打码脱敏','图片与 PDF 压缩','图片与 PDF 互转','历史记录','PDF 合并与拆分']){
    await page.getByLabel('打开菜单').click()
    await page.getByRole('dialog').getByText(name).click()
    await expect(page.getByRole('heading',{name,exact:true})).toBeVisible()
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
})
