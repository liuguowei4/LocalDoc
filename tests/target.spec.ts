import { expect, test, type Locator, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { unzipSync } from 'fflate'

const { PNG } = createRequire(import.meta.url)('pngjs')

function pixels() {
  const width = 640, height = 480
  const data = Buffer.alloc(width * height * 4)
  let seed = 43
  for (let i = 0; i < data.length; i += 4) {
    seed = seed * 16807 % 2147483647
    data.writeUInt32LE(seed, i)
    data[i + 3] = i % (width * 4) < 250 ? 0 : 255
  }
  return PNG.sync.write({ width, height, data }) as Buffer
}

async function download(page: Page, button: Locator) {
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()])
  return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
}

test('per-image limits preserve WebP transparency and exclude oversize lossless PNGs', async ({ page }) => {
  await page.goto('/#images')
  const buffer = pixels()
  await page.locator('input[type=file]').setInputFiles(['a', 'b'].map(name => ({
    name: name + '.png', mimeType: 'image/png', buffer,
  })))
  await page.getByRole('switch', { name: '指定大小' }).click()
  const amount = page.getByRole('spinbutton', { name: '目标大小' })
  const zip = page.getByRole('button', { name: '打包下载 ZIP' })
  await amount.fill('0')
  await expect(zip).toBeDisabled()
  await expect(amount).toHaveAttribute('aria-invalid', 'true')
  await amount.fill('20')
  await expect(page.getByText('已缩小', { exact: true })).toBeVisible()
  const exported = unzipSync((await download(page, zip)).bytes)
  expect(Object.keys(exported)).toHaveLength(2)
  for (const bytes of Object.values(exported)) {
    expect(bytes.length).toBeLessThanOrEqual(20 * 1024)
    expect(Buffer.from(bytes.subarray(8, 12)).toString()).toBe('WEBP')
  }
  const alpha = await page.evaluate(async data => {
    const img = await createImageBitmap(new Blob([Uint8Array.from(data)], { type: 'image/webp' }))
    const ctx = document.createElement('canvas').getContext('2d')!
    ctx.drawImage(img, 0, 0)
    img.close()
    return ctx.getImageData(4, 4, 1, 1).data[3]
  }, Array.from(exported['a.webp']))
  expect(alpha).toBe(0)
  await page.getByRole('button', { name: 'PNG', exact: true }).click()
  await expect(page.getByText('2 张失败')).toBeVisible()
  await expect(zip).toBeDisabled()
  await page.getByRole('button', { name: '2 MB', exact:true }).click()
  await expect(zip).toBeEnabled()
  await expect(page.getByRole('combobox', { name: '大小单位' })).toHaveValue('MB')
})

test('PDF targets check the final file, keep rotated dimensions, and recover from a size miss', async ({ page }) => {
  await page.goto('/#compress')
  const doc = await PDFDocument.create()
  const png = await doc.embedPng(pixels())
  doc.addPage([400, 300]).drawImage(png, { width: 400, height: 300 })
  doc.addPage([300, 500]).drawText('Keep text when possible')
  const buffer = Buffer.from(await doc.save())
  await page.locator('input[type=file]').setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer })
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.getByRole('switch', { name: '指定大小' })).toBeChecked()
  await button('旋转第 1 页').click()
  await button('100 KB').click()
  const limit = page.getByRole('spinbutton', { name: '目标大小' })
  await limit.fill('0')
  await expect(button('导出压缩 PDF')).toBeDisabled()
  await limit.fill('1')
  await button('导出压缩 PDF').click()
  await expect(page.getByText(/仍超出上限，未导出/)).toBeVisible()
  await button('200 KB').click()
  const output = await download(page, button('导出压缩 PDF'))
  expect(output.name).toBe('scan-压缩.pdf')
  expect(output.bytes.length).toBeLessThanOrEqual(200 * 1024)
  expect(output.bytes.includes('/DCTDecode')).toBe(true)
  const result = await PDFDocument.load(output.bytes)
  expect(result.getPageCount()).toBe(2)
  expect(result.getPage(0).getSize()).toEqual({ width: 300, height: 400 })
  await button('逐页拆分').click()
  await button('100 KB').click()
  const zip = await download(page, button('导出 ZIP (2)'))
  const parts = Object.values(unzipSync(zip.bytes))
  expect(parts).toHaveLength(2)
  for (const part of parts) expect(part.length).toBeLessThanOrEqual(100 * 1024)
  expect(Buffer.from(parts[1]).includes('/DCTDecode')).toBe(false)
})

