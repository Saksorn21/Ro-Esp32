import { Icon } from './Icons'
import type { IconName } from './Icons'

export function Metric({icon, tint, label, value, detail}: {icon: IconName; tint: string; label: string; value: string; detail: string}) {
  return <article className="metric"><span className={'metric-icon '+tint}><Icon name={icon} size={23}/></span><div><p className="metric-label">{label}</p><strong>{value}</strong><p className="metric-detail">{detail}</p></div></article>
}
