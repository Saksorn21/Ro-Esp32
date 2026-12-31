import { Icon } from './Icons'
import { Status } from './Status'
import { RoControl } from './RoControl'
import type { RoSystem } from '../hooks/useRoSystem'

export function EquipmentPanel({system}: {system: RoSystem}) {
  const {sim, settings, light, saveRoSettings} = system
  return <section className="card">
    <div className="card-heading">
      <div><span className="eyebrow">EQUIPMENT</span><h2>สถานะอุปกรณ์</h2></div>
      <Icon name="power" size={20}/>
    </div>
    <div className="equipment-row">
      <span className="row-icon"><Icon name="pump"/></span>
      <div><strong>ปั๊มจ่ายน้ำ</strong><small>220 VAC</small></div>
      <Status on={sim.dispensing} label={sim.dispensing ? 'ทำงาน' : 'หยุด'}/>
    </div>
    <RoControl settings={settings} sim={sim} onSave={saveRoSettings}/>
    <div className="equipment-row">
      <span className="row-icon"><Icon name="bulb"/></span>
      <div><strong>ไฟตู้</strong><small>{settings.lightMode === 'auto' ? 'ตามตารางเวลา' : 'ควบคุมด้วยมือ'}</small></div>
      <Status on={light} label={light ? 'เปิด' : 'ปิด'}/>
    </div>
  </section>
}
