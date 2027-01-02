import { z } from 'zod'
import { fail, type Query } from './db.ts'

const day = 86400000
const date = (t: number) => new Date(t).toISOString().slice(0,10)
export const bangkok = (now: number) => date(now*1000 + 7*3600000)

function parse(value: string|null) {
  if (!z.iso.date().safeParse(value).success || !value || value < '1900' || value >= '9999') fail(400)
  return Date.parse(value)
}

function range(params: URLSearchParams) {
  const period = params.get('period')
  if (period === 'custom') {
    const start = parse(params.get('from')), end = parse(params.get('toExclusive'))
    if (end <= start || end-start > 366*day) fail(400)
    return [start,end]
  }
  const t = parse(params.get('date')), d = new Date(t)
  const y = d.getUTCFullYear(), m = d.getUTCMonth()
  switch(period) {
    case 'daily': return [t,t+day]
    case 'weekly': {
      const start = t - ((d.getUTCDay()+6)%7)*day
      return [start,start+7*day]
    }
    case 'monthly': return [Date.UTC(y,m),Date.UTC(y,m+1)]
    case 'yearly': return [Date.UTC(y,0),Date.UTC(y+1,0)]
    default: fail(400)
  }
}

export async function report(q: Query, machine: string, params: URLSearchParams) {
  const [start,end] = range(params)
  const from = date(start), toExclusive = date(end)
  const {results} = await q(`SELECT local_day, revenue_baht revenueBaht, ones, twos, fives, sessions,
    measured_ml measuredMl, estimated_ml estimatedMl, unknown_sessions unknownSessions
    FROM daily_reports WHERE machine_id=? AND local_day>=? AND local_day<?`,machine,from,toExclusive).all()
  const totals: Record<string,number> = {revenueBaht:0,ones:0,twos:0,fives:0,sessions:0,measuredMl:0,estimatedMl:0,unknownSessions:0}
  const byDay = new Map(results.map(r => [r.local_day,r]))
  const days = []
  for (let t=start; t<end; t+=day) {
    const key = date(t), row = byDay.get(key)
    const values: Record<string,number> = {}
    for (const k of Object.keys(totals)) {
      values[k] = Number(row?.[k] ?? 0)
      totals[k] += values[k]
    }
    days.push({date:key,...values})
  }
  return {from,toExclusive,totals,days}
}
