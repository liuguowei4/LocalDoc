import { shrinkPng } from './png'
import { ImageError } from './errors'
import { fitBitmap } from '@/lib/sizeTarget'

export type Format = 'webp' | 'jpeg' | 'png'
export type Settings = { format: Format; quality: number; targetBytes?: number }
export type Converted = {
  blob: Blob
  thumbnail: Blob
  width: number
  height: number
  originalKept: boolean
  resized?: boolean
}

async function sniffFormat(file: File): Promise<Format> {
  const data = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const header = String.fromCharCode(...data)
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'png'
  if (header.startsWith('\xff\xd8\xff')) return 'jpeg'
  if (header.startsWith('RIFF') && header.endsWith('WEBP')) return 'webp'
  throw new ImageError('format')
}

async function decodeImage(file: File) {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file)
    return { image: bitmap, dispose: () => bitmap.close() }
  }
  const image = new Image()
  image.src = URL.createObjectURL(file)
  const dispose = () => URL.revokeObjectURL(image.src)
  try {
    await image.decode()
    return { image, dispose }
  } catch (error) {
    dispose()
    throw error
  }
}

async function render(
  image: ImageBitmap | HTMLImageElement,
  width: number,
  height: number,
  format: Format,
  quality: number,
) {
  const surface = typeof document === 'undefined'
    ? new OffscreenCanvas(width, height)
    : Object.assign(document.createElement('canvas'), { width, height })
  const type = 'image/' + format
  try {
    const ctx = surface.getContext('2d')
    if (!ctx || !('drawImage' in ctx)) throw new ImageError('canvas')
    if (format === 'jpeg') {
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, width, height)
    }
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, width, height)
    const blob = 'convertToBlob' in surface
      ? await surface.convertToBlob({ type, quality: quality / 100 })
      : await new Promise<Blob>((resolve, reject) => {
          surface.toBlob(
            (output) => output ? resolve(output) : reject(new ImageError('encode')),
            type,
            quality / 100,
          )
        })
    // Canvas silently falls back to PNG when the target format isn't supported.
    if (blob.type !== type) throw new ImageError('unsupported')
    return blob
  } finally {
    surface.width = surface.height = 0
  }
}

export async function encodeImage(file: File, settings: Settings, signal?: AbortSignal): Promise<Converted> {
  const { format, quality, targetBytes } = settings
  const sourceFormat = await sniffFormat(file)
  const { image, dispose } = await decodeImage(file).catch(() => {
    throw new ImageError('decode')
  })
  const { width, height } = image
  try {
    if (!width || !height || width * height > 40_000_000) {
      throw new ImageError('dimensions')
    }

    const scale = Math.min(1, 88 / Math.max(width, height))
    const thumbnail = await render(
      image, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)),
      'png', 100,
    )
    signal?.throwIfAborted()
    if (targetBytes != null && format !== 'png') {
      if (format === sourceFormat && file.size <= targetBytes) {
        return { blob: file.slice(0, file.size, 'image/' + format), thumbnail, width, height, originalKept: true }
      }
      const result = await fitBitmap(image, width, height, format === 'jpeg' ? 'image/jpeg' : 'image/webp', targetBytes, 192, signal)
        .catch(error => {
          if (error instanceof Error && error.message === 'ENCODER_UNSUPPORTED') throw new ImageError('unsupported')
          throw error
        })
      if (result.blob.size > targetBytes) throw new ImageError('target')
      return {
        thumbnail, blob: result.blob, width: result.width, height: result.height, originalKept: false,
        resized: result.width < width || result.height < height,
      }
    }
    let blob = format === 'png' && sourceFormat === 'png'
      ? file
      : await render(image, width, height, format, quality)
    if (format === 'png') blob = await shrinkPng(blob)
    // Don't enlarge an image when its container already matches the target.
    const originalKept = format === sourceFormat && blob.size >= file.size
    if (originalKept) blob = file.slice(0, file.size, 'image/' + format)
    if (targetBytes != null && blob.size > targetBytes) throw new ImageError('pngTarget')
    return { blob, thumbnail, width, height, originalKept }
  } finally {
    dispose()
  }
}
