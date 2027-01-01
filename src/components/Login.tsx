import { useState } from 'react'
import type { FormEvent } from 'react'
import { Brand } from './Brand'
import { Icon } from './Icons'
import { Tank } from './Tank'
import type { ConnectionMode } from '../hooks/useRoSystem'

export function Login({mode,onMode,onLogin}: {mode: ConnectionMode; onMode: (mode:ConnectionMode)=>void; onLogin: (password:string)=>Promise<void>}) {
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy,setBusy] = useState(false)
  async function submit(e: FormEvent) {
    e.preventDefault();setBusy(true);setError('')
    try {await onLogin(value)} catch(error) {setError(error instanceof Error ? error.message : 'เข้าสู่ระบบไม่สำเร็จ')} finally {setBusy(false)}
  }
  return <main className="login-page">
    <section className="login-visual">
      <Brand/>
      <div className="login-art"><Tank liters={150} capacity={200}/></div>
      <div className="login-caption"><span className="eyebrow light">RO WATER SYSTEM</span><h1>ทุกสถานะน้ำ<br/>ในที่เดียว</h1><p>ระบบจัดการตู้จ่ายน้ำ RO สำหรับผู้ดูแล</p></div>
    </section>
    <section className="login-form-wrap"><form className="login-form" onSubmit={submit}>
      <span className="login-icon"><Icon name="lock" size={25}/></span>
      <span className="eyebrow">ADMIN ACCESS</span>
      <h2>เข้าสู่ระบบ</h2><p className="muted">กรอกรหัสผ่านเพื่อเข้าสู่แผงควบคุม</p>
      <label>โหมดเชื่อมต่อ<select disabled={busy} value={mode} onChange={e => {onMode(e.target.value as ConnectionMode);setError('');setValue('')}}><option value="local">จำลองบนเบราว์เซอร์</option><option value="api">เชื่อม ESP32 / API</option></select></label>
      <label htmlFor="password">รหัสผ่านผู้ดูแล</label>
      <div className="password-field"><input id="password" type={visible ? 'text' : 'password'} value={value} onChange={e => {setValue(e.target.value); setError('')}} required autoComplete="current-password" placeholder="กรอกรหัสผ่าน"/><button type="button" aria-label={visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setVisible(!visible)}><Icon name="eye"/></button></div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary login-submit" disabled={busy} type="submit">{busy ? 'กำลังเชื่อมต่อ…' : 'เข้าสู่ระบบ'} <Icon name="arrow" size={18}/></button>
      <p className="demo-note">{mode === 'local' ? 'โหมดทดลอง · รหัสเริ่มต้น 123456' : 'ใช้รหัสผ่านที่ตั้งบนอุปกรณ์/API'}</p>
    </form></section>
  </main>
}
