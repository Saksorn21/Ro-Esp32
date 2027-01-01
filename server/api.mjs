// Bench-only HTTP reference for the exact v2 ESP32 contract. No GPIO outputs.
import { createServer } from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { performance } from 'node:perf_hooks'
import { advance, command, createMachine, snapshot, updateSettings } from '../src/core/machine.ts'

const TTL = 8 * 60 * 60 * 1000
function equal(a,b) {
  if (typeof a !== 'string') return false
  const left=Buffer.from(a), right=Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left,right)
}
async function json(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Error('Content-Type must be application/json')
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (Buffer.byteLength(body) > 4096) throw new Error('Request too large')
  }
  return JSON.parse(body)
}
export function createApi({password, runClock = true}) {
  if (typeof password !== 'string' || password.length < 8) throw new Error('RO_API_PASSWORD must have at least 8 characters')
  let machine = createMachine()
  const sessions = new Map()
  let failed = 0
  let blockedUntil = 0
  let last = performance.now()
  const tick = () => {
    const now = performance.now()
    machine = advance(machine,(now-last)/1000)
    last = now
  }
  const timer = runClock ? setInterval(tick,250) : null
  timer?.unref()
  const server = createServer(async (req,res) => {
    const reply = (code, data) => {
      res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
      res.end(JSON.stringify(data))
    }
    const pathname = new URL(req.url,'http://localhost').pathname
    if (!pathname.startsWith('/api/v2/')) return reply(404,{error:'Not found'})
    const path = pathname.slice('/api/v2'.length)
    try {
      if (path === '/login' && req.method === 'POST') {
        if (Date.now() < blockedUntil) return reply(429,{error:'ลองใหม่หลัง 30 วินาที'})
        const {password:entered} = await json(req)
        if (!equal(entered,password)) {
          if (++failed >= 5) {blockedUntil=Date.now()+30_000;failed=0}
          return reply(401,{error:'รหัสผ่านไม่ถูกต้อง'})
        }
        failed=0
        for (const [key,expiration] of sessions) if (expiration <= Date.now()) sessions.delete(key)
        if (sessions.size >= 16) sessions.delete(sessions.keys().next().value)
        const token=randomBytes(32).toString('hex')
        sessions.set(token,Date.now()+TTL)
        return reply(200,{token,expiresIn:TTL/1000})
      }
      const token=req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : ''
      if (!sessions.has(token) || sessions.get(token) <= Date.now()) {
        sessions.delete(token)
        return reply(401,{error:'Session ไม่ถูกต้องหรือหมดอายุ'})
      }
      if (path === '/logout' && req.method === 'POST') {
        sessions.delete(token)
        return reply(200,{ok:true})
      }
      if (path === '/snapshot' && req.method === 'GET') return reply(200,snapshot(machine))
      if (path === '/commands' && req.method === 'POST') {
        const input=await json(req)
        // Apply exactly once per request. Client must refresh snapshot, never auto-retry a failed mutation.
        machine=command(machine,input)
        return reply(200,snapshot(machine))
      }
      if (path === '/settings' && req.method === 'PUT') {
        machine=updateSettings(machine,await json(req))
        return reply(200,snapshot(machine))
      }
      return reply(404,{error:'ไม่พบ endpoint'})
    } catch(error) {
      return reply(400,{error:error instanceof Error ? error.message : 'Invalid request'})
    }
  })
  server.on('close',()=> {if (timer) clearInterval(timer)})
  return {server, advance(seconds) {machine=advance(machine,seconds)}, getMachine:()=>machine}
}
