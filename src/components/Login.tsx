import { useState } from 'react'
import type { FormEvent } from 'react'
import { Brand } from './Brand'
import { Icon } from './Icons'
import { Tank } from './Tank'

export function Login({password, onLogin}: {password: string; onLogin: () => void}) {
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  function submit(e: FormEvent) {
    e.preventDefault()
    if (value === password) onLogin()
    else setError('รหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง')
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
      <label htmlFor="password">รหัสผ่านผู้ดูแล</label>
      <div className="password-field"><input id="password" type={visible ? 'text' : 'password'} value={value} onChange={e => {setValue(e.target.value); setError('')}} required autoComplete="current-password" placeholder="กรอกรหัสผ่าน"/><button type="button" aria-label={visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'} onClick={() => setVisible(!visible)}><Icon name="eye"/></button></div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary login-submit" type="submit">เข้าสู่ระบบ <Icon name="arrow" size={18}/></button>
      <p className="demo-note">โหมดทดลอง · รหัสเริ่มต้น 123456</p>
    </form></section>
  </main>
}
