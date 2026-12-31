import { PageHeading } from '../components/PageHeading'
import { PaymentHistory } from '../components/PaymentHistory'
import type { RoSystem } from '../hooks/useRoSystem'

export function HistoryPage({system}: {system: RoSystem}) {
  return <>
    <PageHeading eyebrow="PAYMENT HISTORY" title="ประวัติการรับเงิน" description="รายการเหรียญที่รับในโหมดจำลอง"/>
    <PaymentHistory entries={system.entries} total={system.total}/>
  </>
}
