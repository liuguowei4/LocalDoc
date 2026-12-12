import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { PDFDocument, degrees } from 'pdf-lib'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const { PNG } = createRequire(import.meta.url)('pngjs')

async function download(page: Page, format: 'PDF' | 'PNG') {
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出脱敏 ' + format }).click()
  const result = await file
  expect(result.suggestedFilename()).toMatch(new RegExp('已脱敏.*\\.' + format.toLowerCase() + '$'))
  return readFile(await result.path())
}

async function checkFlattened(bytes: Buffer, sizes: number[][]) {
  const document = await getDocument({ data: Uint8Array.from(bytes) }).promise
  try {
    expect(document.numPages).toBe(sizes.length)
    for (const [index, size] of sizes.entries()) {
      const page = await document.getPage(index + 1)
      const { width, height } = page.getViewport({ scale: 1 })
      expect([width, height]).toEqual(size)
      expect((await page.getTextContent()).items).toHaveLength(0)
      expect(await page.getAnnotations()).toHaveLength(0)
      const ops = await page.getOperatorList()
      expect(ops.fnArray).toContain(OPS.paintImageXObject)
      expect(ops.fnArray).not.toContain(OPS.showText)
    }
  } finally {
    await document.destroy()
  }
}

test('五类合同信息支持逐项复核、手动框选、撤销，导出 PDF 只保留图像', async ({ page }) => {
  await page.goto('/#redact')
  await page.getByRole('button', { name: '试用示例' }).click()
  await expect(page.getByText('已标记 5 处')).toBeVisible()
  for (const category of ['手机号码', '身份证号', '电子邮箱', '银行卡号', '金额']) {
    await expect(page.getByRole('button', { name: new RegExp('移除' + category + '遮罩') })).toHaveCount(1)
  }
  const email = page.getByRole('checkbox', { name: /电子邮箱/ })
  await email.uncheck()
  await expect(page.getByText('已标记 4 处')).toBeVisible()
  await email.check()

  const preview = page.getByLabel('脱敏预览，可拖动框选')
  await preview.hover({ position: { x: 18, y: 28 } })
  const region = (await preview.boundingBox())!
  await page.mouse.down()
  await page.mouse.move(region.x + 170, region.y + 82, { steps: 4 })
  await page.mouse.up()
  await expect(page.getByText('已标记 6 处')).toBeVisible()
  await page.getByRole('button', { name: /移除手动框选遮罩/ }).click()
  await expect(page.getByText('已标记 5 处')).toBeVisible()
  await page.getByRole('button', { name: '撤销上一次编辑' }).click()
  await expect(page.getByText('已标记 6 处')).toBeVisible()
  await checkFlattened(await download(page, 'PDF'), [[560, 750]])
})

test('本地中英文 OCR 自动框选，三种 PNG 样式实际覆盖源像素', async ({ page, context, baseURL }) => {
  const requests: URL[] = []
  context.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(new URL(req.url()))
  })
  await page.goto('/#redact')
  const fixture = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1400
    canvas.height = 540
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, 1400, 540)
    ctx.fillStyle = '#111'
    ctx.font = '60px Arial, sans-serif'
    ctx.fillText('13800138000', 100, 146)
    ctx.fillText('demo@example.com', 100, 286)
    ctx.fillText('Example', 100, 426)
    return canvas.toDataURL().split(',')[1]
  })
  const buffer = Buffer.from(fixture, 'base64')
  await page.locator('input[type=file]').setInputFiles({name: '电话截图.png', mimeType: 'image/png', buffer})
  await expect(page.getByRole('button', {name: /移除手机号码遮罩/})).toHaveCount(1, {timeout: 60_000})
  await expect(page.getByRole('button', {name: /移除电子邮箱遮罩/})).toHaveCount(1)
  expect(requests.map((url) => url.pathname)).toEqual(expect.arrayContaining([
    '/ocr/worker.min.js', '/ocr/lang/eng.traineddata.gz', '/ocr/lang/chi_sim.traineddata.gz',
  ]))
  expect(requests.every((url) => url.origin === new URL(baseURL!).origin)).toBe(true)

  function sample(blob: Buffer) {
    const { width, height, data } = PNG.sync.read(blob)
    expect([width, height]).toEqual([1400, 540])
    const channel: number[] = []
    const alpha: number[] = []
    for (let x = 125; x < 415; x++) {
      const index = (122 * width + x) * 4
      alpha.push(data[index + 3])
      channel.push(data[index])
    }
    expect(alpha.every((v) => v === 255)).toBe(true)
    return channel
  }
  const original = sample(buffer)
  const black = sample(await download(page, 'PNG'))
  expect(black.every((v) => v === 0)).toBe(true)
  expect(original).not.toEqual(black)
  await page.getByRole('button', {name: '马赛克'}).click()
  const mosaic = sample(await download(page, 'PNG'))
  await page.getByRole('button', {name: '高斯模糊'}).click()
  const blurred = sample(await download(page, 'PNG'))
  for (const style of [mosaic, blurred]) {
    expect(style).not.toEqual(original)
    expect(new Set(style).size).toBeGreaterThan(1)
  }
  expect(mosaic).not.toEqual(blurred)
})

test('横向与旋转页保留独立遮罩，PDF 包含全部页面', async ({ page }) => {
  const pdf = await PDFDocument.create()
  pdf.addPage([480, 240]).drawText('user@example.com', { x: 50, y: 100 })
  const rotated = pdf.addPage([480, 240])
  rotated.setRotation(degrees(90))
  rotated.drawText('13800138000', { x: 50, y: 100 })
  await page.goto('/#redact')
  await page.locator('input[type=file]').setInputFiles({
    name: '多页.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()),
  })
  await expect(page.getByText('已标记 2 处')).toBeVisible()
  await expect(page.getByRole('button', {name: /移除电子邮箱遮罩/})).toHaveCount(1)
  await page.getByRole('button', {name: '下一页'}).click()
  const phone = page.getByRole('button', {name: /移除手机号码遮罩/})
  await expect(phone).toBeVisible()
  const box = (await phone.boundingBox())!
  expect(box.height).toBeGreaterThan(box.width)
  await checkFlattened(await download(page, 'PDF'), [[480, 240], [240, 480]])
})
