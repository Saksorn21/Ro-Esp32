import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApi } from '../server/api.mjs'

test('HTTP contract: authentication, state, low water, interrupted payment, validated settings',async t=>{
  const controller=createApi({password:'not-a-default-password',runClock:false})
  const {server}=controller
  server.listen(0,'127.0.0.1');await once(server,'listening')
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const base='http://127.0.0.1:'+server.address().port+'/api/v2'
  const call=(path,method='GET',body,token)=>fetch(base+path,{method,headers:{...(body===undefined?{}:{'Content-Type':'application/json'}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)})
  assert.equal((await call('/snapshot')).status,401)
  assert.equal((await call('/login','POST',{password:'bad'})).status,401)
  const login=await call('/login','POST',{password:'not-a-default-password'})
  assert.equal(login.status,200);const {token}=await login.json()
  const initial=await (await call('/snapshot','GET',undefined,token)).json()
  assert.equal(initial.apiVersion,2);assert.equal(initial.deviceMode,'bench');assert.equal(initial.settings.password,undefined)
  const cmd=(action)=>call('/commands','POST',action,token)
  await cmd({action:'level',liters:20})
  assert.equal((await cmd({action:'coin',amount:5})).status,400)
  assert.equal(controller.getMachine().entries.length,0)
  await cmd({action:'level',liters:150})
  assert.equal((await cmd({action:'coin',amount:5})).status,200)
  assert.equal((await cmd({action:'start'})).status,200)
  controller.advance(20)
  const interrupted=await (await cmd({action:'level',liters:20})).json()
  assert.equal(interrupted.sim.remaining,30);assert.equal(interrupted.sim.dispensing,false)
  assert.equal(interrupted.entries[0].status,'interrupted')
  assert.equal((await call('/settings','PUT',{...initial.settings,flow:-1},token)).status,400)
  assert.equal((await call('/settings','PUT',{...initial.settings,lightMode:'off'},token)).status,200)
  await cmd({action:'cancel'})
  assert.equal(controller.getMachine().entries[0].status,'cancelled')
  await call('/logout','POST',{},token)
  assert.equal((await call('/snapshot','GET',undefined,token)).status,401)
})
