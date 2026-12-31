export type Page = 'overview' | 'prices' | 'lighting' | 'history' | 'simulator'
export type LightMode = 'auto' | 'on' | 'off'
export type RoMode = 'immediate' | 'threshold' | 'off'
export type RoSettings = { roMode: RoMode; roDelaySeconds: number; roStartPercent: number }
export type Entry = { id: number; time: number; amount: number; seconds: number }
export type Settings = RoSettings & { seconds: Record<1 | 2 | 5, number>; flow: number; on: string; off: string; lightMode: LightMode; password: string }
export type Simulation = { liters: number; ro: boolean; roDelay: number | null; credit: number; queued: number; remaining: number; dispensing: boolean }
