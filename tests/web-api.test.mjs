import test from 'node:test'
import assert from 'node:assert/strict'
import { api } from '../src/api.ts'
import app from '../api/worker.ts'
import { local } from '../api/local.ts'
import { seed } from '../api/bootstrap.ts'
import { token } from '../api/auth.ts'

test('web client and Hono session, overview, settings and history', async t => {
  const env = local()
  t.after(() => env.sqlite.close())
  const password = token()
  env.sqlite.exec(await seed(password, token()))
  const origin = 'https://ro.test'
  let cookie = ''
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    const headers = {...init.headers, origin, cookie}
    const res = await app.request(origin+path, {...init, headers}, env)
    cookie = res.headers.get('set-cookie')?.split(';')[0] ?? cookie
    return res
  })
  await assert.rejects(api('/auth/login','POST',{username:'admin',password:'wrong'}))
  await api('/auth/login','POST',{username:'admin',password})
  const [machine] = await api('/machines')
  const base = '/machines/'+machine.id
  assert.equal((await api(base+'/overview')).status.telemetry,null)
  assert.deepEqual((await api(base+'/transactions')).items,[])
  let config = await api(base+'/settings')
  for (const section of ['pricing','lighting','ro']) {
    const body = {expectedVersion:config.version,value:config[section]}
    config = await api(base+'/settings/'+section,'PATCH',body)
    assert.equal(config.version,body.expectedVersion+1)
    await assert.rejects(api(base+'/settings/'+section,'PATCH',body))
  }
  await api('/auth/logout','POST')
  assert.equal(cookie,'ro_session=')
})
