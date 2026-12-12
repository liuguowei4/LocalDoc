import { test, expect, type Locator, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { formatBytes } from '../src/lib/files'

const { PNG } = createRequire(import.meta.url)('pngjs')
const width = 96
const height = 64

function picture(index: number, transparent = false) {
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const left = x < width / 2
      data.set(left ? [190 + index, 50, 24, transparent ? 0 : 255] : [32, 190, 240, 255], (y * width + x) * 4)
    }
  }
  const buffer: Buffer = PNG.sync.write({ width, height, data }, { deflateLevel: 0, filterType: 0 })
  return { name: '素材-' + index + '.png', mimeType: 'image/png', buffer }
}

async function download(page: Page, button: Locator) {
  const request = page.waitForEvent('download')
  await button.click()
  const file = await request
  expect(await file.failure()).toBeNull()
  return { name: file.suggestedFilename(), data: await readFile(await file.path()) }
}

// Decode the exported data, independent of the preview element.
async function inspectPixels(page: Page, bytes: Uint8Array, mime: string) {
  return page.evaluate(async ({ data, mime }) => {
    const image = await createImageBitmap(new Blob([Uint8Array.from(data)], { type: mime }))
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(image, 0, 0)
    image.close()
    return {
      width: canvas.width, height: canvas.height,
      left: Array.from(ctx.getImageData(10, 20, 1, 1).data),
      right: Array.from(ctx.getImageData(80, 20, 1, 1).data),
    }
  }, { data: Array.from(bytes), mime })
}

test('22 张 PNG 批量压缩，拖动对比、解包和刷新后核验历史', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/#images')
  const inputs = Array.from({ length: 22 }, (_, index) => picture(index + 1))
  await page.locator('input[type=file]').setInputFiles(inputs)
  const list = page.getByRole('region', { name: '图片列表' })
  const zip = page.getByRole('button', { name: '打包下载 ZIP' })
  await expect(zip).toBeEnabled({ timeout: 60_000 })
  await expect(list.getByRole('listitem')).toHaveCount(22)
  await expect(list.getByText('已处理 22 / 22')).toBeVisible()
  await expect(list.getByRole('listitem').first()).toContainText(/-\d+(\.\d+)?%/)
  await page.getByRole('button', { name: '预览 素材-22.png' }).click()
  const slider = page.getByRole('slider', { name: '画质对比' })
  await slider.press('ArrowRight')
  await expect(slider).toHaveValue('51')
  const processed = page.getByRole('img', { name: '处理后', exact: true })
  await expect(processed).toHaveCSS('clip-path', /51%/)
  await expect(page.getByText('素材-22.webp', { exact: true })).toBeVisible()
  const output = await download(page, zip)
  expect(output.name).toMatch(/\.zip$/)
  const entries = unzipSync(output.data)
  expect(Object.keys(entries)).toHaveLength(22)
  for (const input of inputs) {
    const converted = entries[input.name.replace('.png', '.webp')]
    expect(converted.length).toBeLessThan(input.buffer.length)
    expect(Buffer.from(converted.subarray(8, 12)).toString()).toBe('WEBP')
  }
  const pixels = await inspectPixels(page, entries['素材-22.webp'], 'image/webp')
  expect([pixels.width, pixels.height]).toEqual([width, height])
  expect(pixels.left[0]).toBeGreaterThan(190)
  expect(pixels.left[2]).toBeLessThan(50)
  expect(pixels.right[2]).toBeGreaterThan(215)
  const originalBytes = inputs.reduce((sum, item) => sum + item.buffer.length, 0)
  const convertedBytes = Object.values(entries).reduce((sum, item) => sum + item.length, 0)
  await page.goto('/#history')
  const detail = page.getByText('素材-1.png 等 22 个文件', { exact: true })
  await expect(detail).toBeVisible()
  await page.reload()
  await detail.click()
  await expect(page.getByText('素材-22.png', { exact: true })).toBeVisible()
  await expect(page.getByText('节省 ' + formatBytes(originalBytes - convertedBytes), { exact: true })).toBeVisible()
})

test('无损 PNG 保留透明像素，JPG 转换填白，单个失败可移除并追加', async ({ page }) => {
  await page.goto('/#images')
  const file = picture(1, true)
  const picker = page.locator('input[type=file]')
  await picker.setInputFiles([file, { name: 'broken.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bad') }])
  await expect(page.getByText('1 张失败', { exact: true })).toBeVisible({ timeout: 15_000 })
  await page.getByRole('button', { name: '移除 broken.jpg' }).click()
  await page.getByRole('button', { name: 'PNG', exact: true }).click()
  const png = await download(page, page.getByRole('button', { name: '下载 素材-1.png' }))
  expect(png.data.length).toBeLessThan(file.buffer.length)
  expect(PNG.sync.read(png.data).data.equals(PNG.sync.read(file.buffer).data)).toBe(true)
  await page.getByRole('button', { name: 'JPG', exact: true }).click()
  const quality = page.getByRole('slider', { name: '画质', exact: true })
  await quality.press('ArrowLeft')
  await expect(quality).toHaveValue('79')
  const jpg = await download(page, page.getByRole('button', { name: '下载 素材-1.jpg' }))
  expect(jpg.data.readUInt16BE(0)).toBe(0xffd8)
  const pixels = await inspectPixels(page, jpg.data, 'image/jpeg')
  expect(Math.min(...pixels.left)).toBeGreaterThan(245)
  expect(pixels.right[0]).toBeLessThan(60)
  await picker.setInputFiles(picture(2))
  await expect(page.getByText('已处理 2 / 2')).toBeVisible()
})
