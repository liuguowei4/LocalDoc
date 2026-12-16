import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { test, expect, type Page } from '@playwright/test'
import { PDFDocument, degrees, rgb } from 'pdf-lib'
import { unzipSync } from 'fflate'

const { PNG } = createRequire(import.meta.url)('pngjs')

async function download(page: Page, name: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name, exact: true }).click()])
  expect(await file.failure()).toBeNull()
  return { data: await readFile(await file.path()), name: file.suggestedFilename() }
}

function picture(width: number, height: number, name: string) {
  const data = Buffer.alloc(width * height * 4)
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) data.set(x < width / 2 ? [228, 32, 76, 255] : [0, 0, 0, 0], (y * width + x) * 4)
  }
  const buffer: Buffer = PNG.sync.write({ width, height, data })
  return { name, mimeType: 'image/png', buffer }
}

test('图片排版、调整页序、旋转与追加后导出的 PDF 可转回图片', async ({ page }) => {
  await page.goto('/#toPdf')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles([picture(120, 80, 'wide.png'), picture(100, 200, 'tall.png'),
    { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('broken') }])
  await expect(page.getByText('broken.jpg', { exact: true })).toBeVisible()
  await expect(page.locator('article img')).toHaveCount(2)
  const first = button('拖动第 1 张图片排序')
  await first.hover()
  const destination = (await button('拖动第 2 张图片排序').boundingBox())!
  await page.mouse.down()
  await page.mouse.move(destination.x + destination.width / 2, destination.y + destination.height / 2, { steps: 15 })
  await page.mouse.up()
  await expect(first.locator('img')).toHaveAttribute('alt', 'tall.png')
  // dnd-kit suppresses the synthetic click immediately after a drag.
  await button('旋转第 1 张图片').click({ delay: 80 })
  await button('移除第 2 张图片').click()
  await picker.setInputFiles(picture(80, 80, 'square.png'))
  await expect(page.getByRole('status').filter({hasText:/共 2 页/})).toBeVisible()
  await expect(page.locator('article img').nth(1)).toHaveAttribute('alt', 'square.png')
  await button('撤销').click()
  await page.getByRole('combobox', { name: '页面尺寸' }).selectOption('image')
  await page.getByRole('combobox', { name: '页边距' }).selectOption('0')
  const { data, name } = await download(page, '导出 PDF')
  const pdf = await PDFDocument.load(data)
  expect(pdf.getPages().map(p => p.getSize())).toEqual([
    { width: 150, height: 75 }, { width: 90, height: 60 }, { width: 60, height: 60 },
  ])
  await button('PDF 转图片').click()
  await expect(page.getByRole('heading', { level:1 })).toHaveText('图片与 PDF 互转')
  await expect(button('PDF 转图片')).toHaveAttribute('aria-pressed', 'true')
  await picker.setInputFiles({ name, buffer: data, mimeType: 'application/pdf' })
  const png = PNG.sync.read((await download(page, '下载当前页')).data)
  expect([png.width, png.height]).toEqual([300, 150])
  const pixel = (y: number) => Array.from(png.data.subarray(4 * (300 * y + 130), 4 * (300 * y + 130) + 4)) as number[]
  expect(pixel(20)[1]).toBeLessThan(50)
  expect(Math.min(...pixel(130))).toBeGreaterThan(248)
  await button('图片转 PDF').click()
  await expect(page.getByRole('combobox', { name: '页面尺寸' })).toHaveValue('image')
  await expect(page.getByRole('combobox', { name: '页边距' })).toHaveValue('0')
  await expect(page.getByRole('article')).toHaveCount(3)
  await expect(first.locator('img')).toHaveAttribute('alt', 'tall.png')
  await button('PDF 转图片').click()
  await expect(button('下载当前页')).toBeEnabled()
})

test('PDF 转图片，错误恢复、旋转、页码范围、PNG 与 JPG、历史记录', async ({ page }) => {
  await page.goto('/#toImages')
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles({ name: 'bad.pdf', mimeType: 'application/pdf', buffer: Buffer.from('bad') })
  await expect(page.getByText(/无法读取 PDF/)).toBeVisible()
  const pdf = await PDFDocument.create()
  for (const width of [120, 144, 192]) {
    const p = pdf.addPage([width, 96])
    p.drawRectangle({ width, height: 96, color: rgb(0.85, 0.1, 0.1) })
    if (width === 192) p.setRotation(degrees(90))
  }
  await picker.setInputFiles({ name: '三页.pdf', mimeType: 'application/pdf', buffer: Buffer.from(await pdf.save()) })
  const range = page.getByRole('textbox', { name: '页码范围' })
  await range.fill('0-3')
  await expect(page.getByRole('button', { name: '下载当前页' })).toBeDisabled()
  await range.fill('1，3')
  await page.getByRole('combobox', { name: '渲染分辨率' }).selectOption('72')
  await page.getByRole('button', { name: '下一页' }).click()
  await expect(page.getByRole('img', { name: '第 3 页预览' })).toBeVisible()
  const { data } = await download(page, '打包下载 ZIP')
  const out = unzipSync(data)
  expect(Object.keys(out)).toEqual(['三页-001.png', '三页-003.png'])
  const image = PNG.sync.read(Buffer.from(out['三页-003.png']))
  expect([image.width, image.height]).toEqual([96, 192])
  expect(image.data[0]).toBeGreaterThan(200)
  await page.getByRole('button', { name: 'JPG', exact: true }).click()
  await page.getByRole('slider', { name: 'JPG 画质' }).press('ArrowLeft')
  const jpg = await download(page, '下载当前页')
  expect(jpg.name).toBe('三页-003.jpg')
  expect(jpg.data.readUInt16BE(0)).toBe(0xffd8)
  await page.goto('/#history')
  await expect(page.getByText('三页.pdf', { exact: true }).first()).toBeVisible()
})
