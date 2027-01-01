export type Page = 'overview' | 'prices' | 'lighting' | 'history' | 'simulator'
export type LightMode = 'auto' | 'on' | 'off'
export type RoMode = 'immediate' | 'threshold' | 'off'
export type RoSettings = { roMode: RoMode; roDelaySeconds: number; roStartPercent: number }
export type ReceiptStatus = 'accepted' | 'interrupted' | 'completed' | 'cancelled' | 'legacy'
export type Entry = { id: number; time: number; amount: number; seconds: number; roundId?: number; status?: ReceiptStatus }
export type DeviceSettings = RoSettings & { seconds: Record<1 | 2 | 5, number>; flow: number; on: string; off: string; lightMode: LightMode }
export type Settings = DeviceSettings & { password: string }
export type Simulation = { liters: number; ro: boolean; roDelay: number | null; credit: number; queued: number; remaining: number; dispensing: boolean; roundId: number | null }
export type Machine = { sim: Simulation; settings: DeviceSettings; entries: Entry[] }
export type Command =
  | { action: 'coin'; amount: 1 | 2 | 5 }
  | { action: 'start' | 'pause' | 'cancel' }
  | { action: 'level'; liters: number }
export type Snapshot = Machine & {
  apiVersion: 2
  deviceMode: 'bench' | 'live'
  simulationAllowed: boolean
  remoteDispenseAllowed: boolean
  light: boolean
  now: number
}
