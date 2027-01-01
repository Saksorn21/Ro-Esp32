import { Icon } from './Icons'
import { denominations } from '../config'
import type { RoSystem } from '../hooks/useRoSystem'

export function CoinControls({system}: {system: RoSystem}) {
  const {sim, insertCoin, start, pause, simulationAllowed, remoteDispenseAllowed} = system
  return <div className="coin-controls">
    {simulationAllowed && <div className="coin-buttons">{denominations.map(d => <button key={d} disabled={sim.liters <= 20 || sim.dispensing || sim.remaining > 0} onClick={() => insertCoin(d)}><Icon name="coins" size={17}/> {d} บาท</button>)}</div>}
    {sim.liters <= 20 && <p className="error" role="status">ระดับน้ำต่ำ · งดรับเหรียญและจ่ายน้ำ</p>}
    {remoteDispenseAllowed && <div className="control-actions"><button className="primary" disabled={sim.dispensing || (!sim.queued && !sim.remaining) || sim.liters <= 20} onClick={start}><Icon name="play" size={16}/> {sim.remaining ? 'จ่ายต่อ' : 'เริ่มจ่ายน้ำ'}</button>
      {sim.dispensing && <button className="secondary" onClick={pause}><Icon name="stop" size={16}/> หยุดชั่วคราว</button>}</div>}
  </div>
}
