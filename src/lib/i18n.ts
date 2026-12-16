import { useSyncExternalStore } from 'react'

export type Locale = 'zh' | 'en'
const key = 'localdoc.locale'
const subscribers = new Set<() => void>()

function initialLocale(): Locale {
  // Non-browser callers (tests and workers) have no preference store.
  if (typeof document === 'undefined') return 'zh'
  try {
    const saved = localStorage.getItem(key)
    if (saved === 'zh' || saved === 'en') return saved
  } catch { /* Storage may be blocked on file URLs. */ }
  return /^zh(?:-|$)/i.test(navigator.language) ? 'zh' : 'en'
}

let current = initialLocale()
export const getLocale = () => current
export const t = (zh: string, en: string) => current === 'zh' ? zh : en

function syncLanguage() {
  if (typeof document === 'undefined') return
  document.documentElement.lang = t('zh-CN', 'en')
  const description = document.querySelector<HTMLMetaElement>('meta[name="description"]')
  if (description) description.content = t(
    'LocalDoc 开源离线工具箱。合并与拆分 PDF、图片与 PDF 互转、按指定大小压缩、OCR 文字提取、智能打码和证件水印，文件不上传。',
    'LocalDoc is a free, open-source offline toolkit. Merge and split PDFs, convert between images and PDFs, compress to a target size, extract text with OCR, redact and watermark. No uploads.',
  )
}
syncLanguage()

export function setLocale(next: Locale) {
  if (typeof document !== 'undefined') {
    try { localStorage.setItem(key, next) } catch { /* Keep the in-memory preference. */ }
  }
  if (next === current) return
  current = next
  syncLanguage()
  subscribers.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  subscribers.add(listener)
  return () => subscribers.delete(listener)
}

export function useI18n() {
  const locale = useSyncExternalStore(subscribe, getLocale)
  return { locale, setLocale, t }
}
