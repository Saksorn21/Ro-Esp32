import type { Settings } from './types'

export function readStored<T>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : fallback } catch { return fallback }
}
export function saveStored(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* Storage may be unavailable. */ }
}
export function money(value: number) { return value.toLocaleString('th-TH', {minimumFractionDigits: 2, maximumFractionDigits: 2}) }
export function duration(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds))
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
}
export function thaiTime(date: Date) {
  return new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(date)
}
export function dayKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Bangkok', year:'numeric', month:'2-digit', day:'2-digit'}).format(date)
}
export function lightIsOn(settings: Settings, date: Date) {
  if (settings.lightMode !== 'auto') return settings.lightMode === 'on'
  const now = thaiTime(date)
  if (settings.on === settings.off) return false
  return settings.on < settings.off ? now >= settings.on && now < settings.off : now >= settings.on || now < settings.off
}
