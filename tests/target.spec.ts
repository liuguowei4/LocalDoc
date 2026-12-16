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
