import { encodeImage, type Settings } from '../features/images/encode'
import { ImageError } from '../features/images/errors'

self.onmessage = async ({ data }: MessageEvent<{ file: File; settings: Settings }>) => {
  try {
    const result = await encodeImage(data.file, data.settings)
    self.postMessage({ result })
  } catch (error) {
    self.postMessage({ error: error instanceof ImageError ? error.code : 'conversion' })
  }
}
