import { openDB, type DBSchema } from 'idb'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'
import { t } from './i18n'

export const toolKeys = ['pdf', 'compress', 'toImages', 'toPdf', 'images', 'ocr', 'redact', 'watermark', 'compare'] as const
export type Tool = typeof toolKeys[number]
export type Task = { tool: Tool; names: string[]; inputBytes: number; outputBytes: number }
export type Entry = Task & { id: number; created: number }
interface HistoryDB extends DBSchema {
  tasks: { key: number; value: Omit<Entry,'id'> & { id?: number } }
}
export const titles = {
  get home() { return t('工具首页', 'Home') },
  get pdf() { return t('PDF 合并与拆分', 'PDF Merge & Split') },
  get compress() { return t('PDF 压缩', 'PDF Compressor') },
  get toImages() { return t('PDF 转图片', 'PDF to Images') },
  get toPdf() { return t('图片转 PDF', 'Images to PDF') },
  get ocr() { return t('OCR 文字提取', 'Extract Text (OCR)') },
  get watermark() { return t('图片与 PDF 水印', 'Image & PDF Watermark') },
  get compare() { return t('图片与 PDF 对比', 'Image & PDF Compare') },
  get redact() { return t('智能打码脱敏', 'Smart Redaction') },
  get images() { return t('图片压缩与转换', 'Image Compressor') },
  get history() { return t('历史记录', 'History') },
}
const db = () => openDB<HistoryDB>('localdoc', 1, {
  upgrade(database) {
    database.createObjectStore('tasks', { autoIncrement: true, keyPath: 'id' })
  },
})
// Keep the in-session choice even when a browser blocks file: storage writes.
const sessionPreferences = new Map<string, string>()
export function getPreference(key: string, fallback: string) {
  if (sessionPreferences.has(key)) return sessionPreferences.get(key)!
  try { return localStorage.getItem('localdoc.'+key) ?? fallback } catch { return fallback }
}
export function setPreference(key: string, value: string) {
  try {
    localStorage.setItem('localdoc.'+key, value)
    sessionPreferences.delete(key)
  } catch {
    sessionPreferences.set(key, value)
    if (key !== 'revision') toast.warning(t('设置仅在本次会话中生效', 'This setting applies to the current session only.'))
  }
}
function changed() {
  window.dispatchEvent(new Event('localdoc:change'))
  setPreference('revision', String(Date.now()))
}
export async function recordTask(task: Task) {
  if (getPreference('history','on') === 'off' || !task.names.length) return
  try {
    const database = await db()
    await database.add('tasks', { tool: task.tool, names: [...task.names], inputBytes: task.inputBytes, outputBytes: task.outputBytes, created: Date.now() })
    database.close()
    changed()
  } catch { toast.warning(t('浏览器未能保存历史记录，导出不受影响', 'Your file was exported, but the browser could not save this history entry.')) }
}
export async function removeTask(id?: number) {
  try {
    const database = await db()
    if (id === undefined) await database.clear('tasks')
    else await database.delete('tasks', id)
    database.close()
    changed()
    toast.success(id === undefined ? t('已清空本地历史', 'Local history cleared') : t('记录已删除', 'Entry deleted'))
  } catch { toast.error(t('无法删除记录，请检查浏览器存储权限', 'Could not delete history. Check your browser’s storage permissions.')) }
}

export async function readTasks() {
  const database = await db()
  const rows = await database.getAll('tasks')
  database.close()
  return rows.reverse() as Entry[]
}

// Reports and extracted text are not compressed copies.
export function savedBytes(task: Task) {
  return task.tool === 'ocr' || task.tool === 'compare' ? 0 : Math.max(0, task.inputBytes - task.outputBytes)
}
export function summarize(entries: Entry[]) {
  return entries.reduce((sum, task) => ({
    count: sum.count + task.names.length,
    saved: sum.saved + savedBytes(task),
  }), {count: 0, saved: 0})
}
export function useHistory() {
  const [entries, setEntries] = useState<Entry[]>([])
  const [available, setAvailable] = useState(true)
  useEffect(() => {
    let seq = 0
    function refresh() {
      const id = ++seq
      readTasks().then(rows => {
        if (id !== seq) return
        setEntries(rows)
        setAvailable(true)
      }).catch(() => {if(id === seq) setAvailable(false)})
    }
    refresh()
    window.addEventListener('localdoc:change', refresh)
    window.addEventListener('storage', refresh)
    return () => {
      seq++
      window.removeEventListener('localdoc:change', refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])
  return {entries, available, ...summarize(entries)}
}
