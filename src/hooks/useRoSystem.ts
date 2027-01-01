import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Command, Settings, Entry, Page, RoSettings, Machine, Snapshot } from '../types'
import { defaults } from '../config'
import { readStored, saveStored, dayKey } from '../utils'
import { advance, command, createMachine, lightAt, updateSettings, validateSettings } from '../core/machine'
import { api, ApiError } from '../api/client'

export type ConnectionMode = 'local' | 'api'
const localKey = 'ro-machine-v2'
function loadLocal(): Machine {
  const legacy = readStored<Partial<Settings>>('ro-settings-v1', {})
  let settings
  try {settings = validateSettings({...defaults, ...legacy})} catch {settings = validateSettings(defaults)}
  const saved = readStored<Machine | null>(localKey, null)
  if (saved) {
    try {
      const machine = {...saved, settings:validateSettings(saved.settings)}
      return machine.sim.dispensing ? command(machine, {action:'pause'}) : machine
    } catch { /* Fall back to legacy data. */ }
  }
  return createMachine(settings, readStored<Entry[]>('ro-entries-v1', []).map(e => ({...e, status:'legacy'})))
}
function errorText(error: unknown) { return error instanceof Error ? error.message : 'เกิดข้อผิดพลาด' }
export function useRoSystem() {
  const [mode, setMode] = useState<ConnectionMode>(() => import.meta.env.VITE_DEFAULT_MODE === 'api' ? 'api' : 'local')
  const [authenticated, setAuthenticated] = useState(false)
  const [localPassword, setLocalPassword] = useState(() => readStored<string>('ro-password-v2', readStored<Partial<Settings>>('ro-settings-v1', {}).password || defaults.password))
  const [localMachine, setLocalMachine] = useState(loadLocal)
  const localRef = useRef(localMachine)
  const [remote, setRemote] = useState<Snapshot | null>(null)
  const tokenRef = useRef('')
  const lock = useRef(false)
  const polling = useRef(false)
  const revision = useRef(0)
  const [busy, setBusy] = useState(false)
  const [connected, setConnected] = useState(false)
  const [page, setPage] = useState<Page>('overview')
  const [now, setNow] = useState(() => new Date())
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState<Settings>(() => ({...localMachine.settings,password:localPassword}))
  const machine = mode === 'api' && remote ? remote : localMachine
  const settings: Settings = {...machine.settings, password:mode === 'local' ? localPassword : ''}
  const {sim, entries} = machine

  function commitLocal(next: Machine) { localRef.current = next; setLocalMachine(next) }
  useEffect(() => {saveStored(localKey, localMachine)}, [localMachine])
  useEffect(() => {saveStored('ro-password-v2', localPassword)}, [localPassword])
  useEffect(() => {
    if (mode !== 'local' || !authenticated) return
    const timer = window.setInterval(() => {
      setNow(new Date())
      const next = advance(localRef.current, 1)
      localRef.current = next
      setLocalMachine(next)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [mode, authenticated])
  useEffect(() => {
    if (mode !== 'api' || !authenticated) return
    let disposed = false
    const timer = window.setInterval(async () => {
      if (lock.current || polling.current) return
      const token = tokenRef.current
      const version = revision.current
      polling.current = true
      try {
        const value = await api.snapshot(token)
        if (!disposed && tokenRef.current === token && version === revision.current) {setRemote(value); setConnected(true)}
      } catch (error) {
        if (!disposed && tokenRef.current === token && version === revision.current) {
          setConnected(false)
          if (error instanceof ApiError && error.status === 401) {
            tokenRef.current = ''
            setAuthenticated(false)
            setNotice('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่')
          }
        }
      } finally {polling.current = false}
    }, 1000)
    return () => {disposed = true; window.clearInterval(timer)}
  }, [mode, authenticated])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3500)
    return () => window.clearTimeout(timer)
  }, [notice])
  async function login(password: string) {
    if (mode === 'local') {
      if (password !== localPassword) throw new Error('รหัสผ่านไม่ถูกต้อง')
      setDraft({...localRef.current.settings,password:localPassword})
      setAuthenticated(true)
    } else {
      const token = await api.login(password)
      try {
        const value = await api.snapshot(token)
        tokenRef.current = token
        setRemote(value); setConnected(true)
        setDraft({...value.settings,password:''})
        setAuthenticated(true)
      } catch (error) {
        await api.logout(token).catch(() => {})
        throw error
      }
    }
  }
  function logout() {
    const token = tokenRef.current
    tokenRef.current = ''
    if (token) void api.logout(token).catch(() => {})
    if (mode === 'local') commitLocal(command(localRef.current,{action:'pause'}))
    setAuthenticated(false); setRemote(null); setConnected(false); setPage('overview')
  }
  function navigate(next: Page) {setPage(next);setDraft(settings)}
  async function remoteAction(call: (token:string) => Promise<Snapshot>, success: string) {
    if (!connected || lock.current || !tokenRef.current) {setNotice('รอการเชื่อมต่อ ESP32'); return}
    lock.current = true; revision.current++; setBusy(true)
    const token = tokenRef.current
    try {
      const value = await call(token)
      if (tokenRef.current !== token) return
      setRemote(value); setConnected(true); setNotice(success)
    } catch(error) {
      if (tokenRef.current !== token) return
      setNotice(errorText(error))
      if (!(error instanceof ApiError) || error.status >= 500 || error.status === 401) setConnected(false)
      if (error instanceof ApiError && error.status === 401) {tokenRef.current='';setAuthenticated(false)}
    } finally {lock.current=false;setBusy(false)}
  }
  function perform(input: Command, success: string) {
    if (mode === 'api') { void remoteAction(token => api.command(token,input),success); return }
    try {commitLocal(command(localRef.current,input));setNotice(success)} catch(error) {setNotice(errorText(error))}
  }
  function insertCoin(amount:1|2|5) {perform({action:'coin',amount},'รับเหรียญ '+amount+' บาทแล้ว')}
  function start() {perform({action:'start'},'เริ่มจ่ายน้ำ')}
  function pause() {perform({action:'pause'},'หยุดจ่ายน้ำชั่วคราว')}
  function cancel() {perform({action:'cancel'},'ยกเลิกรอบแล้ว (ไม่ใช่การคืนเงิน)')}
  function setLevel(liters:number) {perform({action:'level',liters},'ปรับระดับน้ำจำลอง')}
  function saveSettings(e: FormEvent) {
    e.preventDefault()
    if (mode === 'api') {void remoteAction(token => api.settings(token,draft),'บันทึกการตั้งค่าแล้ว');return}
    try {
      const next = updateSettings(localRef.current,draft)
      if (draft.password.length < 6) throw new Error('รหัสผ่านอย่างน้อย 6 ตัวอักษร')
      commitLocal(next);setLocalPassword(draft.password);setNotice('บันทึกการตั้งค่าแล้ว')
    } catch(error) {setNotice(errorText(error))}
  }
  function saveRoSettings(value: RoSettings) {
    const next = {...settings, ...value}
    if (mode === 'api') {void remoteAction(token => api.settings(token,next),'บันทึกโหมดเติมน้ำแล้ว');return}
    try {commitLocal(updateSettings(localRef.current,next));setDraft(next);setNotice('บันทึกโหมดเติมน้ำแล้ว')} catch(error) {setNotice(errorText(error))}
  }
  const currentTime = mode === 'api' && remote ? new Date(remote.now) : now
  const today = entries.filter(e => dayKey(new Date(e.time)) === dayKey(currentTime)).reduce((sum,e) => sum+e.amount,0)
  const total = entries.reduce((sum,e) => sum+e.amount,0)
  const simulationAllowed = mode === 'local' || !!remote?.simulationAllowed
  const remoteDispenseAllowed = mode === 'local' || !!remote?.remoteDispenseAllowed
  return {
    mode,setMode,authenticated,settings,entries,sim,page,now:currentTime,notice,draft,setDraft,login,logout,navigate,
    insertCoin,start,pause,cancel,setLevel,saveSettings,today,total,light:mode === 'api' ? !!remote?.light : lightAt(settings,now),
    percent:Math.round(sim.liters/2),saveRoSettings,simulationAllowed,remoteDispenseAllowed,connected,busy,
    deviceMode: mode === 'local' ? 'local' : remote?.deviceMode,
  }
}
export type RoSystem = ReturnType<typeof useRoSystem>
