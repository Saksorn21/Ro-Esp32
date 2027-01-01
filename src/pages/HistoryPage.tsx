import { PageHeading } from '../components/PageHeading'
import { PaymentHistory } from '../components/PaymentHistory'
import type { RoSystem } from '../hooks/useRoSystem'

export function HistoryPage({system}: {system: RoSystem}) {
  return <>
    <PageHeading eyebrow="PAYMENT HISTORY" title="ประวัติการรับเงิน" description="รายการยอดรับเงินและสถานะการจ่าย (ยกเลิกไม่เท่ากับคืนเงิน)"/>
    <PaymentHistory entries={system.entries} total={system.total}/>
  </>
}
