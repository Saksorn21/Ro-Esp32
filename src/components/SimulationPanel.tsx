import { useState } from 'react'
import { CoinControls } from './CoinControls'
import { duration, money } from '../utils'
import type { RoSystem } from '../hooks/useRoSystem'

export function SimulationPanel({system}: {system: RoSystem}) {
  const {sim, setLevel, cancel, percent, simulationAllowed} = system
  const [level,setDraftLevel] = useState(Math.round(sim.liters))
  if (!simulationAllowed) return <section className="card"><p>ปิดคำสั่งจำลองเมื่อใช้อุปกรณ์จริง</p></section>
  return <section className="card form-card">
    <h2>ระดับน้ำในถัง</h2>
    <div className="sim-level"><strong>{Math.round(sim.liters)} / 200 ลิตร</strong><span>{percent}%</span></div>
    {system.mode === 'local' ? <input aria-label="ระดับน้ำจำลอง" type="range" min="0" max="200" step="1" value={Math.round(sim.liters)} onChange={e => setLevel(Number(e.target.value))}/> : <div className="form-pair"><label>ระดับน้ำจำลอง (ลิตร)<input type="number" min="0" max="200" step="1" value={level} onChange={e => setDraftLevel(Number(e.target.value))}/></label><button className="secondary" type="button" onClick={() => setLevel(level)}>ปรับระดับน้ำ</button></div>}
    <p className="hint">ปั๊ม RO ทำงานตามโหมดที่ตั้งในสถานะอุปกรณ์และหยุดเติมที่ 190 ลิตร ปั๊มจ่ายหยุดเมื่อระดับไม่เกิน 20 ลิตร</p>
    <div className="credit-line"><span>เครดิต ฿ {money(sim.credit)}</span><strong>{duration(sim.remaining || sim.queued)}</strong></div>
    <CoinControls system={system}/>
    {(sim.remaining > 0 || sim.queued > 0) && !sim.dispensing &&
      <button className="secondary" onClick={() => cancel()}>ยกเลิกรอบจำลอง</button>}
  </section>
}
