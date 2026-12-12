import { createRequire } from 'node:module'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { unzipSync } from 'fflate'
import { archiveImages } from '../src/features/images/archive'
import { buildJobs, ImageBatch, type ImageState } from '../src/features/images/batch'
import { shrinkPng } from '../src/features/images/png'
import { encodeImage } from '../src/features/images/encode'

const { PNG } = createRequire(import.meta.url)('pngjs')

afterEach(() => vi.unstubAllGlobals())

describe('batch images', () => {
  it('recompresses PNG scanlines without changing hidden colors, alpha or dimensions', async () => {
    const width = 256
    const height = 128
    const pixels = Buffer.alloc(width * height * 4)
    for (let i = 0; i < pixels.length; i += 4) {
      pixels[i] = 255
      pixels[i + 1] = 29
      pixels[i + 2] = 93
      pixels[i + 3] = i % 256
    }
    const original = PNG.sync.write({ width, height, data: pixels }, { deflateLevel: 0 })
    const input = new Blob([original], { type: 'image/png' })
    const output = await shrinkPng(input)
    expect(output.size).toBeLessThan(input.size)
    expect(output.type).toBe('image/png')
    const decoded = PNG.sync.read(Buffer.from(await output.arrayBuffer()), { checkCRC: true })
    expect(decoded.width).toBe(width)
    expect(decoded.height).toBe(height)
    expect(decoded.data.equals(pixels)).toBe(true)
    expect((await shrinkPng(output)).size).toBeLessThanOrEqual(output.size)
  })

  it('rejects disguised non-image files before decoding', async () => {
    const file = new File(['<svg></svg>'], 'x.jpg', { type: 'image/jpeg' })
    await expect(encodeImage(file, { format: 'webp', quality: 75 })).rejects.toThrow('格式')
  })

  it('limits worker concurrency, retains finished results on append and cancels old settings', async () => {
    class TestWorker {
      stopped = false
      onmessage?: (event: unknown) => void
      postMessage() { workers.push(this) }
      terminate() { this.stopped = true }
      finish() { this.onmessage?.({ data: { result: { blob: new Blob(['ok']) } } }) }
    }
    const workers: TestWorker[] = []
    vi.stubGlobal('Worker', TestWorker)
    vi.stubGlobal('OffscreenCanvas', { prototype: { convertToBlob: vi.fn() } })
    vi.stubGlobal('navigator', { hardwareConcurrency: 8 })
    vi.stubGlobal('createImageBitmap', vi.fn())
    const files = Array.from({ length: 24 }, (_, index) => new File(['image'], index + '.jpg'))
    const jobs = buildJobs(files, new Set(), { format: 'png', quality: 100 })
    let states = new Map<string, ImageState>()
    const batch = new ImageBatch(next => { states = next })
    batch.sync(jobs.slice(0, 2))
    expect(workers).toHaveLength(2)
    workers[0].finish()
    await vi.waitFor(() => expect(states.get(jobs[0].key)?.status).toBe('ready'))
    batch.sync(jobs)
    expect(workers).toHaveLength(3)
    expect(states.get(jobs[0].key)?.status).toBe('ready')
    const next = buildJobs(files, new Set(), { format: 'webp', quality: 80 })
    batch.sync(next)
    workers[1].finish()
    await vi.waitFor(() => expect(workers[1].stopped && workers[2].stopped).toBe(true))
    expect(Array.from(states.keys())).toEqual(next.slice(0, 2).map(job => job.key))
    batch.dispose()
    await vi.waitFor(() => expect(workers.every(worker => worker.stopped)).toBe(true))
  })

  it('retains every unique file in ZIP, including case collisions and Chinese names', async () => {
    const names = ['A.png', 'a.jpg', 'A (2).png', '../账单.jpg', 'NUL.webp', '移除.png']
    const files = names.map((name, id) => new File([String(id)], name))
    const jobs = buildJobs(files, new Set([5]), { format: 'jpeg', quality: 80 })
    expect(jobs.map(job => job.outputName)).toEqual([
      'A.jpg', 'a (2).jpg', 'A (2) (2).jpg', '_账单.jpg', '_NUL.jpg',
    ])
    const entries = jobs.map(job => ({ outputName: job.outputName, blob: job.file }))
    const archive = await archiveImages(entries, new AbortController().signal)
    const contents = unzipSync(new Uint8Array(await archive.arrayBuffer()))
    expect(Object.keys(contents)).toHaveLength(entries.length)
    jobs.forEach(job => {
      expect(new TextDecoder().decode(contents[job.outputName])).toBe(String(job.id))
    })
    const controller = new AbortController()
    controller.abort()
    await expect(archiveImages(entries, controller.signal)).rejects.toThrow()
  })
})
