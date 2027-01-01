import type { Command, DeviceSettings, Snapshot } from '../types'
import { validateSettings } from '../core/machine'

const base = '/api/v2'
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}
async function request(path: string, token?: string, method = 'GET', body?: unknown) {
  const response = await fetch(base + path, {
    method, cache:'no-store', signal:AbortSignal.timeout(4000),
    headers: {...(token ? {Authorization:'Bearer '+token} : {}), ...(body === undefined ? {} : {'Content-Type':'application/json'})},
    body:body === undefined ? undefined : JSON.stringify(body),
  })
  const value = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(value?.error || 'ESP32 ไม่ตอบสนอง ('+response.status+')', response.status)
  if (value === null) throw new Error('ข้อมูล API ไม่ถูกต้อง')
  return value
}
export function parseSnapshot(value: unknown): Snapshot {
  const v = value as Snapshot
  if (!v || v.apiVersion !== 2 || !['bench','live'].includes(v.deviceMode) || typeof v.simulationAllowed !== 'boolean' ||
      (v.deviceMode === 'live' && v.simulationAllowed) || typeof v.remoteDispenseAllowed !== 'boolean' || !Number.isFinite(v.now) || !Array.isArray(v.entries) || typeof v.light !== 'boolean' ||
      !v.sim || !Number.isFinite(v.sim.liters) || v.sim.liters < 0 || v.sim.liters > 200 ||
      !Number.isFinite(v.sim.remaining) || !Number.isFinite(v.sim.queued) || !Number.isFinite(v.sim.credit) ||
      typeof v.sim.dispensing !== 'boolean' || typeof v.sim.ro !== 'boolean') throw new Error('API version/schema ไม่ตรงกับ v2')
  return {...v, settings:validateSettings(v.settings)}
}
export const api = {
  async login(password: string) {
    const v = await request('/login', undefined, 'POST', {password, now:Date.now()})
    if (typeof v.token !== 'string' || !v.token) throw new Error('ไม่พบ session token')
    return v.token as string
  },
  async logout(token: string) { await request('/logout', token, 'POST', {}) },
  async snapshot(token: string) { return parseSnapshot(await request('/snapshot', token)) },
  async command(token: string, value: Command) { return parseSnapshot(await request('/commands', token, 'POST', value)) },
  async settings(token: string, value: DeviceSettings) { return parseSnapshot(await request('/settings', token, 'PUT', validateSettings(value))) },
}
