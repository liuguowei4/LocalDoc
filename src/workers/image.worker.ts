import { encodeImage, type Settings } from '../features/images/encode'

self.onmessage = async ({ data }: MessageEvent<{ file: File; settings: Settings }>) => {
  try {
    const result = await encodeImage(data.file, data.settings)
    self.postMessage({ result })
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : '图片转换失败' })
  }
}
