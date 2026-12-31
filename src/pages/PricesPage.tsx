import { PageHeading } from '../components/PageHeading'
import { PriceSettings } from '../components/PriceSettings'
import type { RoSystem } from '../hooks/useRoSystem'

export function PricesPage({system}: {system: RoSystem}) {
  return <>
    <PageHeading eyebrow="PRICING" title="ราคาและเวลาจ่าย" description="กำหนดเวลาจ่ายน้ำสำหรับเหรียญแต่ละชนิด"/>
    <PriceSettings system={system}/>
  </>
}
