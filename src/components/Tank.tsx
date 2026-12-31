import { useId } from 'react'

export function Tank({liters, capacity}: {liters: number; capacity: number}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const ratio = Math.min(1, Math.max(0, liters / capacity))
  const waterY = 219 - ratio * 158
  return <svg className="tank-art" viewBox="0 0 330 280" role="img" aria-label={`ถังน้ำ ${Math.round(liters)} จาก ${capacity} ลิตร`}>
    <defs>
      <linearGradient id={id+'glass'} x1="0" x2="1"><stop stopColor="#83c4df" stopOpacity=".22"/><stop offset=".2" stopColor="#c3ebfb" stopOpacity=".08"/><stop offset=".8" stopColor="#7cbbdf" stopOpacity=".12"/><stop offset="1" stopColor="#9fdcf2" stopOpacity=".3"/></linearGradient>
      <linearGradient id={id+'water'} x1="0" x2="1"><stop stopColor="#0788b8"/><stop offset=".25" stopColor="#1eb9e0"/><stop offset=".65" stopColor="#078fc2"/><stop offset="1" stopColor="#006b9e"/></linearGradient>
      <linearGradient id={id+'rim'} x1="0" x2="0" y1="0" y2="1"><stop stopColor="#d1f1ff"/><stop offset="1" stopColor="#4c9cbd"/></linearGradient>
      <clipPath id={id+'clip'}><path d="M79 46 Q143 65 207 46 L207 218 Q143 246 79 218Z"/></clipPath>
      <radialGradient id={id+'shadow'}><stop stopColor="#001727" stopOpacity=".7"/><stop offset="1" stopColor="#001727" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="148" cy="249" rx="111" ry="20" fill={'url(#'+id+'shadow)'}/>
    <path d="M88 224v17l15 5v-16 M181 230v16l16-5v-17" fill="#3984a5" stroke="#70b7d5" strokeWidth="1.5"/>
    <path d="M79 46 Q143 65 207 46 L207 218 Q143 246 79 218Z" fill={'url(#'+id+'glass)'} stroke="#79b7d1" strokeWidth="1.5"/>
    <g clipPath={'url(#'+id+'clip)'}>
      {ratio > 0 && <>
        <path d={`M76 ${waterY} Q143 ${waterY+21} 211 ${waterY} V249 H76Z`} fill={'url(#'+id+'water)'} opacity=".94"/>
        <ellipse cx="143" cy={waterY} rx="64" ry="13" fill="#54d6ef" opacity=".88"/>
        <path d={`M87 ${waterY+1} Q143 ${waterY+15} 199 ${waterY+1}`} fill="none" stroke="#a0efff" opacity=".75"/>
      </>}
      <path d="M91 48v174 M98 53v170" stroke="#d6f5ff" strokeWidth="3" opacity=".2"/>
      <path d="M197 51v172" stroke="#b5e9ff" strokeWidth="2" opacity=".3"/>
      {[0,1,2,3,4].map(n => <path key={n} d={`M80 ${76+n*34} Q143 ${94+n*34} 207 ${76+n*34}`} fill="none" stroke="#b3e8fa" opacity=".13"/>)}
    </g>
    <ellipse cx="143" cy="46" rx="64" ry="14" fill="#397e9e" stroke="#a0d6eb" strokeWidth="2"/>
    <ellipse cx="143" cy="43" rx="64" ry="13" fill={'url(#'+id+'rim)'} stroke="#c3e9f8" strokeWidth="1.5"/>
    <ellipse cx="143" cy="42" rx="52" ry="8" fill="#497f98" opacity=".65"/>
    <path d="M79 215 Q143 242 207 215 L207 221 Q143 248 79 221Z" fill="#559bb9" stroke="#8fc8df"/>
    <g stroke="#9ccde1" strokeWidth="1.2" opacity=".8">
      {[0,1,2,3,4].map(n => <path key={n} d={`M216 ${63+n*38}h${n%2===0?12:7}`}/>)}
      <path d="M219 63v152" opacity=".35"/>
    </g>
    <text x="234" y="67" fill="#add5e7" fontSize="10">200 L</text>
    <text x="234" y="219" fill="#add5e7" fontSize="10">0 L</text>
  </svg>
}
