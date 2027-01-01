import { PageHeading } from '../components/PageHeading'
import { SimulationPanel } from '../components/SimulationPanel'
import { PasswordSettings } from '../components/PasswordSettings'
import type { RoSystem } from '../hooks/useRoSystem'

export function SimulatorPage({system}: {system: RoSystem}) {
  return <>
    <PageHeading eyebrow="SIMULATION" title="จำลองระบบ" description="ทดสอบระดับน้ำและการจ่ายก่อนเชื่อมต่ออุปกรณ์จริง"/>
    <SimulationPanel system={system}/>
    {system.mode === 'local' && <PasswordSettings system={system}/>}
  </>
}
