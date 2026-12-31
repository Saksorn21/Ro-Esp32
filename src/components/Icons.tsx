import type { CSSProperties } from 'react'

const paths = {
  drop: 'M12 2.5c-2.5 4-7 8.7-7 13a7 7 0 0 0 14 0c0-4.3-4.5-9-7-13Z M8.5 16a3.5 3.5 0 0 0 3.5 3.5',
  grid: 'M3 3h8v8H3z M14 3h7v8h-7z M3 14h8v7H3z M14 14h7v7h-7z',
  coins: 'M20 7c0 2-3.6 3.5-8 3.5S4 9 4 7s3.6-3.5 8-3.5S20 5 20 7Z M4 7v5c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5V7 M4 12v5c0 2 3.6 3.5 8 3.5s8-1.5 8-3.5v-5',
  sliders: 'M4 6h10 M18 6h2 M4 12h3 M11 12h9 M4 18h10 M18 18h2 M14 3v6 M8 9v6 M16 15v6',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z M12 6v6l4 2',
  history: 'M3 12a9 9 0 1 1 3 7 M3 6v6h6 M12 7v5l4 2',
  bulb: 'M9 18h6 M10 21h4 M8.5 15.5c0-2-3.5-3.5-3.5-7a7 7 0 0 1 14 0c0 3.5-3.5 5-3.5 7V17h-7z',
  pump: 'M3 10h4 M17 10h4 M7 7h10v11H7z M9 4h6 M12 4v3 M9 21h6 M12 18v3 M10 11h4 M10 14h4',
  power: 'M12 2v10 M7 5a9 9 0 1 0 10 0',
  wifi: 'M2 8a15 15 0 0 1 20 0 M5 12a10 10 0 0 1 14 0 M8.5 15.5a5 5 0 0 1 7 0 M12 19h.01',
  lock: 'M6 10h12v11H6z M8 10V6a4 4 0 0 1 8 0v4 M12 14v3',
  logout: 'M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4',
  play: 'M7 4l14 8-14 8z',
  stop: 'M6 6h12v12H6z',
  arrow: 'M4 12h15 M14 7l5 5-5 5',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  cube: 'M12 2l9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10',
  check: 'M4 12l5 5L20 6',
} as const

export type IconName = keyof typeof paths
export function Icon({name, size=20, style}: {name: IconName; size?: number; style?: CSSProperties}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}><path d={paths[name]}/></svg>
}
