import { expect, test } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { readFile } from 'node:fs/promises'

test('OCR 优先保留 PDF 文字，逐页编辑、切换语言并按页序复制和导出', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (text: string) => { document.body.dataset.copy = text } },
    })
  })
  const pdf = await PDFDocument.create()
  pdf.addPage().drawText('First line\nNext line', {x:60,y:600})
  pdf.addPage().drawText('Page two', {x:60,y:510})
  await page.goto('/#ocr')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await page.locator('input[type="file"]').setInputFiles({
    name:'会议资料.pdf', mimeType:'application/pdf', buffer:Buffer.from(await pdf.save()),
  })
  const field = page.getByRole('textbox', {name:'提取的文字'})
  await expect(field).toHaveValue('First line\nNext line')
  await button('下一页').click()
  await expect(field).toHaveValue('Page two')
  await field.fill('第二页校对结果')
  await button('整份 OCR').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await button('取消').click()
  await expect(field).toHaveValue('第二页校对结果')
  await button('上一页').click()
  await page.locator('.language-switch').click()
  await expect(page.getByRole('textbox',{name:'Extracted text'})).toHaveValue('First line\nNext line')
  await button('Copy all').click()
  const expected = 'First line\nNext line\n\n第二页校对结果'
  expect(await page.locator('body').getAttribute('data-copy')).toBe(expected)
  const download = page.waitForEvent('download')
  await button('Export TXT').click()
  const txt = await download
  expect(txt.suggestedFilename()).toBe('会议资料.txt')
  expect((await readFile(await txt.path(),'utf8')).replace(/^\ufeff/, '')).toBe(expected)
  await page.getByRole('navigation').getByText('History',{exact:true}).click()
  await expect(button('Delete entry for 会议资料.pdf')).toBeVisible()
  const saved = await page.evaluate(async () => {
    const request = indexedDB.open('localdoc')
    return new Promise<string>((resolve, reject) => {
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const tasks = db.transaction('tasks').objectStore('tasks').getAll()
        tasks.onsuccess = () => resolve(JSON.stringify(tasks.result))
        tasks.onerror = () => reject(tasks.error)
        db.close()
      }
    })
  })
  expect(saved).toContain('会议资料.pdf')
  expect(saved).not.toMatch(/First line|第二页校对结果/)
})

test('损坏文件可重新选择，断网 OCR 真正读取图片并支持手动复制', async ({ page, context }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', {value:undefined}))
  await page.goto('/#ocr')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await page.locator('input[type="file"]').setInputFiles({
    name:'损坏.png', mimeType:'image/png', buffer:Buffer.from('invalid'),
  })
  await expect(page.getByText(/无法读取此文件/)).toBeVisible()
  await page.getByRole('button',{name:'关闭文件'}).click()
  await page.getByRole('button',{name:'试用示例'}).click()
  const field = page.getByRole('textbox',{name:'提取的文字'})
  await expect(field).toHaveValue(/13800138000/, {timeout:45_000})
  await field.fill('手动校对')
  await page.getByRole('button',{name:'复制文字'}).click()
  await expect(page.getByRole('textbox',{name:'待复制文字'})).toHaveValue('手动校对')
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:320,height:720})
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
