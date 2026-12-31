import type { RoSystem } from '../hooks/useRoSystem'

export function PasswordSettings({system}: {system: RoSystem}) {
  const {draft, setDraft, saveSettings} = system
  return <form className="card form-card" onSubmit={e => {
    e.preventDefault()
    if (draft.password.length >= 6) saveSettings(e)
  }}>
    <h2>รหัสผ่านผู้ดูแลสำหรับทดลอง</h2>
    <label>
      รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)
      <input type="password" minLength={6} required value={draft.password}
        onChange={e => setDraft({...draft, password: e.target.value})}/>
    </label>
    <p className="hint">การเข้าสู่ระบบนี้ใช้สำหรับต้นแบบในเบราว์เซอร์เท่านั้น ก่อนควบคุมเครื่องจริงต้องตรวจสอบสิทธิ์บนอุปกรณ์หรือเซิร์ฟเวอร์</p>
    <button className="primary" type="submit">บันทึกรหัสผ่าน</button>
  </form>
}
