import { PageHeading } from '../components/PageHeading'
import { LightingSettings } from '../components/LightingSettings'
import type { RoSystem } from '../hooks/useRoSystem'

export function LightingPage({system}: {system: RoSystem}) {
  return <>
    <PageHeading eyebrow="CABINET LIGHT" title="ตั้งเวลาไฟตู้" description="กำหนดตารางเปิดและปิดไฟตามเวลาประเทศไทย"/>
    <LightingSettings system={system}/>
  </>
}
