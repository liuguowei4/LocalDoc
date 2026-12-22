import { makeCanvas } from '@/features/redact/source'

// Limit the overlay and the two RGBA readbacks to about 36 MB in total.
const maxPixels = 3_000_000
const maxEdge = 2400
const tolerance = 20

export function compareVisual(a: HTMLCanvasElement, b: HTMLCanvasElement) {
  const w = Math.max(a.width, b.width)
  const h = Math.max(a.height, b.height)
  const scale = Math.min(1, maxEdge / Math.max(w, h), Math.sqrt(maxPixels / (w * h)))
  const width = Math.max(1, Math.floor(w * scale))
  const height = Math.max(1, Math.floor(h * scale))
  const overlay = makeCanvas(width, height)
  const ctx = overlay.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  function sample(canvas: HTMLCanvasElement) {
    // Normalize both pages to the same coordinates, composited on white paper.
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(canvas, 0, 0, width, height)
    return ctx.getImageData(0, 0, width, height)
  }
  const result = sample(a)
  const pixels = result.data
  const other = sample(b).data
  const radius = Math.max(1, Math.round(Math.max(width, height) / 600))
  const horizontal = new Uint8Array(width * height)
  let changed = 0
  for (let y = 0; y < height; y++) {
    const row = y * width
    for (let x = 0; x < width; x++) {
      const i = (row + x) * 4
      // Compare each channel so a change of ink color is visible even at equal luminance.
      const different = Math.abs(pixels[i] - other[i]) > tolerance
        || Math.abs(pixels[i + 1] - other[i + 1]) > tolerance
        || Math.abs(pixels[i + 2] - other[i + 2]) > tolerance
      pixels[i] = 232
      pixels[i + 1] = 18
      pixels[i + 2] = 142
      pixels[i + 3] = different ? 158 : 0
      if (different) {
        changed++
        horizontal.fill(1, row + Math.max(0, x - radius), row + Math.min(width, x + radius + 1))
      }
    }
  }
  // Add a lighter halo around fine strokes without inflating the measured percentage.
  if (changed && changed < width * height) {
    for (let y = 0; y < height; y++) {
      const top = Math.max(0, y - radius)
      const bottom = Math.min(height - 1, y + radius)
      for (let x = 0; x < width; x++) {
        if (!horizontal[y * width + x]) continue
        for (let row = top; row <= bottom; row++) pixels[(row * width + x) * 4 + 3] ||= 78
      }
    }
  }
  ctx.putImageData(result, 0, 0)
  // Allow small rounding differences between the rasterized sizes of the same page.
  const minAspect = Math.min(a.width * b.height, b.width * a.height)
  const maxAspect = Math.max(a.width * b.height, b.width * a.height)
  return { overlay, ratio: changed / (width * height), resized: minAspect < maxAspect * 0.995 }
}
