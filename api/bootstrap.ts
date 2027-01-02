import { writeFileSync } from 'node:fs'
import { digest, passwordHash, token } from './auth.ts'

export const initial = {
  pricing: {seconds: {1:10, 2:20, 5:50}, flowLpm:2},
  ro: {mode:'threshold', startPercent:30, stopPercent:95, delaySeconds:10},
  lighting: {mode:'auto', on:'18:00', off:'06:00'},
  display: {name:'RO Water', language:'th', theme:'ocean', brightness:80,
    nightBrightness:30, sleepSeconds:60, showCredit:true, showRemainingTime:true,
    showVolume:true, showRoStatus:false, showQrCode:false, animation:true,
    welcomeText:'ยินดีต้อนรับ', finishText:'ขอบคุณที่ใช้บริการ', contactPhone:''},
  notifications: {lineEnabled:false, dailyReport:false, dailyReportTime:'00:05',
    weeklyReport:false, monthlyReport:false, offlineTimeoutSeconds:120, repeatAlertMinutes:30}
}

export async function seed(password: string, secret: string) {
  if (password.length < 12 || password.length > 256) throw Error('Use 12–256 characters')
  return `INSERT INTO users VALUES ('owner','admin','${await passwordHash(password)}');
INSERT INTO machines VALUES ('RO-001','RO Water','${await digest(secret)}',NULL);
INSERT INTO members VALUES ('RO-001','owner','owner');
INSERT INTO machine_settings VALUES ('RO-001',1,'${JSON.stringify(initial)}',unixepoch(),NULL,NULL);`
}

if (import.meta.main) {
  const secret = token()
  const sql = await seed(process.env.RO_ADMIN_PASSWORD ?? '', secret)
  const options = {flag:'wx',mode:0o600}
  writeFileSync(new URL('device-token.txt', import.meta.url), secret, options)
  writeFileSync(new URL('bootstrap.sql', import.meta.url), sql, options)
}
