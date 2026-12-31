export function Status({on, label}: {on: boolean; label: string}) {
  return <span className={'status '+(on ? 'on' : 'off')}><i/>{label}</span>
}
