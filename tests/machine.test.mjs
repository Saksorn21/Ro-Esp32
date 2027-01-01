import { test } from 'node:test'
import assert from 'node:assert/strict'
import { advance, command, createMachine, defaultSettings, lightAt, updateSettings, validateSettings } from '../src/core/machine.ts'

test('no coins or receipts when water is low',()=>{
  const m=command(createMachine(),{action:'level',liters:20})
  assert.throws(()=>command(m,{action:'coin',amount:5}),/ระดับน้ำต่ำ/)
  assert.equal(m.sim.credit,0);assert.equal(m.entries.length,0)
})
test('1+2+5 baht, pause/resume, completion exactly once',()=>{
  let m=createMachine()
  for (const amount of [1,2,5]) m=command(m,{action:'coin',amount},1000)
  assert.equal(m.sim.credit,8);assert.equal(m.sim.queued,80)
  assert.equal(new Set(m.entries.map(x=>x.id)).size,3)
  assert.equal(new Set(m.entries.map(x=>x.roundId)).size,1)
  m=command(m,{action:'start'});m=advance(m,30)
  m=command(m,{action:'pause'});m=advance(m,15)
  assert.equal(m.sim.remaining,50);assert.ok(m.entries.every(e=>e.status==='interrupted'))
  m=command(m,{action:'start'});m=advance(m,50);m=advance(m,100)
  assert.equal(m.sim.credit,0);assert.equal(m.sim.remaining,0);assert.equal(m.entries.reduce((s,e)=>s+e.amount,0),8)
  assert.ok(m.entries.every(e=>e.status==='completed'))
})
test('low water interrupts instantly and retains entitlement; refill cannot restart',()=>{
  let m=command(createMachine(),{action:'coin',amount:5})
  m=advance(command(m,{action:'start'}),10)
  m=command(m,{action:'level',liters:20})
  assert.equal(m.sim.dispensing,false);assert.equal(m.sim.remaining,40)
  m=command(m,{action:'level',liters:100});m=advance(m,100)
  assert.equal(m.sim.remaining,40);assert.equal(m.entries[0].status,'interrupted')
  m=command(m,{action:'cancel'})
  assert.equal(m.sim.credit,0);assert.equal(m.entries[0].amount,5);assert.equal(m.entries[0].status,'cancelled')
})
test('low water cutoff during a tick cannot overdispense',()=>{
  let m=createMachine({...defaultSettings,roMode:'off',flow:60})
  m=command(m,{action:'level',liters:20.5})
  m=command(m,{action:'coin',amount:1});m=command(m,{action:'start'});m=advance(m,3)
  assert.equal(m.sim.liters,20);assert.equal(m.sim.remaining,9.5);assert.equal(m.sim.dispensing,false)
})
test('invalid settings and price changes with pending credit are rejected',()=>{
  assert.throws(()=>validateSettings({...defaultSettings,flow:0}))
  assert.throws(()=>validateSettings({...defaultSettings,on:'25:00'}))
  const m=command(createMachine(),{action:'coin',amount:1})
  assert.throws(()=>updateSettings(m,{...defaultSettings,flow:3}))
  assert.equal(updateSettings(m,{...defaultSettings,lightMode:'off'}).settings.lightMode,'off')
})
test('lighting crosses midnight in Bangkok; equal times are off',()=>{
  assert.equal(lightAt(defaultSettings,new Date('2027-01-01T18:00:00Z')),true)
  assert.equal(lightAt(defaultSettings,new Date('2027-01-01T05:00:00Z')),false)
  assert.equal(lightAt({...defaultSettings,on:'18:00',off:'18:00'},new Date()),false)
})
