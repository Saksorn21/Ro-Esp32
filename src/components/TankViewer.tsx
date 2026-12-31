import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icons'

type Point = [number, number, number]
export function TankViewer({liters, close}: {liters: number; close: () => void}) {
  const [angle, setAngle] = useState(30)
  const drag = useRef<number | null>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeButton.current?.focus()
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [close])
  const a = angle * Math.PI / 180
  function project([x,y,z]: Point) {
    const rx = x * Math.cos(a) - z * Math.sin(a)
    const rz = x * Math.sin(a) + z * Math.cos(a)
    return {x: 160 + rx * 83, y: 168 - y * 78 + rz * 22, depth: rz}
  }
  const water = Math.max(0, Math.min(1, liters / 200)) * 2
  const faces: {points: string; depth: number; fill: string; stroke: string}[] = []
  function surface(points: Point[], fill: string, stroke: string) {
    const p = points.map(project)
    faces.push({points:p.map(v => `${v.x},${v.y}`).join(' '), depth:p.reduce((s,v) => s+v.depth,0)/p.length, fill, stroke})
  }
  function ring(y: number, radius: number): Point[] {
    return Array.from({length:48}, (_,i) => {
      const t = i * 2 * Math.PI / 48
      return [radius*Math.cos(t), y, radius*Math.sin(t)] as Point
    })
  }
  function cylinder(bottom: number, top: number, radius: number, color: string, stroke: string) {
    const low = ring(bottom, radius), high = ring(top, radius)
    for (let i=0; i<48; i++) {
      const j=(i+1)%48
      surface([low[i],low[j],high[j],high[i]], color, stroke)
    }
    surface(high, color, stroke)
  }
  cylinder(-.08, 0, 1.04, '#458aa7', '#75b9d2')
  if (water > 0) cylinder(0, water, .94, '#159fc4', '#23acd0')
  const shellLow = ring(0,1), shellHigh = ring(2.05,1)
  for (let i=0; i<48; i++) {
    const j=(i+1)%48
    surface([shellLow[i],shellLow[j],shellHigh[j],shellHigh[i]], '#a6dff026', '#a6dff00a')
  }
  for (let i=0; i<5; i++) {
    const y = .25 + i*.36
    surface([[1.012,y,-.19],[1.012,y,.19],[1.012,y+.025,.19],[1.012,y+.025,-.19]], '#c4eef8', '#8dc9dc')
  }
  surface([[-.3, .13, 1.01],[.3,.13,1.01],[.3,.29,1.01],[-.3,.29,1.01]], '#528da9', '#84bdd1')
  cylinder(2.03, 2.1, 1.04, '#6daec8', '#91cfe5')
  surface(ring(2.11,.87), '#548ca4', '#a2d7e8')
  faces.sort((x,y) => x.depth-y.depth)
  return <div className="modal-backdrop" onClick={close}>
    <section className="viewer-modal" role="dialog" aria-modal="true" aria-labelledby="viewer-title" onClick={e => e.stopPropagation()}>
      <div className="card-heading"><div><span className="eyebrow">TANK VIEWER</span><h2 id="viewer-title">ถังน้ำ 3D</h2></div><button ref={closeButton} className="secondary" onClick={close}>ปิด</button></div>
      <div className="model-stage">
        <svg viewBox="0 -48 320 290" role="img" aria-label="แบบจำลองถังน้ำสามมิติ ลากเพื่อหมุน" onPointerDown={e => {drag.current=e.clientX; e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e => {if (drag.current !== null) {const delta=e.clientX-drag.current; drag.current=e.clientX; setAngle(v => (v + delta*.8)%360)}}} onPointerUp={() => {drag.current=null}} onPointerCancel={() => {drag.current=null}}>
          <ellipse cx="160" cy="184" rx="102" ry="23" fill="#081d2a" opacity=".55"/>
          {faces.map((f,i) => <polygon key={i} points={f.points} fill={f.fill} stroke={f.stroke} strokeWidth=".65"/>)}
        </svg>
      </div>
      <p className="hint">ลากภาพเพื่อหมุน หรือปรับมุมด้วยแถบด้านล่าง · {Math.round(liters)} / 200 ลิตร</p>
      <label className="viewer-angle">มุมมอง {Math.round(angle)}°<input type="range" min="0" max="360" value={(angle+360)%360} onChange={e => setAngle(Number(e.target.value))}/></label>
      <span className="viewer-icon"><Icon name="cube" size={17}/> แบบจำลองถัง</span>
    </section>
  </div>
}
