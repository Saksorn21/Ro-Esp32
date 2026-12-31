import { money } from '../utils'
import type { Entry } from '../types'

export function PaymentHistory({entries, total}: {entries: Entry[]; total: number}) {
  return <section className="card table-card">
    <div className="card-heading"><h2>รายการล่าสุด</h2><strong>รวม ฿ {money(total)}</strong></div>
    {entries.length ? <div className="table-scroll">
      <table>
        <thead><tr><th>วันและเวลา</th><th>จำนวนเงิน</th><th>เวลาจ่ายที่ได้รับ</th></tr></thead>
        <tbody>{entries.map((entry, index) => <tr key={entry.id+'-'+index}>
          <td>{new Date(entry.time).toLocaleString('th-TH', {timeZone:'Asia/Bangkok'})}</td>
          <td>฿ {money(entry.amount)}</td>
          <td>{entry.seconds} วินาที</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="empty">ยังไม่มีรายการ ลองหยอดเหรียญในหน้าภาพรวมระบบ</p>}
  </section>
}
