import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readTasks, recordTask, removeTask, setPreference, summarize } from '../src/lib/history'
import { formatBytes } from '../src/lib/files'

const store = new Map<string,string>()
vi.stubGlobal('window',new EventTarget())
vi.stubGlobal('localStorage',{
  getItem: (key:string)=>store.get(key) ?? null,
  setItem: (key:string,value:string)=>store.set(key,value),
})
vi.mock('sonner',()=>({toast:{success:vi.fn(),warning:vi.fn(),error:vi.fn()}}))
const example = { tool: 'images' as const, names:['一.jpg','二.png'], inputBytes:2000, outputBytes:800 }
describe('IndexedDB metadata only',()=>{
  beforeEach(async()=>{store.clear();await removeTask()})
  it('only saves metadata and orders by key',async()=>{
    const supplied = {...example,blob:new Blob(['private'])}
    await recordTask(supplied)
    await recordTask({...example,names:['三.webp'],outputBytes:3000})
    const entries=await readTasks()
    expect(entries[0].names).toEqual(['三.webp'])
    expect(entries[1]).not.toHaveProperty('blob')
    expect(summarize(entries)).toEqual({count:3,saved:1200})
    await removeTask(entries[1].id)
    expect(summarize(await readTasks())).toEqual({count:1,saved:0})
  })
  it('supports opting out and deleting all records',async()=>{
    await recordTask(example)
    setPreference('history','off')
    await recordTask(example)
    expect(await readTasks()).toHaveLength(1)
    await removeTask()
    expect(await readTasks()).toEqual([])
  })
  it('honors a session opt-out if saving the preference fails',async()=>{
    const write = vi.spyOn(localStorage,'setItem').mockImplementationOnce(()=>{throw new Error('blocked')})
    try {
      setPreference('history','off')
      await recordTask(example)
      expect(await readTasks()).toHaveLength(0)
    } finally {
      write.mockRestore()
      setPreference('history','on')
    }
  })
  it('counts OCR exports without claiming that extracting text is compression',()=>{
    expect(summarize([{ ...example, tool: 'ocr', names:['scan.pdf'], created:1, id:1 }])).toEqual({count:1,saved:0})
  })
  it('counts both compared files but excludes report size from compression savings',()=>{
    expect(summarize([{...example,tool:'compare',created:1,id:1}])).toEqual({count:2,saved:0})
  })
  it('formats actual saved bytes',()=>{
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(48.5*1024*1024)).toBe('48.5 MB')
  })
})
