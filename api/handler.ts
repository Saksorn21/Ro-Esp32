import { digest, token, verify } from './auth.ts'
import { route } from './routes.ts'
import { fail, iso, seconds, type Database, type Query } from './db.ts'
import { list, records } from './records.ts'
import { bangkok, report } from './reports.ts'

export type Env = {DB:Database}
const json = (value:unknown) => Response.json(value)
const ok = () => json({accepted:true})
function cookie(body:object,value:string,age:number) {
  return Response.json(body,{headers:{'Set-Cookie':
    `ro_session=${value}; Path=/; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`}})
}

async function dispatch(req:Request,{DB}:Env) {
  const url = new URL(req.url)
  const q:Query = (sql,...args) => args.length ? DB.prepare(sql).bind(...args) : DB.prepare(sql)
  const now = Math.floor(Date.now()/1000)
  const device = url.pathname.startsWith('/api/v1/device/')
  if (!device && req.method!=='GET' && !url.pathname.endsWith('/line/webhook')
    && req.headers.get('origin')!==url.origin) fail(403,'Origin rejected')
  const {id,params,body} = await route(req,url)
  // The operation-specific schema is validated by routes.ts before dispatch.
  const b = body as {
    username:string, password:string, id:string, action:string, result:string,
    reason:string|null, version:number, applied:boolean, appliedVersion:number|null,
    expectedVersion:number, value:unknown, timestamp:string, performedAt:string, note:string
  } & Parameters<typeof records>[2]
  if (id==='login') {
    if (b.username.length>100 || b.password.length>256) fail(400)
    const bucket = await digest(req.headers.get('CF-Connecting-IP') ?? 'local')
    const count = await q(`INSERT INTO login_limits VALUES (?,1,?)
      ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN reset_at<=? THEN 1 ELSE attempts+1 END,
      reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END RETURNING attempts`,
      bucket,now+300,now,now).first()
    if (Number(count?.attempts)>10) fail(429,'Try again later')
    const user = await q('SELECT * FROM users WHERE username=?',b.username).first()
    if (!await verify(b.password,user?.password_hash as string|undefined) || !user) fail(401,'Invalid credentials')
    const secret = token(), age=28800
    await DB.batch([
      q('DELETE FROM sessions WHERE expires_at<=?',now),
      q('DELETE FROM login_limits WHERE reset_at<=? OR bucket=?',now,bucket),
      q('INSERT INTO sessions VALUES (?,?,?)',await digest(secret),user.id,now+age)
    ])
    return cookie({userId:user.id},secret,age)
  }

  let m=params.machineId, user=''
  if (device) {
    const secret = req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/i)?.[1]
    if (!secret) fail(401,'Device token required')
    const machine=await q('SELECT id FROM machines WHERE device_token_hash=?',await digest(secret)).first()
    if (!machine) fail(401,'Invalid device token')
    m=String(machine.id)
  } else {
    const secret=req.headers.get('cookie')?.match(/(?:^|;\s*)ro_session=([a-f0-9]{64})(?:;|$)/)?.[1]
    if (!secret) fail(401,'Login required')
    const hash=await digest(secret)
    const session=await q('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?',hash,now).first()
    if (!session) fail(401,'Session expired')
    user=String(session.user_id)
    if (id==='logout') {
      await q('DELETE FROM sessions WHERE token_hash=?',hash).run()
      return cookie({accepted:true},'',0)
    }
    if (id==='listMachines') return json((await q(`SELECT id,name,role FROM machines
      JOIN members ON machine_id=id WHERE user_id=? ORDER BY id`,user).all()).results)
    const member=await q('SELECT role FROM members WHERE user_id=? AND machine_id=?',user,m).first()
    if (!member) fail(403,'Access denied')
    const role=String(member.role)
    if (req.method!=='GET' && (role==='viewer' ||
      (role!=='owner' && (req.method==='PATCH' || b.action==='restart')))) fail(403,'Access denied')
  }
  const audit = (action:string) => q('INSERT INTO audit_logs(machine_id,user_id,action,occurred_at) VALUES (?,?,?,?)',m,user,action,now)
  async function settings() {
    const row=await q(`SELECT version, config, rejection, (SELECT max(version) FROM machine_settings
      WHERE machine_id=? AND applied_at IS NOT NULL) appliedVersion
      FROM machine_settings WHERE machine_id=? ORDER BY version DESC LIMIT 1`,m,m).first()
    if (!row) fail(404,'Settings not initialized')
    const {config,...metadata}=row
    return {...metadata,...JSON.parse(String(config))}
  }
  if (id==='getDeviceConfig') {
    const s=await settings()
    return json({version:s.version,pricing:s.pricing,ro:s.ro,lighting:s.lighting,display:s.display})
  }
  if (id==='getSettings') return json(await settings())
  if (req.method==='PATCH') {
    const {version,appliedVersion,...config}=await settings()
    delete config.rejection
    if (version!==b.expectedVersion) fail(409,'Reload settings')
    const section=url.pathname.split('/').pop()!
    config[section]=b.value
    if (config.ro.startPercent>=config.ro.stopPercent) fail(400,'Invalid RO thresholds')
    await DB.batch([q('INSERT INTO machine_settings VALUES (?,?,?,?,NULL,NULL)',m,version+1,JSON.stringify(config),now),audit(id)])
    return json({...config,version:version+1,appliedVersion,rejection:null})
  }
  if (id==='ackConfig') {
    if (b.applied!==(b.reason===null)) fail(400)
    const r=await q(`UPDATE machine_settings SET applied_at=?,rejection=?
      WHERE machine_id=? AND version=? AND (applied_at IS NULL OR ?=1)`,
      b.applied?now:null,b.reason,m,b.version,Number(b.applied)).run()
    if (!r.meta.changes) fail(409,'Unknown or already applied version')
    return ok()
  }
  if (id==='heartbeat' || id==='updateTelemetry') {
    const ts=seconds(b.timestamp)
    if (ts>now+60) fail(400,'Check device clock')
    const writes=[q('UPDATE machines SET last_seen=max(coalesce(last_seen,0),?) WHERE id=?',now,m)]
    if (id==='updateTelemetry') {
      const payload=JSON.stringify(b)
      writes.push(q(`INSERT INTO machine_status VALUES (?,?,?) ON CONFLICT(machine_id)
        DO UPDATE SET recorded_at=excluded.recorded_at,payload=excluded.payload
        WHERE excluded.recorded_at>=machine_status.recorded_at`,m,ts,payload),
        q('INSERT OR IGNORE INTO telemetry_history VALUES (?,?,?)',m,ts-ts%300,payload))
    } else if (b.appliedVersion!==null) {
      writes.push(q('UPDATE machine_settings SET applied_at=?,rejection=NULL WHERE machine_id=? AND version=? AND applied_at IS NULL',now,m,b.appliedVersion))
    }
    await DB.batch(writes)
    return ok()
  }
  if (['recordTransaction','recordDispense','recordEvent','syncOffline'].includes(id)) {
    const key = id==='recordTransaction'?'transactions':id==='recordDispense'?'dispenses':'events'
    const writes=records(q,m,id==='syncOffline'?b:{[key]:[b]})
    if (writes.length) await DB.batch(writes)
    return ok()
  }

  if (id==='getStatus' || id==='getOverview') {
    const row=await q(`SELECT last_seen,payload FROM machines LEFT JOIN machine_status ON machine_id=id WHERE id=?`,m).first()
    if (!row) fail(404)
    const timeout=(await settings()).notifications.offlineTimeoutSeconds
    const status={online:row.last_seen!==null && now-Number(row.last_seen)<timeout,
      lastSeen:iso(row.last_seen),telemetry:row.payload?JSON.parse(String(row.payload)):null}
    if (id==='getStatus') return json(status)
    return json({status,today:await report(q,m,new URLSearchParams({period:'daily',date:bangkok(now)}))})
  }
  if (id==='getReport' || id==='exportReport') {
    const r=await report(q,m,url.searchParams)
    if (id==='getReport') return json(r)
    const csv=[Object.keys(r.days[0]),...r.days.map(d=>Object.values(d))].map(r=>r.join(',')).join('\r\n')
    return new Response(csv,{headers:{'Content-Type':'text/csv; charset=utf-8',
      'Content-Disposition':`attachment; filename="sales-${r.from}.csv"`}})
  }
  if (id.startsWith('list')) return json(await list(q,m,id,url.searchParams))
  if (id==='recordMaintenance') {
    await DB.batch([q(`INSERT INTO maintenance VALUES (?,?,?,?) ON CONFLICT(machine_id,id)
      DO UPDATE SET id=NULL WHERE (performed_at,note) IS NOT (excluded.performed_at,excluded.note)`,
      m,b.id,seconds(b.performedAt),b.note),audit(id)])
    return ok()
  }
  if (id==='ackAlert') {
    const r=await q('UPDATE alerts SET ack_by=coalesce(ack_by,?),ack_at=coalesce(ack_at,?) WHERE machine_id=? AND id=?',
      user,now,m,params.alertId).run()
    if (!r.meta.changes) fail(404,'Unknown alert')
    return ok()
  }
  if (id==='pollCommands') {
    const rows=await q(`SELECT id,action,expires_at FROM commands WHERE machine_id=? AND result IS NULL
      AND expires_at>? ORDER BY created_at,rowid LIMIT 20`,m,now).all()
    return json(rows.results.map(r=>({id:r.id,action:r.action,expiresAt:iso(r.expires_at)})))
  }
  if (id==='ackCommand') {
    const r=await q(`UPDATE commands SET result=?,reason=? WHERE machine_id=? AND id=?
      AND ((result IS NULL AND expires_at>?) OR (result=? AND reason IS ?))`,
      b.result,b.reason,m,b.id,now,b.result,b.reason).run()
    if (!r.meta.changes) fail(409,'Unknown, expired or completed command')
    return ok()
  }
  if (id==='createCommand' || id==='commandStatus') {
    if (id==='createCommand') {
      await DB.batch([q(`INSERT INTO commands VALUES (?,?,?,?,?,?,NULL,NULL)
        ON CONFLICT(machine_id,id) DO UPDATE SET id=NULL
        WHERE (requested_by,action) IS NOT (excluded.requested_by,excluded.action)`,
        m,b.id,user,b.action,now,now+60),audit(id+':'+b.action)])
    }
    const row=await q('SELECT * FROM commands WHERE machine_id=? AND id=?',m,b.id??params.commandId).first()
    if (!row) fail(404,'Unknown command')
    const command={id:row.id,action:row.action,expiresAt:iso(row.expires_at)}
    return json(id==='createCommand'?command:{command,reason:row.reason,
      state:row.result??(Number(row.expires_at)<=now?'expired':'pending')})
  }
  fail(404)
}

export async function handle(req:Request,env:Env) {
  let result:Response
  try { result=await dispatch(req,env) }
  catch (error) {
    if (error instanceof Response) result=error
    else if (/UNIQUE constraint|NOT NULL constraint|FOREIGN KEY constraint/i.test(String(error)))
      result=jsonError(409,'Conflicting or unknown record')
    else {
      console.error('API failure',error instanceof Error ? error.name : 'unknown')
      result=jsonError(500,'Internal error')
    }
  }
  result.headers.set('Cache-Control','no-store')
  return result
}
function jsonError(status:number,message:string) {
  return Response.json({code:String(status),message},{status})
}
