import type { Command, DeviceSettings, Entry, Machine, ReceiptStatus, Simulation, Snapshot } from '../types.ts'

export const LOW_WATER = 20
export const CAPACITY = 200
export const FULL_WATER = 190
export const MAX_SECONDS = 3600
export const defaultSettings: DeviceSettings = {
  seconds: {1: 10, 2: 20, 5: 50}, flow: 2, on: '18:00', off: '06:00',
  lightMode: 'auto', roMode: 'threshold', roDelaySeconds: 10, roStartPercent: 30,
}
export const initialSimulation: Simulation = {
  liters: 150, ro: false, roDelay: null, credit: 0, queued: 0, remaining: 0, dispensing: false, roundId: null,
}
export function createMachine(settings = defaultSettings, entries: Entry[] = []): Machine {
  return {settings, entries, sim: {...initialSimulation}}
}
function status(entries: Entry[], roundId: number | null, next: ReceiptStatus) {
  return entries.map(e => e.roundId === roundId ? {...e, status: next} : e)
}
function clearRound(sim: Simulation): Simulation {
  return {...sim, credit: 0, queued: 0, remaining: 0, dispensing: false, roundId: null}
}
function interrupt(machine: Machine): Machine {
  if (!machine.sim.dispensing) return machine
  return { ...machine, sim: {...machine.sim, dispensing: false}, entries: status(machine.entries, machine.sim.roundId, 'interrupted') }
}
function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
export function command(machine: Machine, input: Command, now = Date.now()): Machine {
  const {sim, settings, entries} = machine
  switch (input.action) {
    case 'coin': {
      check([1, 2, 5].includes(input.amount), 'รองรับเหรียญ 1, 2, 5 บาทเท่านั้น')
      check(sim.liters > LOW_WATER, 'ระดับน้ำต่ำ ไม่รับเหรียญ')
      check(!sim.dispensing && sim.remaining === 0, 'มีรอบจ่ายน้ำที่ยังไม่เสร็จ')
      const seconds = settings.seconds[input.amount]
      check(sim.queued + seconds <= MAX_SECONDS, 'เวลาจ่ายรวมเกินกำหนด')
      const id = Math.max(now, (entries[0]?.id ?? 0) + 1)
      const roundId = sim.roundId ?? id
      return {...machine, sim: {...sim, roundId, credit: sim.credit + input.amount, queued: sim.queued + seconds},
        entries: [{id, time: now, amount: input.amount, seconds, roundId, status: 'accepted'}, ...entries]}
    }
    case 'start':
      check(sim.liters > LOW_WATER, 'ระดับน้ำต่ำ')
      check(!sim.dispensing && (sim.remaining > 0 || sim.queued > 0), 'ไม่มีรอบพร้อมจ่าย')
      return {...machine, sim: {...sim, remaining: sim.remaining || sim.queued, dispensing: true}}
    case 'pause':
      return interrupt(machine)
    case 'cancel':
      check(!sim.dispensing, 'หยุดจ่ายน้ำก่อนยกเลิกรอบ')
      return {...machine, sim: clearRound(sim), entries: status(entries, sim.roundId, 'cancelled')}
    case 'level': {
      check(Number.isFinite(input.liters) && input.liters >= 0 && input.liters <= CAPACITY, 'ระดับน้ำไม่ถูกต้อง')
      const next = {...machine, sim: {...sim, liters: input.liters}}
      return input.liters <= LOW_WATER ? interrupt(next) : next
    }
    default:
      throw new Error('คำสั่งไม่รองรับ')
  }
}
// Simulation only. Physical firmware must use actual sensors and monotonic timing.
export function advance(machine: Machine, elapsed: number): Machine {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return machine
  const {settings} = machine
  let {sim, entries} = machine
  sim = {...sim}
  const before = sim.liters
  if (sim.dispensing) {
    const available = Math.max(0, (sim.liters - LOW_WATER) * 60 / settings.flow)
    const step = Math.min(elapsed, sim.remaining, available)
    sim.liters = Math.max(0, sim.liters - settings.flow / 60 * step)
    sim.remaining = Math.max(0, sim.remaining - step)
    if (sim.remaining < 0.000001) {
      entries = status(entries, sim.roundId, 'completed')
      sim = clearRound(sim)
    } else if (available <= step) {
      entries = status(entries, sim.roundId, 'interrupted')
      sim.dispensing = false
      sim.liters = Math.min(sim.liters, LOW_WATER)
    }
  }
  if (settings.roMode === 'off' || sim.liters >= FULL_WATER) {
    sim.ro = false
    sim.roDelay = null
  } else if (settings.roMode === 'threshold') {
    sim.roDelay = null
    if (sim.liters <= settings.roStartPercent * 2) sim.ro = true
  } else if (!sim.ro) {
    if (sim.roDelay !== null) sim.roDelay = Math.max(0, sim.roDelay - elapsed)
    else if (sim.liters < before) sim.roDelay = settings.roDelaySeconds
    if (sim.roDelay === 0) {sim.ro = true; sim.roDelay = null}
  }
  if (sim.ro) {
    sim.liters = Math.min(FULL_WATER, sim.liters + 0.12 * elapsed)
    if (sim.liters >= FULL_WATER) sim.ro = false
  }
  return {...machine, sim, entries}
}
export function validateSettings(value: unknown): DeviceSettings {
  check(typeof value === 'object' && value !== null, 'การตั้งค่าไม่ถูกต้อง')
  const v = value as DeviceSettings
  const time = /^([01]\d|2[0-3]):[0-5]\d$/
  check(typeof v.on === 'string' && typeof v.off === 'string' && time.test(v.on) && time.test(v.off), 'เวลาไม่ถูกต้อง')
  check(['auto','on','off'].includes(v.lightMode) && ['immediate','threshold','off'].includes(v.roMode), 'โหมดไม่ถูกต้อง')
  check(Number.isFinite(v.flow) && v.flow >= .1 && v.flow <= 100, 'อัตราการไหลไม่ถูกต้อง')
  check(Number.isInteger(v.roDelaySeconds) && v.roDelaySeconds >= 0 && v.roDelaySeconds <= 3600, 'เวลาหน่วงไม่ถูกต้อง')
  check(Number.isInteger(v.roStartPercent) && v.roStartPercent >= 1 && v.roStartPercent <= 94, 'ระดับเริ่มเติมไม่ถูกต้อง')
  check(!!v.seconds && [1,2,5].every(n => Number.isInteger(v.seconds[n as 1|2|5]) && v.seconds[n as 1|2|5] >= 1 && v.seconds[n as 1|2|5] <= MAX_SECONDS), 'เวลาจ่ายไม่ถูกต้อง')
  return {seconds: {1:v.seconds[1], 2:v.seconds[2], 5:v.seconds[5]}, flow:v.flow, on:v.on, off:v.off, lightMode:v.lightMode, roMode:v.roMode, roDelaySeconds:v.roDelaySeconds, roStartPercent:v.roStartPercent}
}
export function updateSettings(machine: Machine, value: unknown): Machine {
  const settings = validateSettings(value)
  const prev = machine.settings
  check(!machine.sim.roundId || (settings.flow === prev.flow && [1,2,5].every(n => settings.seconds[n as 1|2|5] === prev.seconds[n as 1|2|5])), 'เปลี่ยนราคาได้เมื่อไม่มีเครดิตค้าง')
  const reset = settings.roMode !== prev.roMode || settings.roDelaySeconds !== prev.roDelaySeconds || settings.roStartPercent !== prev.roStartPercent
  return {...machine, settings, sim: reset ? {...machine.sim, ro:false, roDelay:null} : machine.sim}
}
export function lightAt(settings: DeviceSettings, date: Date) {
  if (settings.lightMode !== 'auto') return settings.lightMode === 'on'
  const now = new Intl.DateTimeFormat('en-GB', { timeZone:'Asia/Bangkok', hour:'2-digit', minute:'2-digit', hourCycle:'h23' }).format(date)
  if (settings.on === settings.off) return false
  return settings.on < settings.off ? now >= settings.on && now < settings.off : now >= settings.on || now < settings.off
}
export function snapshot(machine: Machine, now = Date.now()): Snapshot {
  return {...machine, apiVersion:2, deviceMode:'bench', simulationAllowed:true, remoteDispenseAllowed:true, light:lightAt(machine.settings, new Date(now)), now}
}
