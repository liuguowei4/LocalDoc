import { test, expect, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const { PNG } = createRequire(import.meta.url)('pngjs')

async function download(page: Page, format: 'PDF' | 'PNG' | 'ZIP', filename?: string) {
  const file = page.waitForEvent('download')
  const name = format === 'ZIP' ? '打包下载 ZIP' : '导出脱敏 ' + format
  await page.getByRole('button', { name, exact: true }).click()
  const result = await file
  expect(result.suggestedFilename()).toBe(filename ?? 'LocalDoc-001.' + format.toLowerCase())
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

test('小写、混合大小写和未标注的挪威 IBAN 完整打码，取消银行卡号后手机号仍受保护', async ({ page }) => {
  const pdf = await PDFDocument.create()
  const sheet = pdf.addPage([460, 260])
  const font = await pdf.embedFont(StandardFonts.Courier)
  const lines = [
    ['', 'de89370400440532013000', 'card'],
    ['', 'gB29 NwBk 6016 1331 9268 19', 'card'],
    ['', 'NO86 1503 1234 567', 'card'],
    ['PHONE NO ', '86 13800138000', 'phone'],
    ['Mobile No ', '86-138-0013-8000', 'phone'],
  ]
  const baseline = (row: number) => 220 - row * 44
  lines.forEach(([label, value], row) => sheet.drawText(label + value, {
    x: 30, y: baseline(row), size: 20, font, color: rgb(0.5, 0.5, 0.5),
  }))
  await page.goto('/#redact')
  await page.locator('input[type=file]').setInputFiles({
    name: 'invoice.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()),
  })
  const cards = page.getByRole('checkbox', { name: '银行卡号' })
  const format = page.getByRole('combobox', { name: '导出格式' })
  await expect(page.getByRole('button', { name: /移除银行卡号遮罩/ })).toHaveCount(3)
  await expect(page.getByRole('button', { name: /移除手机号码遮罩/ })).toHaveCount(2)

  function verifyMasks(bytes: Buffer, includeCards: boolean) {
    const { width, height, data } = PNG.sync.read(bytes)
    const scale = width / sheet.getWidth()
    lines.forEach(([label, value, kind], row) => {
      // Gray text on white lets us distinguish an unmasked glyph from the black mask.
      const y = height - Math.round((baseline(row) + 7) * scale)
      const left = 30 + font.widthOfTextAtSize(label, 20)
      const right = left + font.widthOfTextAtSize(value, 20)
      const masked = includeCards || kind === 'phone'
      const pixels: number[] = []
      for (let x = Math.ceil((left + 1) * scale); x < (right - 1) * scale; x++) {
        pixels.push(data[4 * (y * width + x)])
      }
      if (masked) expect(Math.max(...pixels), value).toBeLessThan(32)
      else {
        expect(Math.min(...pixels), value).toBeGreaterThan(90)
        expect(Math.min(...pixels), value).toBeLessThan(190)
      }
    })
  }
  await format.selectOption('png')
  verifyMasks(await download(page, 'PNG'), true)
  await cards.uncheck()
  await expect(page.getByRole('checkbox', { name: '手机号码' })).toBeChecked()
  verifyMasks(await download(page, 'PNG'), false)
  await format.selectOption('pdf')
  const filtered = await download(page, 'PDF')
  await checkFlattened(filtered, [[460, 260]])
  await page.goto('/#toImages')
  await page.locator('input[type=file]').setInputFiles({ name: 'filtered.pdf', mimeType: 'application/pdf', buffer: filtered })
  const [rendered] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下载当前页' }).click()])
  verifyMasks(await readFile(await rendered.path()), false)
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
  await page.getByRole('checkbox', {name:'匿名文件名'}).uncheck()
  const format = page.getByRole('combobox', { name: '导出格式' })
  await expect(format).toHaveValue('pdf')
  await format.selectOption('png-all')
  const zip = unzipSync(await download(page, 'ZIP', '电话截图-已脱敏.zip'))
  expect(Object.keys(zip)).toEqual(['电话截图-已脱敏-p001.png'])
  await page.getByRole('checkbox', {name:'匿名文件名'}).check()
  await format.selectOption('png')
  const black = sample(await download(page, 'PNG'))
  expect(sample(Buffer.from(zip['电话截图-已脱敏-p001.png']))).toEqual(black)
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

test('横向与旋转页保留独立遮罩，四种导出格式遵循页码和打码范围', async ({ page }, info) => {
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
  await page.getByRole('checkbox', {name:'匿名文件名'}).uncheck()
  const format = page.getByRole('combobox', { name: '导出格式' })
  await expect(format).toHaveValue('pdf')
  await expect(format.getByRole('option')).toHaveText(['PDF · 全部页面', 'PDF · 当前页', 'PNG · 全部页面', 'PNG · 当前页'])
  await expect(page.getByRole('button', {name: /移除电子邮箱遮罩/})).toHaveCount(1)
  await page.getByRole('button', {name: '下一页'}).click()
  const phone = page.getByRole('button', {name: /移除手机号码遮罩/})
  await expect(phone).toBeVisible()
  const box = (await phone.boundingBox())!
  expect(box.height).toBeGreaterThan(box.width)
  await checkFlattened(await download(page, 'PDF', '多页-已脱敏.pdf'), [[480, 240], [240, 480]])
  await format.selectOption('pdf-current')
  await expect(format).toHaveAccessibleDescription('仅第 2 页')
  const currentPdf = await download(page, 'PDF', '多页-已脱敏-p2.pdf')
  await checkFlattened(currentPdf, [[240, 480]])

  // At 144 dpi the first text runs horizontally near y=264, the second vertically near x=216.
  function verifyMask(bytes: Uint8Array, rotated: boolean) {
    const { width, height, data } = PNG.sync.read(Buffer.from(bytes))
    expect([width, height]).toEqual(rotated ? [480, 960] : [960, 480])
    const rgba = (x: number, y: number) => data.subarray((y * width + x) * 4, (y * width + x + 1) * 4)
    expect([...rgba(10, 10)]).toEqual([255, 255, 255, 255])
    let deviation = 0
    for (let pos = 130; pos < 260; pos++) {
      const [r, g, b, a] = rotated ? rgba(216, pos) : rgba(pos, 264)
      deviation = Math.max(deviation, r, g, b, 255 - a)
    }
    expect(deviation).toBeLessThan(12)
    return data
  }
  await format.selectOption('png')
  const currentPng = verifyMask(await download(page, 'PNG', '多页-已脱敏-p2.png'), true)
  await format.selectOption('png-all')
  await page.locator('.language-switch').click()
  const english = page.getByRole('combobox', { name: 'Export format' })
  await expect(english).toHaveValue('png-all')
  await expect(english).toHaveAccessibleDescription('2 PNGs · ZIP')
  await expect(english.getByRole('option')).toHaveText(['PDF · All pages', 'PDF · Current page', 'PNG · All pages', 'PNG · Current page'])
  await expect(page.getByRole('button', { name: 'Download ZIP' })).toBeEnabled()
  await page.locator('.language-switch').click()
  const zip = unzipSync(await download(page, 'ZIP', '多页-已脱敏.zip'))
  expect(Object.keys(zip)).toEqual(['多页-已脱敏-p001.png', '多页-已脱敏-p002.png'])
  verifyMask(zip['多页-已脱敏-p001.png'], false)
  expect(verifyMask(zip['多页-已脱敏-p002.png'], true).equals(currentPng)).toBe(true)

  await page.getByRole('checkbox', { name: /手机号码/ }).uncheck()
  await expect(page.getByText('有 1 页没有遮罩，将保留原画面。')).toBeVisible()
  await expect(page.getByRole('button', { name: '打包下载 ZIP' })).toBeEnabled()
  await page.getByRole('button', { name: '上一页' }).click()
  await page.getByRole('button', { name: '查看第 2 页' }).click()
  await format.selectOption('pdf-current')
  await expect(page.getByText('当前页没有遮罩，请手动框选或切换页面。')).toBeVisible()
  await expect(page.getByRole('button', { name: '导出脱敏 PDF' })).toBeDisabled()
  await format.selectOption('png')
  await expect(page.getByRole('button', { name: '导出脱敏 PNG' })).toBeDisabled()
  await page.setViewportSize({ width: 320, height: 768 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.screenshot({path:info.outputPath('mobile-redact.png'), fullPage:true})
  await page.getByRole('button', { name: '查看第 1 页' }).click()
  await expect(format).toHaveAccessibleDescription('仅第 1 页')
  await expect(page.getByRole('button', { name: '导出脱敏 PNG' })).toBeEnabled()
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('checkbox', { name: /电子邮箱/ }).uncheck()
  await format.selectOption('png-all')
  await expect(page.getByRole('button', { name: '打包下载 ZIP' })).toBeDisabled()
  await format.selectOption('pdf')
  await expect(page.getByRole('button', { name: '导出脱敏 PDF' })).toBeDisabled()

  // Render the exported PDF independently: flattening alone would not prove masking.
  await page.goto('/#toImages')
  await page.locator('input[type=file]').setInputFiles({ name: '导出.pdf', mimeType: 'application/pdf', buffer: currentPdf })
  const [rendered] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '下载当前页' }).click()])
  verifyMask(await readFile(await rendered.path()), true)
})

test('取消打包保留编辑，迟到的编码结果不会下载或计入历史', async ({ page }) => {
  await page.goto('/#redact')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('试用示例').click()
  await expect(page.getByText('已标记 5 处')).toBeVisible()
  await button('马赛克').click()
  const format = page.getByRole('combobox', { name: '导出格式' })
  await format.selectOption('png-all')
  // Hold a real encoded PNG until after cancellation, independent of CPU speed.
  await page.evaluate(() => {
    const encode = HTMLCanvasElement.prototype.toBlob
    HTMLCanvasElement.prototype.toBlob = function (callback, mime, quality) {
      HTMLCanvasElement.prototype.toBlob = encode
      encode.call(this, blob => {
        window.addEventListener('release-png', () => callback(blob), { once: true })
        document.body.dataset.encoded = 'ready'
      }, mime, quality)
    }
  })
  const downloads: string[] = []
  page.on('download', file => downloads.push(file.suggestedFilename()))
  await button('打包下载 ZIP').click()
  await expect(page.locator('body')).toHaveAttribute('data-encoded', 'ready')
  await expect(format).toBeDisabled()
  await button('取消导出').click()
  await page.evaluate(() => window.dispatchEvent(new Event('release-png')))
  await expect(format).toHaveValue('png-all')
  await expect(button('马赛克')).toHaveAttribute('aria-pressed', 'true')
  const zip = unzipSync(await download(page, 'ZIP'))
  expect(Object.keys(zip)).toHaveLength(1)
  expect(downloads).toHaveLength(1)
  await page.goto('/#history')
  await expect(page.getByText(/已为您本地安全处理 1 个文件/)).toBeVisible()
})
