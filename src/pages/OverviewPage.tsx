import { OverviewHeading, RevenueMetrics, TankPanel } from '../components/Overview'
import { EquipmentPanel } from '../components/EquipmentPanel'
import { QuickTest } from '../components/QuickTest'
import type { RoSystem } from '../hooks/useRoSystem'

export function OverviewPage({system}: {system: RoSystem}) {
  return <>
    <OverviewHeading now={system.now}/>
    <TankPanel liters={system.sim.liters} ro={system.sim.ro} percent={system.percent}/>
    <RevenueMetrics system={system}/>
    <div className="lower-grid">
      <EquipmentPanel system={system}/>
      <QuickTest system={system}/>
    </div>
  </>
}
