import { useCallback, useState } from 'react'
import { Icon } from './Icons'
import { Tank } from './Tank'
import { TankViewer } from './TankViewer'
import { Metric } from './Metric'
import { duration, money } from '../utils'
import type { RoSystem } from '../hooks/useRoSystem'

export function OverviewHeading({now}: {now: Date}) {
  return <div className="page-heading">
    <div><span className="eyebrow">SYSTEM OVERVIEW</span><h1>ภาพรวมระบบ</h1><p>ติดตามระดับน้ำ การทำงาน และรายได้ของตู้จ่ายน้ำ</p></div>
    <div className="date-chip"><Icon name="clock" size={17}/>{new Intl.DateTimeFormat('th-TH', {timeZone:'Asia/Bangkok', day:'numeric', month:'short', year:'numeric'}).format(now)}</div>
  </div>
}

export function TankPanel({liters, ro, percent}: {liters: number; ro: boolean; percent: number}) {
  const [viewerOpen, setViewerOpen] = useState(false)
  const closeViewer = useCallback(() => setViewerOpen(false), [])
  return <section className="tank-panel">
    <div className="tank-info">
      <span className="tank-tag"><Icon name="cube" size={15}/> TANK MONITOR</span>
      <h2>ระดับน้ำในถัง</h2>
      <div className="level"><strong>{Math.round(liters)}</strong><span> / 200 L</span></div>
      <div className="level-bar"><span style={{width: percent+'%'}}/></div>
      <div className="level-label"><span>ความจุถัง 200 ลิตร</span><b>{percent}%</b></div>
      <div className="tank-state"><i/> {liters <= 20 ? 'ระดับน้ำต่ำ หยุดจ่าย' : ro ? 'กำลังเติมน้ำ' : 'ระดับน้ำปกติ'}</div>
      <button className="view-tank" onClick={() => setViewerOpen(true)}><Icon name="cube" size={15}/> หมุนดูถัง 3D</button>
    </div>
    <div className="tank-visual"><Tank liters={liters} capacity={200}/></div>
    {viewerOpen && <TankViewer liters={liters} close={closeViewer}/>}
  </section>
}

export function RevenueMetrics({system}: {system: RoSystem}) {
  const {today, total, sim} = system
  return <section className="metrics">
    <Metric icon="coins" tint="mint" label="รายได้วันนี้" value={'฿ '+money(today)} detail="ยอดรับเหรียญวันนี้"/>
    <Metric icon="history" tint="blue" label="รายได้สะสม" value={'฿ '+money(total)} detail="ยอดรับเหรียญทั้งหมด"/>
    <Metric icon="clock" tint="amber" label="เวลาจ่ายคงเหลือ" value={duration(sim.remaining || sim.queued)} detail={sim.dispensing ? 'กำลังจ่ายน้ำ' : 'รอเริ่มจ่ายน้ำ'}/>
  </section>
}
