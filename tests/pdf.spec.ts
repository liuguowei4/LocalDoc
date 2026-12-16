import { readFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { unzipSync } from 'fflate'

test.use({ viewport: { width: 1360, height: 900 } })

async function pdf(name: string, widths: number[]) {
  const doc = await PDFDocument.create()
  for (const width of widths) doc.addPage([width, 500]).drawText('LocalDoc ' + width)
  return { name, mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) }
}

async function download(page: Page, button: Locator) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  return readFile(await file.path())
}

async function zippedWidths(data: Buffer) {
  const entries = Object.values(unzipSync(data))
  return Promise.all(entries.map(async (bytes) => {
    const doc = await PDFDocument.load(bytes)
    return doc.getPages().map((p) => p.getWidth())
  }))
}

test('PDF thumbnails, preview, mouse reorder, rotate, undo, delete and append survive merging', async ({ page }) => {
  await page.goto('/#pdf')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const editor = page.getByRole('region', { name: 'PDF 页面整理' })
  const external: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (/^https?:$/.test(url.protocol) && url.origin !== new URL(page.url()).origin) external.push(url.origin)
  })
  await button('试用示例').click()
  await expect(editor.getByText('2 个文件 · 6 页')).toBeVisible()
  await expect(editor.locator('article img')).toHaveCount(6)
  await button('预览第 1 页').click()
  const modal = page.getByRole('dialog')
  await expect(modal.locator('img')).toBeVisible()
  await expect.poll(() => modal.locator('img').evaluate((img: HTMLImageElement) => img.naturalHeight)).toBeGreaterThan(750)
  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()

  const first = button('拖动第 1 页排序')
  const second = button('拖动第 2 页排序')
  await first.hover()
  const destination = (await second.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2, { steps: 16 })
  await page.mouse.up()
  await expect(first.locator('img')).toHaveAttribute('alt', '原文件第 2 页')
  // dnd-kit captures clicks for 50 ms after a pointer drop. Perform a distinct click.
  await button('旋转第 1 页').click({delay:80})
  await expect(first.locator('img')).toHaveAttribute('style', /rotate\(90deg\)/)
  await button('删除第 3 页').click()
  await expect(editor.locator('article')).toHaveCount(5)
  await button('撤销').click()
  await expect(editor.locator('article')).toHaveCount(6)
  await button('删除第 3 页').click()
  const [picker] = await Promise.all([page.waitForEvent('filechooser'), button('添加 PDF').click()])
  await picker.setFiles(await pdf('Append.pdf', [311]))
  await expect(editor.getByText('3 个文件 · 6 页')).toBeVisible()
  const result = await PDFDocument.load(await download(page, button('导出合并 PDF')))
  expect(result.getPageCount()).toBe(6)
  expect(result.getPage(0).getRotation().angle).toBe(90)
  expect(result.getPage(1).getRotation().angle).toBe(0)
  expect(result.getPage(5).getWidth()).toBe(311)
  expect(external).toEqual([])
})

test('PDF split ranges, ZIP and recovery after malformed inputs', async ({ page }) => {
  await page.goto('/#pdf')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'broken.pdf', mimeType: 'application/pdf', buffer: Buffer.from('broken') })
  await expect(page.getByText(/broken.pdf.*无法读取/)).toBeVisible()
  await input.setInputFiles([await pdf('A.pdf', [311, 322]), await pdf('B.pdf', [333, 344])])
  await expect(page.getByText('2 个文件 · 4 页')).toBeVisible()
  await button('按范围拆分').click()
  const range = page.getByRole('textbox', { name: '页码范围' })
  await range.fill('1-9')
  await expect(button('导出拆分 PDF')).toBeDisabled()
  await range.fill('2')
  const part = await PDFDocument.load(await download(page, button('导出拆分 PDF')))
  expect(part.getPages().map((p) => p.getWidth())).toEqual([322])
  await range.fill('2+4，1-2')
  const archive = await download(page, button('导出 ZIP (2)'))
  expect(await zippedWidths(archive)).toEqual([[322, 344], [311, 322]])
  await button('逐页拆分').click()
  const singles = await download(page, button('导出 ZIP (4)'))
  expect(await zippedWidths(singles)).toEqual([[311], [322], [333], [344]])
  await button('清空').click()
  await expect(button('选择 PDF 文件')).toBeVisible()
  await expect(page.getByText(/broken.pdf.*无法读取/)).toHaveCount(0)
})

test('PDF compression reduces a scanned image and preserves its rotated dimensions', async ({ page }) => {
  await page.goto('/#pdf')
  const scan = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 800
    const context = canvas.getContext('2d')!
    const pixels = context.createImageData(canvas.width, canvas.height)
    let seed = 13
    for (let i = 0; i < pixels.data.length; i++) {
      seed = seed * 16807 % 2147483647
      pixels.data[i] = i % 4 === 3 ? 255 : seed % 256
    }
    context.putImageData(pixels, 0, 0)
    return canvas.toDataURL()
  })
  const doc = await PDFDocument.create()
  const image = await doc.embedPng(scan)
  doc.addPage([300, 400]).drawImage(image, { width: 300, height: 400 })
  const buffer = Buffer.from(await doc.save())
  await page.locator('input[type=file]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer })
  await page.getByRole('button', { name: '旋转第 1 页' }).click()
  await page.getByRole('switch', { name: '压缩 PDF' }).click()
  await expect(page.getByText(/文字将无法复制/)).toBeVisible()
  const result = await download(page, page.getByRole('button', { name: '导出合并 PDF' }))
  expect(result.length).toBeLessThan(buffer.length)
  expect(result.length).toBeGreaterThan(10_000)
  expect(result.includes('/DCTDecode')).toBe(true)
  const compressed = await PDFDocument.load(result)
  expect(compressed.getPage(0).getSize()).toEqual({ width: 400, height: 300 })
})
