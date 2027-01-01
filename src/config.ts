import type { Settings, Page } from './types'
import { defaultSettings, initialSimulation } from './core/machine'
import type { IconName } from './components/Icons'

export const defaults: Settings = {...defaultSettings, password: '123456'}
export const initial = initialSimulation
export const denominations = [1, 2, 5] as const
export const navigation: {id: Page; label: string; icon: IconName}[] = [
  {id: 'overview', label: 'ภาพรวมระบบ', icon: 'grid'},
  {id: 'prices', label: 'ราคาและเวลาจ่าย', icon: 'sliders'},
  {id: 'lighting', label: 'ตั้งเวลาไฟตู้', icon: 'bulb'},
  {id: 'history', label: 'ประวัติการรับเงิน', icon: 'history'},
  {id: 'simulator', label: 'จำลองระบบ', icon: 'cube'},
]
