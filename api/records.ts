import { fail, iso, seconds, type Query, type Value } from './db.ts'

type Coin = {id:string,occurredAt:string,amountBaht:number,pulseCount:number,grantedSeconds:number,configVersion:number,sessionId:string}
type Dispense = {id:string,endedAt:string,durationSeconds:number,volumeMl:number|null,source:string,outcome:string}
type Event = {id:string,code:string,severity:string,openedAt:string,resolvedAt:string|null}
type Sync = {transactions?:Coin[],dispenses?:Dispense[],events?:Event[]}

// A conflicting retry violates the NOT NULL key, rolling back the entire D1 batch.
export function records(q:Query,m:string,b:Sync) {
  const statements = []
  for (const c of b.transactions ?? []) {
    statements.push(q(`INSERT INTO transactions VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT(machine_id,id) DO UPDATE SET id=NULL WHERE
      (occurred_at,amount_baht,pulse_count,granted_seconds,config_version,session_id)
      IS NOT (excluded.occurred_at,excluded.amount_baht,excluded.pulse_count,
        excluded.granted_seconds,excluded.config_version,excluded.session_id)`,
      m,c.id,seconds(c.occurredAt),c.amountBaht,c.pulseCount,c.grantedSeconds,c.configVersion,c.sessionId))
  }
  for (const d of b.dispenses ?? []) {
    if ((d.volumeMl===null)!==(d.source==='unknown')) fail(400)
    statements.push(q(`INSERT INTO dispense_sessions VALUES (?,?,?,?,?,?,?)
      ON CONFLICT(machine_id,id) DO UPDATE SET id=NULL WHERE
      (ended_at,duration_seconds,volume_ml,source,outcome) IS NOT
      (excluded.ended_at,excluded.duration_seconds,excluded.volume_ml,excluded.source,excluded.outcome)`,
      m,d.id,seconds(d.endedAt),d.durationSeconds,d.volumeMl,d.source,d.outcome))
  }
  for (const e of b.events ?? []) {
    const opened = seconds(e.openedAt), resolved = e.resolvedAt ? seconds(e.resolvedAt) : null
    if (resolved !== null && resolved<opened) fail(400)
    statements.push(q(`INSERT INTO alerts(machine_id,id,code,severity,opened_at,resolved_at) VALUES (?,?,?,?,?,?)
      ON CONFLICT(machine_id,id) DO UPDATE SET
      id=CASE WHEN (code,severity,opened_at)=(excluded.code,excluded.severity,excluded.opened_at)
        AND (resolved_at IS NULL OR excluded.resolved_at IS NULL OR resolved_at=excluded.resolved_at)
        THEN alerts.id ELSE NULL END,
      resolved_at=coalesce(resolved_at,excluded.resolved_at)`,m,e.id,e.code,e.severity,opened,resolved))
  }
  return statements
}

const lists = {
  listTransaction:['transactions','id,occurred_at occurredAt,amount_baht amountBaht,pulse_count pulseCount,granted_seconds grantedSeconds,config_version configVersion,session_id sessionId'],
  listDispense:['dispense_sessions','id,ended_at endedAt,duration_seconds durationSeconds,volume_ml volumeMl,source,outcome'],
  listAlert:['alerts','id,code,severity,opened_at openedAt,resolved_at resolvedAt,ack_at ackAt'],
  listMaintenance:['maintenance','id,performed_at performedAt,note']
}

export async function list(q:Query,m:string,operation:string,params:URLSearchParams) {
  const [table,columns] = lists[operation as keyof typeof lists]
  const limit = Number(params.get('limit') ?? 50)
  const cursor = Number(params.get('cursor') ?? Number.MAX_SAFE_INTEGER)
  if (!Number.isInteger(limit) || limit<1 || limit>100 || !Number.isSafeInteger(cursor) || cursor<1) fail(400)
  const {results} = await q(`SELECT rowid seq,${columns} FROM ${table}
    WHERE machine_id=? AND rowid<? ORDER BY rowid DESC LIMIT ?`,m,cursor,limit+1).all()
  const items = results.slice(0,limit).map(row => {
    const item:Record<string,Value> = {}
    for (const [k,v] of Object.entries(row)) if (k!=='seq') item[k] = k.endsWith('At') ? iso(v) : v
    return item
  })
  return {items,nextCursor:results.length>limit ? String(results[limit-1].seq) : null}
}
