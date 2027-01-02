import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const api = JSON.parse(read('openapi.json'))

test('operation IDs, security schemes, path parameters and schema references', () => {
  const ids = new Set()
  for (const [path, methods] of Object.entries(api.paths)) {
    for (const op of Object.values(methods)) {
      assert.ok(!ids.has(op.operationId))
      ids.add(op.operationId)
      assert.ok(op.responses['200'])
      for (const auth of op.security)
        for (const key of Object.keys(auth)) assert.ok(api.components.securitySchemes[key])
      for (const [, name] of path.matchAll(/\{(\w+)\}/g))
        assert.ok(op.parameters.some(p => p.in === 'path' && p.name === name && p.required))
    }
  }
  JSON.parse(JSON.stringify(api), (_, v) => {
    if (v?.$ref) assert.ok(v.$ref.split('/').slice(1).reduce((o,k) => o[k], api))
    return v
  })
})

test('Bangkok midnight, multiple coins, retries, device isolation and fault lifecycle', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys=ON')
  db.exec(read('migrations/0001_initial.sql'))
  const midnight = Date.parse('2027-01-04T00:00:00+07:00') / 1000
  db.exec(`
    INSERT INTO machines VALUES ('a','A','ha',NULL),('b','B','hb',NULL);
    INSERT INTO machine_settings VALUES ('a',1,'{}',0,NULL,NULL),('b',1,'{}',0,NULL,NULL);
  `)
  const coin = db.prepare("INSERT INTO transactions VALUES (?,?,?, ?,1,10,1,'s')")
  coin.run('a','1',midnight-1,5)
  coin.run('a','2',midnight,2)
  coin.run('a','3',midnight,1)
  coin.run('b','2',midnight,5)
  assert.throws(() => coin.run('a','2',midnight,2), /UNIQUE/)
  assert.throws(() => coin.run('a','4',midnight,3), /CHECK/)
  assert.throws(() => coin.run('c','4',midnight,1), /FOREIGN KEY/)
  db.prepare("INSERT INTO dispense_sessions VALUES ('a','s',?,20,600,'estimate','completed')").run(midnight+20)
  const rows = db.prepare('SELECT machine_id,local_day,revenue_baht,sessions,estimated_ml FROM daily_reports ORDER BY 1,2').all()
  assert.deepEqual(rows.map(Object.values), [
    ['a','2027-01-03',5,0,0], ['a','2027-01-04',3,1,600], ['b','2027-01-04',5,0,0]
  ])
  const fault = db.prepare("INSERT INTO alerts VALUES ('a',?,'E003','critical',?,NULL,NULL,NULL)")
  fault.run('1',1)
  assert.throws(() => fault.run('2',2), /UNIQUE/)
  db.exec('UPDATE alerts SET resolved_at=3')
  fault.run('2',4)
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), [])
  db.close()
})
