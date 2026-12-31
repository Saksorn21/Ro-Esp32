import type { Settings, Simulation, Page } from './types'
import type { IconName } from './components/Icons'

export const defaults: Settings = { seconds: {1: 10, 2: 20, 5: 50}, flow: 2, on: '18:00', off: '06:00', lightMode: 'auto', password: '123456', roMode: 'threshold', roDelaySeconds: 10, roStartPercent: 30 }
export const initial: Simulation = { liters: 150, ro: false, roDelay: null, credit: 0, queued: 0, remaining: 0, dispensing: false }
export const denominations = [1, 2, 5] as const
export const navigation: {id: Page; label: string; icon: IconName}[] = [
  {id: 'overview', label: 'ภาพรวมระบบ', icon: 'grid'},
  {id: 'prices', label: 'ราคาและเวลาจ่าย', icon: 'sliders'},
  {id: 'lighting', label: 'ตั้งเวลาไฟตู้', icon: 'bulb'},
  {id: 'history', label: 'ประวัติการรับเงิน', icon: 'history'},
  {id: 'simulator', label: 'จำลองระบบ', icon: 'cube'},
]
