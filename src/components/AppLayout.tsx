import { Brand } from './Brand'
import { Icon } from './Icons'
import { navigation } from '../config'
import type { RoSystem } from '../hooks/useRoSystem'
import type { ReactNode } from 'react'

export function AppLayout({system, children, machine}: {machine?: string; system: Pick<RoSystem, 'page'|'navigate'|'logout'|'notice'>; children: ReactNode}) {
  const {page, navigate, logout, notice} = system
  return <div className="app-shell">
    <aside className="sidebar"><Brand/>
      <div className="nav-label">เมนูหลัก</div>
      <nav aria-label="เมนูหลัก">{navigation.filter(item => !machine || item.id !== 'simulator').map(item => <button key={item.id} className={'nav-item '+(page === item.id ? 'active' : '')} onClick={() => navigate(item.id)}><Icon name={item.icon}/><span>{item.label}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="device-card"><span className="device-icon"><Icon name="wifi" size={19}/></span><div><strong>ESP32</strong><small><i/> {machine || 'โหมดจำลอง'}</small></div></div>
        <button className="logout" onClick={logout}><Icon name="logout" size={18}/> ออกจากระบบ</button></div>
    </aside>
    <div className="workspace"><header className="topbar"><div className="breadcrumb">RO Control <span>/</span> <strong>{navigation.find(n => n.id === page)?.label}</strong></div>
      <div className="top-right"><span className="demo-pill"><i/> {machine || 'โหมดจำลอง'}</span><span className="avatar" title="ผู้ดูแลระบบ">A</span></div></header>
      <main className="content">{children}</main>
    </div>
    {notice && <div className="toast" role="status"><Icon name="check" size={17}/>{notice}</div>}
  </div>
}
