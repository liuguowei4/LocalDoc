import { t } from '@/lib/i18n'

// Persist codes in batch state so switching languages also translates old errors.
const messages = {
  format: ['请使用 PNG、JPG 或 WebP 格式的图片', 'Choose a PNG, JPG or WebP image.'],
  canvas: ['无法创建画布，请减少图片尺寸', 'Could not create a canvas. Try a smaller image.'],
  encode: ['编码失败，请减小图片尺寸', 'Encoding failed. Try a smaller image.'],
  unsupported: ['浏览器暂不支持此格式，请切换输出格式', 'Your browser cannot export this format. Choose a different format.'],
  decode: ['图片无法解码，请检查文件是否完整', 'Could not open this image. Check that the file is intact.'],
  dimensions: ['单张图片需在 4000 万像素以内', 'Each image must be 40 megapixels or smaller.'],
  worker: ['图片处理线程中断，请重试', 'Image processing stopped. Try again.'],
  conversion: ['图片转换失败', 'Image conversion failed.'],
  processing: ['无法处理图片', 'Could not process this image.'],
  target: ['图片仍超出上限，请增大目标大小。', 'The image is still too large. Raise the size limit.'],
  pngTarget: ['无损 PNG 仍超出上限，请提高上限或改用 WebP、JPG。', 'Lossless PNG exceeds the limit. Raise it or try WebP or JPG.'],
  archiveLimit: ['超出标准 ZIP 容量，请分批下载', 'This batch exceeds the ZIP file limit. Download in smaller batches.'],
  archive: ['打包失败，请重试', 'Could not create the ZIP file. Try again.'],
} as const

export type ImageErrorCode = keyof typeof messages

export function imageErrorMessage(code: ImageErrorCode) {
  const [zh, en] = messages[code]
  return t(zh, en)
}

export class ImageError extends Error {
  code: ImageErrorCode

  constructor(code: ImageErrorCode) {
    super(imageErrorMessage(code))
    this.code = code
  }
}
