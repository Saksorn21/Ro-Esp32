import { useEffect, useState, type FormEvent } from 'react'
import { api } from './api'
import { AppLayout } from './components/AppLayout'
import { Login } from './components/Login'
import { Tank } from './components/Tank'
import { PriceSettings } from './components/PriceSettings'
import { LightingSettings } from './components/LightingSettings'
import { RoControl } from './components/RoControl'
import { PaymentHistory } from './components/PaymentHistory'
import { PageHeading } from './components/PageHeading'
import { navigation } from './config'
import type { Page, Settings } from './types'

type Machine = {id:string; name:string; role:string}
type Config = {
  version:number; appliedVersion:number|null; rejection:string|null
  pricing:{seconds:Settings['seconds']; flowLpm:number}
  lighting:{mode:Settings['lightMode']; on:string; off:string}
  ro:{mode:Settings['roMode']; startPercent:number; stopPercent:number; delaySeconds:number}
}
type Overview = {
  today:{totals:{revenueBaht:number}}
  status:{online:boolean; telemetry:null | {
    timestamp:string; tank:{currentLiters:number|null; capacityLiters:number}
    pumps:{ro:{running:boolean}; dispense:{running:boolean}}
    lighting:{enabled:boolean}; payment:{creditBaht:number; remainingSeconds:number}
  }}
}
type Transactions = {items:{occurredAt:string; amountBaht:number; grantedSeconds:number}[]; nextCursor:string|null}

export function LiveApp() {
  const [machines, setMachines] = useState<Machine[] | null>()
  const [selected, select] = useState('')
  const [error, setError] = useState('')
  const [page, navigate] = useState<Page>('overview')
  const machine = machines?.find(m => m.id === selected) ?? machines?.[0]

  useEffect(() => {
    const controller = new AbortController()
    function reset() {
      setMachines(null)
      select('')
      navigate('overview')
      setError('')
    }
    window.addEventListener('ro-expired', reset)
    api<Machine[]>('/machines','GET',undefined,controller.signal)
      .then(data => { if (!controller.signal.aborted) setMachines(data) })
      .catch(err => { if (!controller.signal.aborted) { setError(err.message); setMachines(null) } })
    return () => {
      controller.abort()
      window.removeEventListener('ro-expired', reset)
    }
  }, [])

  async function logout() {
    try {
      await api('/auth/logout','POST')
      window.dispatchEvent(new Event('ro-expired'))
    } catch (err) { setError(String(err)) }
  }
  if (machines === undefined) return <p role="status">กำลังตรวจสอบบัญชี…</p>
  if (!machines) return <Login onLogin={async (username,password) => {
    await api('/auth/login','POST',{username,password})
    setMachines(await api<Machine[]>('/machines'))
    setError('')
  }}/>
  return <AppLayout machine={machine?.id || 'API'} system={{page,navigate,logout,notice:''}}>
    {error && <p role="alert">{error}</p>}
    {!machine ? <p>บัญชีนี้ยังไม่มีตู้ที่เข้าถึงได้</p> : <>
      <select aria-label="เลือกตู้" value={machine.id} onChange={e => select(e.target.value)}>
        {machines.map(m => <option key={m.id} value={m.id}>{m.name} · {m.id}</option>)}
      </select>
      <MachinePage key={JSON.stringify([machine.id,page])} page={page} machine={machine}/>
    </>}
  </AppLayout>
}

