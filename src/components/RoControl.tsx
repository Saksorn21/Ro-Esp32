import { useState } from 'react'
import type { FormEvent } from 'react'
import type { RoSettings, RoMode, Simulation } from '../types'
import { Icon } from './Icons'
import { Status } from './Status'

export function RoControl({settings, sim, onSave, stop = 95}: {settings: RoSettings; stop?: number; sim: {ro?: boolean; roDelay: Simulation['roDelay']}; onSave: (value: RoSettings) => void}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<RoSettings>(settings)
  function toggle() {
    if (!open) setDraft(settings)
    setOpen(!open)
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    onSave(draft)
    setOpen(false)
  }
  // <span className={'chevron '+(open ? 'expanded' : '')}>⌄</span>
  const modeLabel = settings.roMode === 'immediate' ? 'เติมหลังจ่ายน้ำ' : settings.roMode === 'threshold' ? `เริ่มที่ ${settings.roStartPercent}%` : 'ปิดการเติมน้ำ'
  return <div className="ro-control">
    <button className="ro-toggle" type="button" onClick={toggle} aria-expanded={open} aria-controls="ro-options">
      <span className="row-icon"><Icon name="drop"/></span><span className="ro-title"><strong>ปั๊ม RO</strong><small>24 VDC · {modeLabel}</small></span>
      {sim.ro === undefined ? <small>ไม่มีข้อมูลล่าสุด</small> : <Status on={sim.ro} label={sim.ro ? 'ทำงาน' : sim.roDelay !== null ? 'รอเริ่ม' : 'หยุด'}/> }
     
    </button>
    {sim.roDelay !== null && <p className="ro-countdown">เริ่มเติมใน {sim.roDelay} วินาที</p>}
    {open && <form id="ro-options" className="ro-options" onSubmit={submit}>
      <label>โหมดเติมน้ำเข้าถัง<select value={draft.roMode} onChange={e => setDraft({...draft, roMode: e.target.value as RoMode})}>
        <option value="immediate">1. เติมเมื่อน้ำลดจากการจ่าย</option>
        <option value="threshold">2. เติมตามเปอร์เซ็นต์ในถัง</option>
        <option value="off">3. ปิดการเติมน้ำลงถังพัก</option>
      </select></label>
      {draft.roMode === 'immediate' && <label>หน่วงเวลาเริ่ม (วินาที)<input type="number" min="0" max="3600" step="1" required value={draft.roDelaySeconds} onChange={e => setDraft({...draft, roDelaySeconds: Number(e.target.value)})}/></label>}
      {draft.roMode === 'threshold' && <label>เริ่มเติมเมื่อระดับน้ำไม่เกิน (%)<input type="number" min="1" max={stop-1} step="1" required value={draft.roStartPercent} onChange={e => setDraft({...draft, roStartPercent: Number(e.target.value)})}/></label>}
      <p className="hint">{draft.roMode === 'off' ? 'หยุดปั๊ม RO สำหรับเติมถังพัก' : 'หยุดเติมเมื่อระดับน้ำถึง '+stop+'% ของถัง'}</p>
      <button className="primary" type="submit"><Icon name="check" size={16}/> บันทึกโหมดเติมน้ำ</button>
    </form>}
  </div>
}
