import { Icon } from './Icons'
import { Status } from './Status'
import type { LightMode } from '../types'
import type { RoSystem } from '../hooks/useRoSystem'

export function LightingSettings({system}: {system: Pick<RoSystem, 'draft'|'setDraft'|'saveSettings'> & {light?: boolean}}) {
  const {draft, setDraft, saveSettings, light} = system
  return <form className="card form-card" onSubmit={saveSettings}>
    <h2>การทำงานของไฟ</h2>
    {light === undefined ? <span>ไม่มีข้อมูลล่าสุด</span> : <Status on={light} label={light ? 'ไฟเปิดอยู่' : 'ไฟปิดอยู่'}/> }
    <label>
      โหมดการทำงาน
      <select value={draft.lightMode} onChange={e => setDraft({...draft, lightMode: e.target.value as LightMode})}>
        <option value="auto">อัตโนมัติตามเวลา</option>
        <option value="on">เปิดตลอด</option>
        <option value="off">ปิดตลอด</option>
      </select>
    </label>
    <div className="form-pair">
      <label>เวลาเปิด<input type="time" required value={draft.on} onChange={e => setDraft({...draft, on: e.target.value})}/></label>
      <label>เวลาปิด<input type="time" required value={draft.off} onChange={e => setDraft({...draft, off: e.target.value})}/></label>
    </div>
    <p className="hint">รองรับตารางข้ามเที่ยงคืน หากเวลาเปิดและปิดเท่ากัน ไฟจะปิดในโหมดอัตโนมัติ</p>
    <button className="primary" type="submit"><Icon name="check" size={17}/> บันทึกการตั้งค่า</button>
  </form>
}