function MachinePage({machine,page}: {machine:Machine; page:Page}) {
  const base = '/machines/' + encodeURIComponent(machine.id)
  const [overview, setOverview] = useState<Overview>()
  const [config, setConfig] = useState<Config>()
  const [history, setHistory] = useState<Transactions>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const {signal} = controller
    const get = <T,>(path:string) => api<T>(base+path,'GET',undefined,signal)
    let timer:number
    async function refresh() {
      try {
        const data = await get<Overview>('/overview')
        if (!signal.aborted) setOverview(data)
      } catch {
        if (!signal.aborted) setOverview(undefined)
      } finally {
        if (!signal.aborted) timer = window.setTimeout(refresh,15000)
      }
    }
    if (page === 'history') {
      get<Transactions>('/transactions').then(setHistory).catch(err => setError(err.message))
    } else {
      get<Config>('/settings').then(setConfig).catch(err => setError(err.message))
      if (page !== 'prices') void refresh()
      // Keep the draft's version intact so a concurrent edit still returns 409.
      async function checkAck() {
        try {
          const latest = await get<Config>('/settings')
          if (!signal.aborted) setConfig(current => current?.version === latest.version ? latest : current)
        } finally {
          if (!signal.aborted) ackTimer = window.setTimeout(pollAck,15000)
        }
      }
      function pollAck() {
        void checkAck().catch(() => { /* Retry on the next poll. */ })
      }
      let ackTimer = window.setTimeout(pollAck,15000)
      signal.addEventListener('abort', () => window.clearTimeout(ackTimer), {once:true})
    }
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [base,page])

  async function save(section:string,value:unknown) {
    if (!config || busy) return
    setBusy(true)
    setSaved(false)
    setError('')
    try {
      setConfig(await api<Config>(base+'/settings/'+section,'PATCH',{expectedVersion:config.version,value}))
      setSaved(true)
    } catch (err) { setError(String(err)) }
    finally { setBusy(false) }
  }
  async function more() {
    if (!history?.nextCursor || busy) return
    setBusy(true)
    setError('')
    try {
      const next = await api<Transactions>(base+'/transactions?cursor='+encodeURIComponent(history.nextCursor))
      setHistory({...next,items:[...history.items,...next.items]})
    } catch (err) { setError(String(err)) }
    finally { setBusy(false) }
  }
  const entries = history?.items.map((t,id) => ({id,time:Date.parse(t.occurredAt),amount:t.amountBaht,seconds:t.grantedSeconds}))
  const t = overview?.status.telemetry
  const online = overview?.status.online
  const owner = machine.role === 'owner'
  return <>
    <PageHeading eyebrow={machine.role} title={navigation.find(n => n.id === page)!.label}
      description={page === 'history' ? 'ยอดรวมเฉพาะรายการที่โหลดแล้ว' : page === 'prices' ? 'เวลาจ่ายตามชนิดเหรียญ' :
        overview ? (online ? 'ออนไลน์' : 'ออฟไลน์') : 'ยังไม่ได้รับสถานะจาก API'}/>
    {error && <p role="alert">{error} <button onClick={() => location.reload()}>โหลดใหม่</button></p>}
    {saved && <p role="status">บันทึกบนเซิร์ฟเวอร์แล้ว</p>}
    {entries && <PaymentHistory entries={entries} total={entries.reduce((sum,e) => sum+e.amount,0)}/>}
    {history?.nextCursor && <button className="primary" disabled={busy} onClick={more}>โหลดเพิ่มเติม</button>}
    {page === 'overview' && overview && <div className="lower-grid">
      <section className="card form-card">
        <h2>รายได้วันนี้ ฿ {overview.today.totals.revenueBaht}</h2>
        {t && t.tank.currentLiters !== null ? <>
          <Tank liters={t.tank.currentLiters} capacity={t.tank.capacityLiters}/>
          <strong>{t.tank.currentLiters} / {t.tank.capacityLiters} ลิตร</strong>
        </> : <p>ยังไม่มีข้อมูลระดับน้ำ</p>}
      </section>
      <section className="card form-card"><h2>สถานะล่าสุด</h2>
        {t ? <>
          <p>{new Date(t.timestamp).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'})}</p>
          <p>ปั๊ม RO {t.pumps.ro.running ? 'ทำงาน' : 'หยุด'} · ปั๊มจ่ายน้ำ {t.pumps.dispense.running ? 'ทำงาน' : 'หยุด'}</p>
          <p>ไฟตู้ {t.lighting.enabled ? 'เปิด' : 'ปิด'}</p>
          <p>เครดิต {t.payment.creditBaht} บาท · เหลือ {t.payment.remainingSeconds} วินาที</p>
        </> : <p>ยังไม่มีข้อมูลจาก ESP32</p>}
      </section>
    </div>}
    {config && <>
      <p className="hint">การตั้งค่า v{config.version} · {config.rejection ? 'อุปกรณ์ปฏิเสธ '+config.rejection :
        config.appliedVersion === config.version ? 'อุปกรณ์ใช้ค่าแล้ว' : 'รออุปกรณ์ยืนยัน'} {!owner && '· อ่านอย่างเดียว'}</p>
      <fieldset style={{border:0,padding:0,minWidth:0}} disabled={!owner || busy}>
        <SettingsForm key={config.version} config={config} page={page} save={save} telemetry={online ? t : null}/>
      </fieldset>
    </>}
  </>
}

function SettingsForm({config,page,save,telemetry}: {
  config:Config; page:Page; save:(section:string,value:unknown)=>void; telemetry?:Overview['status']['telemetry']
}) {
  const {pricing,lighting,ro} = config
  const [draft,setDraft] = useState<Settings>({
    seconds:pricing.seconds,flow:pricing.flowLpm,on:lighting.on,off:lighting.off,lightMode:lighting.mode,
    roMode:ro.mode,roDelaySeconds:ro.delaySeconds,roStartPercent:ro.startPercent,password:'',
  })
  function saveSettings(event:FormEvent) {
    event.preventDefault()
    if (page === 'prices') save('pricing',{seconds:draft.seconds,flowLpm:draft.flow})
    else save('lighting',{mode:draft.lightMode,on:draft.on,off:draft.off})
  }
  const system = {draft,setDraft,saveSettings,light:telemetry?.lighting.enabled}
  if (page === 'prices') return <PriceSettings system={system}/>
  if (page === 'lighting') return <LightingSettings system={system}/>
  return <section className="card form-card">
    <RoControl settings={draft} sim={{ro:telemetry?.pumps.ro.running,roDelay:null}} stop={ro.stopPercent}
      onSave={v => save('ro',{...ro,mode:v.roMode,startPercent:v.roStartPercent,delaySeconds:v.roDelaySeconds})}/>
  </section>
}