test('追加同名 PDF 后默认分别压缩，保留页序和旋转，也可切换为合并导出', async ({ page }, info) => {
  await page.goto('/#compress')
  const input = page.locator('input[type=file]')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  async function contract(widths: number[]) {
    const doc = await PDFDocument.create()
    for (const width of widths) doc.addPage([width, 500]).drawText('Contract ' + width, { x: 35, y: 430 })
    return { name: '合同.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await doc.save()) }
  }
  await input.setInputFiles(await contract([310, 320]))
  await expect(button('导出压缩 PDF')).toBeEnabled()
  await button('旋转第 1 页').click()
  await button('100 KB').click()
  await input.setInputFiles(await contract([340]))
  await expect(button('分别压缩')).toHaveAttribute('aria-pressed', 'true')
  await expect(button('100 KB')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('article img')).toHaveCount(3)
  await page.screenshot({ path: info.outputPath('batch-pdf.png'), animations: 'disabled', fullPage: true })
  await page.setViewportSize({ width: 320, height: 800 })
  await page.locator('.language-switch').click()
  await expect(button('Export ZIP (2)')).toBeEnabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.locator('.language-switch').click()
  await page.setViewportSize({ width: 1440, height: 900 })

  const parts = unzipSync((await download(page, button('导出 ZIP (2)'))).bytes)
  expect(Object.keys(parts)).toEqual(['合同.pdf', '合同 (2).pdf'])
  const [first, second] = await Promise.all(Object.values(parts).map(bytes => PDFDocument.load(bytes)))
  expect(first.getPages().map(p => p.getWidth())).toEqual([310, 320])
  expect(first.getPage(0).getRotation().angle).toBe(90)
  expect(second.getPages().map(p => p.getWidth())).toEqual([340])
  await button('合并压缩').click()
  const merged = await PDFDocument.load((await download(page, button('导出合并 PDF'))).bytes)
  expect(merged.getPages().map(p => p.getWidth())).toEqual([310, 320, 340])
  await button('分别压缩').click()
  await button('删除第 3 页').click()
  const single = await download(page, button('导出压缩 PDF'))
  expect((await PDFDocument.load(single.bytes)).getPageCount()).toBe(2)
})

test('一份 PDF 超限时指出文件名且不下载半包，调高上限后逐份达标', async ({ page }) => {
  const small = await PDFDocument.create()
  small.addPage().drawText('Keep original')
  const scan = await PDFDocument.create()
  const png = await scan.embedPng(pixels())
  scan.addPage([400, 300]).drawImage(png, { width: 400, height: 300 })
  const original = Buffer.from(await small.save())
  await page.goto('/#compress')
  await page.locator('input[type=file]').setInputFiles([
    { name: 'note.pdf', mimeType: 'application/pdf', buffer: original },
    { name: 'scan.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await scan.save()) },
  ])
  const zip = page.getByRole('button', { name: '导出 ZIP (2)' })
  const downloads: string[] = []
  page.on('download', file => downloads.push(file.suggestedFilename()))
  await page.getByRole('button', { name: '100 KB', exact: true }).click()
  await page.getByRole('spinbutton', { name: '目标大小' }).fill('2')
  await zip.click()
  await expect(page.getByRole('alert').filter({ hasText: 'scan.pdf' })).toContainText('仍超出上限，未导出')
  expect(downloads).toHaveLength(0)
  await page.getByRole('button', { name: '200 KB', exact: true }).click()
  const parts = unzipSync((await download(page, zip)).bytes)
  expect(downloads).toHaveLength(1)
  expect(Buffer.from(parts['note.pdf']).equals(original)).toBe(true)
  expect(parts['scan.pdf'].length).toBeLessThanOrEqual(200 * 1024)
  expect((await PDFDocument.load(parts['scan.pdf'])).getPageCount()).toBe(1)
})
