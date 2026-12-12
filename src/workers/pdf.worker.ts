import { PdfRuntime } from '../features/pdf/runtime'
import type { Reply, Request } from '../features/pdf/client'

const engine = new PdfRuntime()
const scope = self as unknown as DedicatedWorkerGlobalScope
const send = (reply: Reply) => scope.postMessage(reply)

scope.onmessage = async ({ data }: MessageEvent<Request>) => {
  if (!scope.fonts || typeof Worker === 'undefined') return send({ kind: 'fallback' })
  try {
    const value = await engine.run(data, (completed, total) => send({ kind: 'progress', completed, total }))
    send({ kind: 'result', value })
  } catch (error) {
    if (error instanceof TypeError || error instanceof ReferenceError || error instanceof DOMException) {
      return send({ kind: 'fallback' })
    }
    // The UI translates failures when displayed, including after a locale change.
    send({ kind: 'error', message: error instanceof Error ? error.message : 'PDF_PROCESSING_FAILED' })
  }
}
