export type SizeInput = { amount: string; unit: 'KB' | 'MB' }

/** Keep limits consistent with formatBytes. Never round the budget upwards. */
export function targetBytes({ amount, unit }: SizeInput) {
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(amount)) return 0
  const bytes = Math.floor(Number(amount) * (unit === 'KB' ? 1024 : 1024 ** 2))
  return bytes >= 1024 && bytes <= 1024 ** 3 ? bytes : 0
}

/** Keep the original resolution while possible. All trials use the source
 * pixels; recompressing the previous attempt would accumulate artifacts.
 * Returns the smallest measured candidate if the requested limit is too low.
 * A PDF can still fit if other pages come in below their share of the budget. */
export async function fitRaster(
  sourceWidth: number, sourceHeight: number,
  maxBytes: number, minLongEdge: number,
  encode: (width: number, height: number, quality: number) => Promise<Blob>,
  signal?: AbortSignal,
) {
  const longEdge = Math.max(sourceWidth, sourceHeight)
  const floor = Math.min(longEdge, minLongEdge)
  let edge = longEdge
  async function trial(quality: number) {
    signal?.throwIfAborted()
    const width = Math.max(1, Math.round(sourceWidth * edge / longEdge))
    const height = Math.max(1, Math.round(sourceHeight * edge / longEdge))
    const blob = await encode(width, height, quality)
    signal?.throwIfAborted()
    return { blob, width, height, quality }
  }

  // Avoid a very large first allocation for tiny targets on high-resolution scans.
  const baseline = 52
  let low = await trial(baseline)
  let smallest = low
  for (let i = 0; low.blob.size > maxBytes && edge > floor; i++) {
    const ratio = Math.min(0.9, Math.sqrt(maxBytes / low.blob.size) * 0.94)
    edge = i >= 5 ? floor : Math.max(floor, Math.floor(edge * ratio))
    low = await trial(baseline)
    if (low.blob.size < smallest.blob.size) smallest = low
  }
  if (low.blob.size > maxBytes) return smallest

  // File size is not strictly monotone in quality, especially for WebP.
  // Retain only a measured result under the cap, never a predicted size.
  let high = 96
  const best = await trial(high)
  if (best.blob.size <= maxBytes) return best
  while (low.quality + 1 < high) {
    const mid = await trial(Math.floor((low.quality + high) / 2))
    if (mid.blob.size <= maxBytes) low = mid
    else high = mid.quality
  }
  return low
}

/** Redraw at most once per resolution. This keeps repeated JPEG/WebP quality
 * trials from doing another full-size resize on every pass. */
export async function fitBitmap(
  source: CanvasImageSource, width: number, height: number,
  type: 'image/webp' | 'image/jpeg', budget: number, minEdge: number, signal?: AbortSignal,
) {
  const canvas = typeof document === 'undefined'
    ? new OffscreenCanvas(0, 0)
    : Object.assign(document.createElement('canvas'), { width: 0, height: 0 })
  try {
    return await fitRaster(width, height, budget, minEdge, async (w, h, quality) => {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx || !('drawImage' in ctx)) throw new Error('CANVAS_UNAVAILABLE')
        if (type === 'image/jpeg') {
          ctx.fillStyle = '#fff'
          ctx.fillRect(0, 0, w, h)
        }
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(source, 0, 0, w, h)
      }
      const blob = 'convertToBlob' in canvas
        ? await canvas.convertToBlob({ type, quality: quality / 100 })
        : await new Promise<Blob>((resolve, reject) => canvas.toBlob(
            output => output ? resolve(output) : reject(new Error('ENCODE_FAILED')), type, quality / 100,
          ))
      if (blob.type !== type) throw new Error('ENCODER_UNSUPPORTED')
      return blob
    }, signal)
  } finally {
    canvas.width = canvas.height = 0
  }
}
