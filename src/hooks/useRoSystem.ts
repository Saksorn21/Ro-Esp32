import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Settings, Simulation, Entry, Page, RoSettings } from '../types'
import { defaults, initial } from '../config'
import { readStored, saveStored, dayKey, lightIsOn } from '../utils'

export function useRoSystem() {
  const [authenticated, setAuthenticated] = useState(() => sessionStorage.getItem('ro-session') === 'yes')
  const [settings, setSettings] = useState<Settings>(() => ({...defaults, ...readStored<Partial<Settings>>('ro-settings-v1', {})}))
  const [entries, setEntries] = useState<Entry[]>(() => readStored('ro-entries-v1', []))
  const [sim, setSim] = useState<Simulation>(initial)
  const [page, setPage] = useState<Page>('overview')
  const [now, setNow] = useState(() => new Date())
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState<Settings>(settings)
  useEffect(() => {saveStored('ro-settings-v1', settings)}, [settings])
  useEffect(() => {saveStored('ro-entries-v1', entries)}, [entries])
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date())
      if (!authenticated) return
      setSim(previous => {
        let {liters, ro, roDelay, remaining, dispensing, credit, queued} = previous
        const before = liters
        if (dispensing && liters <= 20) dispensing = false
        if (dispensing) {
          const step = Math.min(1, remaining)
          liters = Math.max(0, liters - settings.flow / 60 * step)
          remaining = Math.max(0, remaining - step)
          if (remaining === 0) {dispensing = false; credit = 0; queued = 0}
        }
        if (settings.roMode === 'off' || liters >= 190) {
          ro = false
          roDelay = null
        } else if (settings.roMode === 'threshold') {
          roDelay = null
          if (liters <= settings.roStartPercent * 2) ro = true
        } else if (!ro) {
          if (roDelay !== null) roDelay = Math.max(0, roDelay - 1)
          else if (liters < before) roDelay = settings.roDelaySeconds
          if (roDelay === 0) {ro = true; roDelay = null}
        }
        if (ro) {
          liters = Math.min(190, liters + 0.12)
          if (liters >= 190) ro = false
        }
        return {liters, ro, roDelay, remaining, dispensing, credit, queued}
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [authenticated, settings.flow, settings.roMode, settings.roDelaySeconds, settings.roStartPercent])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])
  function login() { sessionStorage.setItem('ro-session', 'yes'); setAuthenticated(true) }
  function logout() { sessionStorage.removeItem('ro-session'); setAuthenticated(false); setSim(initial); setPage('overview') }
  function navigate(next: Page) {setPage(next); setDraft(settings)}
  function insertCoin(amount: 1 | 2 | 5) {
    if (sim.dispensing || sim.remaining > 0) return
    const seconds = settings.seconds[amount]
    setSim(s => ({...s, credit: s.credit + amount, queued: s.queued + seconds}))
    setEntries(e => [{id: Date.now(), time: Date.now(), amount, seconds}, ...e])
    setNotice(`รับเหรียญ ${amount} บาทแล้ว`)
  }
  function start() {
    if (sim.liters <= 20 || sim.dispensing) return
    setSim(s => ({...s, remaining: s.remaining || s.queued, dispensing: true}))
  }
  function pause() {setSim(s => ({...s, dispensing: false})); setNotice('หยุดจ่ายน้ำชั่วคราว')}
  function saveSettings(e: FormEvent) {e.preventDefault(); setSettings(draft); setNotice('บันทึกการตั้งค่าแล้ว')}
  function saveRoSettings(value: RoSettings) {
    setSettings(s => ({...s, roMode: value.roMode, roDelaySeconds: value.roDelaySeconds, roStartPercent: value.roStartPercent}))
    setSim(s => ({...s, ro: false, roDelay: null}))
    setNotice('บันทึกโหมดเติมน้ำแล้ว')
  }
  const today = entries.filter(e => dayKey(new Date(e.time)) === dayKey(now)).reduce((sum, e) => sum + e.amount, 0)
  const total = entries.reduce((sum, e) => sum + e.amount, 0)
  const light = lightIsOn(settings, now)
  const percent = Math.round(sim.liters / 200 * 100)
  return { authenticated, settings, entries, sim, setSim, page, now, notice, draft, setDraft, login, logout, navigate, insertCoin, start, pause, saveSettings, today, total, light, percent, saveRoSettings }
}

export type RoSystem = ReturnType<typeof useRoSystem>
