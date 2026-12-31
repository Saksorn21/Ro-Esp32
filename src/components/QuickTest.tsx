import { Icon } from './Icons'
import { CoinControls } from './CoinControls'
import { money } from '../utils'
import type { RoSystem } from '../hooks/useRoSystem'

export function QuickTest({system}: {system: RoSystem}) {
  return <section className="card">
    <div className="card-heading">
      <div><span className="eyebrow">QUICK TEST</span><h2>ทดลองหยอดเหรียญ</h2></div>
      <span className="row-icon"><Icon name="coins"/></span>
    </div>
    <div className="credit-line"><span>เครดิตรอบปัจจุบัน</span><strong>฿ {money(system.sim.credit)}</strong></div>
    <CoinControls system={system}/>
    <p className="hint">ทดลองการรับเหรียญและจ่ายน้ำในโหมดจำลอง</p>
  </section>
}
