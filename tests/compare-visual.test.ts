import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { compareVisual } from '@/features/compare/visual'

// Stub only the raster I/O. The diff, threshold and halo run on real RGBA buffers.
function page(width: number, height: number, pixels = new Uint8ClampedArray(width * height * 4).fill(255)) {
  return { width, height, pixels } as unknown as HTMLCanvasElement
}

let overlay: Uint8ClampedArray
beforeEach(() => {
  let pixels: Uint8ClampedArray
  const context = {
    fillRect() {},
    drawImage(input: { pixels: Uint8ClampedArray }, x: number, y: number, width: number, height: number) {
      // Different source dimensions are used only for sheets of uniform white.
      pixels = input.pixels.length === width * height * 4
        ? input.pixels.slice() : new Uint8ClampedArray(width * height * 4).fill(255)
    },
    getImageData: () => ({ data: pixels }),
    putImageData: (image: ImageData) => { overlay = image.data },
  }
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) })
})
afterEach(() => vi.unstubAllGlobals())

it('ignores small color noise, producing a fully transparent overlay', () => {
  const noisy = new Uint8ClampedArray([249, 253, 242, 255, 255, 244, 244, 255])
  expect(compareVisual(page(2, 1), page(2, 1, noisy)).ratio).toBe(0)
  expect([overlay[3], overlay[7]]).toEqual([0, 0])
})

it('detects a one-channel edit and clips the halo to the page without counting it', () => {
  const ink = new Uint8ClampedArray(4 * 4 * 4).fill(255)
  ink[3 * 4 + 1] = 35
  const result = compareVisual(page(4, 4), page(4, 4, ink))
  const alpha = (x: number, y: number) => overlay[(y * 4 + x) * 4 + 3]
  expect(result.ratio).toBe(1 / 16)
  expect(alpha(3, 0)).toBeGreaterThan(alpha(2, 1))
  expect(alpha(2, 1)).toBeGreaterThan(0)
  expect(alpha(0, 1)).toBe(0)
  expect(alpha(3, 2)).toBe(0)
})

it('measures completely different pages in either order without altering input data', () => {
  const black = new Uint8ClampedArray([0, 0, 0, 255])
  const a = page(1, 1, black)
  const b = page(1, 1)
  expect(compareVisual(a, b).ratio).toBe(1)
  expect(compareVisual(b, a).ratio).toBe(1)
  expect([...black]).toEqual([0, 0, 0, 255])
})

it('distinguishes a change of page shape from a change of resolution and caps large scans', () => {
  const a = page(50, 75)
  expect(compareVisual(a, page(100, 150)).resized).toBe(false)
  const scan = page(5000, 3000, new Uint8ClampedArray())
  const result = compareVisual(a, scan)
  expect(result.resized).toBe(true)
  expect(result.ratio).toBe(0)
  expect(result.overlay.width).toBeLessThanOrEqual(2400)
  expect(result.overlay.width * result.overlay.height).toBeLessThanOrEqual(3_000_000)
})
