import { Icon } from './Icons'
import { denominations } from '../config'
import type { RoSystem } from '../hooks/useRoSystem'

export function PriceSettings({system}: {system: Pick<RoSystem, 'draft'|'setDraft'|'saveSettings'>}) {
  const {draft, setDraft, saveSettings} = system
  return <form className="card form-card" onSubmit={saveSettings}>
    <h2>อัตราการจ่ายน้ำ</h2>
    <p className="muted">ตั้งเวลาเป็นวินาที และใช้ค่าอัตราการไหลเพื่อประมาณปริมาณน้ำ</p>
    <label>
      อัตราการไหล (ลิตร/นาที)
      <input type="number" min=".1" max="100" step=".1" required value={draft.flow}
        onChange={e => setDraft({...draft, flow: Number(e.target.value)})}/>
    </label>
    {denominations.map(d => <div className="price-row" key={d}>
      <strong>{d} บาท</strong>
      <label>
        เวลา (วินาที)
        <input type="number" min="1" max="3600" required value={draft.seconds[d]}
          onChange={e => setDraft({...draft, seconds: {...draft.seconds, [d]: Number(e.target.value)}})}/>
      </label>
      <span className="estimate">≈ {(draft.flow * draft.seconds[d] / 60).toFixed(2)} ลิตร</span>
    </div>)}
    <button className="primary" type="submit"><Icon name="check" size={17}/> บันทึกการตั้งค่า</button>
  </form>
}
