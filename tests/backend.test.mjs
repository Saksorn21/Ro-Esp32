import test from 'node:test'
import assert from 'node:assert/strict'
import { local } from '../api/local.ts'
import { seed, initial } from '../api/bootstrap.ts'
import { handle } from '../api/handler.ts'
import { digest, token } from '../api/auth.ts'

const origin='https://ro.test'
const machine='/machines/RO-001'
const secret=token(), password=token()
const device={authorization:'Bearer '+secret}
const env=local()
env.sqlite.exec(await seed(password,secret))
const call=async(path,headers={},body,expected=200,method=body?'POST':'GET')=>{
  const req=new Request(origin+'/api/v1'+path,{method,headers:{origin,'Content-Type':'application/json',...headers},
    body:body?JSON.stringify(body):undefined})
  const res=await handle(req,env)
  assert.equal(res.status,expected,path+' '+(res.status!==expected?await res.text():''))
  return res
}
const login=async()=>{
  const r=await call('/auth/login',{}, {username:'admin',password})
  const cookie=r.headers.get('set-cookie')
  assert.match(cookie,/Secure; HttpOnly; SameSite=Strict/)
  return {cookie:cookie.split(';')[0]}
}
const owner=await login()

test('sessions, origin, role and machine isolation',async()=>{
  await call('/auth/login',{}, {username:'admin',password:'wrong'},401)
  await call('/machines',device,undefined,401)
  await call('/device/config',owner,undefined,401)
  await call('/device/config',{authorization:'Bearer '+token()},undefined,401)
  await call('/machines/RO-002/status',owner,undefined,403)
  await call('/auth/logout',{...owner,origin:'https://other.test'},null,403,'POST')
  assert.equal((await (await call('/machines',owner)).json())[0].role,'owner')
  const session=await login()
  await call('/auth/logout',session,null,200,'POST')
  await call('/machines',session,undefined,401)
  const t=token()
  env.sqlite.exec(`INSERT INTO users VALUES ('v','viewer','-');
    INSERT INTO sessions VALUES ('${await digest(t)}','v',unixepoch()+60);
    INSERT INTO members VALUES ('RO-001','v','viewer')`)
  await call(machine+'/commands',{cookie:'ro_session='+t},{id:'v1',action:'restart'},403)
})

test('config validation, optimistic concurrency and ack',async()=>{
  const patch=(value,status)=>call(machine+'/settings/ro',owner,{expectedVersion:1,value},status,'PATCH')
  await patch({...initial.ro,startPercent:101},400)
  await patch({...initial.ro,startPercent:98},400)
  await patch({...initial.ro,startPercent:40},200)
  await patch(initial.ro,409)
  const cfg=await (await call('/device/config',device)).json()
  assert.equal(cfg.ro.startPercent,40)
  assert.equal(cfg.notifications,undefined)
  await call('/device/config/ack',device,{version:2,applied:true,reason:null})
  assert.equal((await (await call(machine+'/settings',owner)).json()).appliedVersion,2)
})

test('offline retries, rollback, weekly totals and CSV',async()=>{
  const c={id:'c',sessionId:'s',occurredAt:'2027-01-03T17:00:00Z',amountBaht:5,pulseCount:5,grantedSeconds:50,configVersion:1}
  await call('/device/transactions',device,{...c,amountBaht:3},400)
  await call('/device/transactions',device,{...c,machineId:'other'},400)
  await call('/device/transactions',device,c)
  const data={transactions:[{...c,id:'new'},{...c,amountBaht:2}],dispenses:[],events:[]}
  await call('/device/sync',device,data,409)
  assert.equal((await (await call(machine+'/transactions',owner)).json()).items.length,1)
  const d={id:'s',endedAt:c.occurredAt,durationSeconds:50,volumeMl:1500,source:'estimate',outcome:'completed'}
  for(let i=0;i<2;i++) await call('/device/sync',device,{...data,transactions:[c],dispenses:[d]})
  const period='?period=weekly&date=2027-01-06'
  const r=await (await call(machine+'/reports'+period,owner)).json()
  assert.equal(r.from,'2027-01-04')
  assert.equal(r.days.length,7)
  assert.equal(r.totals.revenueBaht,5)
  assert.equal(r.totals.estimatedMl,1500)
  assert.match(await (await call(machine+'/reports/export'+period,owner)).text(),/2027-01-04,5,/)
  await call(machine+'/reports?period=custom&from=2027-01-01',owner,undefined,400)
})

test('telemetry, events, maintenance and command lifecycle',async()=>{
  const timestamp=new Date().toISOString(),pump={running:false,runtimeSeconds:0}
  await call('/device/heartbeat',device,{timestamp,appliedVersion:2})
  const sample={timestamp,firmware:'test',system:{uptimeSeconds:1,wifiRssi:-50,freeHeap:100,offlineQueue:0},
    tank:{capacityLiters:200,currentLiters:null,percent:null,lowLevel:null,highLevel:null},
    pumps:{ro:pump,dispense:pump},payment:{creditBaht:0,remainingSeconds:0},lighting:{mode:'auto',enabled:true},
    sensors:{flowLpm:null,tdsPpm:null,leakDetected:null},faults:[]}
  await call('/device/telemetry',device,sample)
  await call('/device/telemetry',device,{...sample,firmware:'old',timestamp:'2020-01-01T00:00:00Z'})
  const {status}=await (await call(machine+'/overview',owner)).json()
  assert.equal(status.online,true)
  assert.equal(status.telemetry.firmware,'test')
  const e={id:'e',code:'E003',severity:'critical',openedAt:timestamp,resolvedAt:null}
  await call('/device/events',device,e)
  await call(machine+'/alerts/e/ack',owner,null,200,'POST')
  await call('/device/events',device,{...e,resolvedAt:timestamp})
  assert.ok((await (await call(machine+'/alerts',owner)).json()).items[0].ackAt)
  await call(machine+'/maintenance',owner,{id:'a',performedAt:timestamp,note:'filter'})
  await call(machine+'/commands',owner,{id:'cmd',action:'pauseSales'})
  assert.equal((await (await call('/device/commands',device)).json())[0].id,'cmd')
  await call('/device/commands/ack',device,{id:'cmd',result:'done',reason:null})
  assert.equal((await (await call(machine+'/commands/cmd',owner)).json()).state,'done')
  await call('/device/commands/ack',device,{id:'cmd',result:'failed',reason:null},409)
})
