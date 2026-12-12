import { openDB, type DBSchema } from 'idb'
import { toast } from 'sonner'
import { useEffect, useState } from 'react'

export type Tool = 'pdf' | 'redact' | 'images'
export type Task = { tool: Tool; names: string[]; inputBytes: number; outputBytes: number }
export type Entry = Task & { id: number; created: number }
interface HistoryDB extends DBSchema {
  tasks: { key: number; value: Omit<Entry,'id'> & { id?: number } }
}
export const titles = {pdf: 'PDF 合并与拆分', redact: '智能打码脱敏', images: '图片压缩与转换', history: '历史记录'}
const db = () => openDB<HistoryDB>('localdoc', 1, {
  upgrade(database) {
    database.createObjectStore('tasks', { autoIncrement: true, keyPath: 'id' })
  },
})
export function getPreference(key: string, fallback: string) {
  try { return localStorage.getItem('localdoc.'+key) ?? fallback } catch { return fallback }
}
export function setPreference(key: string, value: string) {
  try { localStorage.setItem('localdoc.'+key, value) }
  catch { toast.error('浏览器不允许保存偏好设置') }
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
  } catch { toast.warning('浏览器未能保存历史记录，导出不受影响') }
}
export async function removeTask(id?: number) {
  try {
    const database = await db()
    if (id === undefined) await database.clear('tasks')
    else await database.delete('tasks', id)
    database.close()
    changed()
    toast.success(id === undefined ? '已清空本地历史' : '记录已删除')
  } catch { toast.error('无法删除记录，请检查浏览器存储权限') }
}

export async function readTasks() {
  const database = await db()
  const rows = await database.getAll('tasks')
  database.close()
  return rows.reverse() as Entry[]
}

export function summarize(entries: Entry[]) {
  return entries.reduce((sum, task) => ({
    count: sum.count + task.names.length,
    saved: sum.saved + Math.max(0, task.inputBytes - task.outputBytes),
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
