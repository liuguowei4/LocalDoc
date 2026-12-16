import {test, expect} from '@playwright/test'

test('生产版断网重载后可打开 PDF、识别图片、打包下载', async ({page,context,baseURL})=>{
  const external: string[] = []
  context.on('request', req=>{
    if(/^https?:/.test(req.url()) && new URL(req.url()).origin !== baseURL) external.push(req.url())
  })
  await page.goto('/')
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('navigation').getByText('PDF 合并与拆分').click()
  await page.getByText('试用示例').click()
  await expect(page.locator('article img')).toHaveCount(6)
  await page.getByRole('navigation').getByText('智能打码脱敏').click()
  const data = await page.evaluate(()=>{
    const el=document.createElement('canvas')
    el.width=1100;el.height=160
    const ctx=el.getContext('2d')!
    ctx.fillStyle='#FFF'
    ctx.fillRect(0,0,1100,160)
    ctx.fillStyle='#000'
    ctx.font='60px Arial'
    ctx.fillText('13800138000', 50,105)
    return el.toDataURL().split(',')[1]
  })
  await page.locator('input[type=file]').setInputFiles({name:'offline.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')})
  await expect(page.getByRole('button',{name:/移除手机号码遮罩/})).toHaveCount(1,{timeout:30000})
  await page.getByRole('navigation').getByText('图片与 PDF 压缩').click()
  await page.getByText('试用示例').click()
  await expect(page.getByText('已处理 3 / 3')).toBeVisible()
  const file=page.waitForEvent('download')
  await page.getByText('打包下载 ZIP').click()
  expect((await file).suggestedFilename()).toMatch(/\.zip$/)
  expect(external).toEqual([])
})

test('Vite 开发模式可使用 PDF Web Worker', async ({page})=>{
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error') errors.push(e.text())})
  await page.goto('http://127.0.0.1:24198/#pdf')
  await page.getByText('试用示例').click()
  await expect(page.locator('article img')).toHaveCount(6,{timeout:20000})
  expect(page.workers().some(worker=>worker.url().includes('pdf.worker.ts'))).toBe(true)
  expect(errors).toEqual([])
})
