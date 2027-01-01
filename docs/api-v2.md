# RO API v2

Base path: `/api/v2`, JSON UTF-8. ข้อมูลสถานะและการตั้งค่ามาจาก API โดยตรงในโหมด API. ไม่ส่ง password ใน snapshot. ทุก endpoint ยกเว้น login ต้องใช้ `Authorization: Bearer <token>` และ session หมดอายุ 8 ชั่วโมง. Firmware bench มี session เดียว; login ใหม่จะแทน session เก่า. ไคลเอนต์เก็บ token ในหน่วยความจำ (reload ต้อง login ใหม่)

| Method | Path | Request | Response |
|---|---|---|---|
| POST | /login | `{"password":"…","now":1798722000000}` (now ไม่บังคับ; epoch ms ใช้ใน bench) | token, expiresIn |
| POST | /logout | `{}` | ok |
| GET | /snapshot | — | Snapshot |
| PUT | /settings | DeviceSettings ทั้งชุด | Snapshot |
| POST | /commands | Command | Snapshot |

## Commands

- `{"action":"coin","amount":1}` — 1, 2, 5 บาท (bench only)
- `{"action":"level","liters":150}` — 0–200 (bench only)
- `{"action":"start"}`, `{"action":"pause"}`, `{"action":"cancel"}` — bench; สถานะพร้อมจ่าย/เครดิต/ระดับน้ำต้องผ่านเงื่อนไขอุปกรณ์

ไม่อนุญาต simulated coin/level ใน firmware live และให้ปิด remote dispense จนกว่าจะกำหนดสิทธิ์และเงื่อนไขความปลอดภัย. คำสั่งเป็น atomic ภายใน controller; ไม่มี retry อัตโนมัติเมื่อ timeout ให้ GET snapshot เพื่อทราบผลก่อนกดซ้ำ.

## ตัวอย่าง Snapshot

```json
{
  "apiVersion": 2,
  "deviceMode": "bench",
  "simulationAllowed": true,
  "remoteDispenseAllowed": true,
  "now": 1798722000000,
  "light": false,
  "settings": {
    "seconds": {"1": 10, "2": 20, "5": 50},
    "flow": 2,
    "on": "18:00",
    "off": "06:00",
    "lightMode": "auto",
    "roMode": "threshold",
    "roDelaySeconds": 10,
    "roStartPercent": 30
  },
  "sim": {
    "liters": 150,
    "ro": false,
    "roDelay": null,
    "credit": 0,
    "queued": 0,
    "remaining": 0,
    "dispensing": false,
    "roundId": null
  },
  "entries": []
}
```

- sim: ชื่อสัญญาสืบจาก v1; ใน live เป็นสถานะที่อุปกรณ์อ่านจริง. `liters` ลิตร, `credit` บาท, `queued`/ `remaining`/ `roDelay` วินาที. `roDelay:null` = ไม่ได้หน่วง. `roundId:null` = ไม่มีรอบ.
- entries: `{id,time,amount,seconds,roundId,status}`; time เป็น Unix epoch milliseconds, status เป็น `accepted`, `interrupted`, `completed`, `cancelled` หรือ `legacy` (ข้อมูลเดิมไม่ทราบผล).
- รายได้คือเงินที่รับ ไม่ใช่จำนวนรอบที่จ่ายสำเร็จ การยกเลิกไม่ใช่การคืนเงิน
- ค่าจำลอง 20 L/190 L ไม่ใช่ค่าที่รับรองของตู้น้ำจริง
- 400 คำขอผิด/ไม่พร้อม, 401 ไม่ผ่าน auth, 404 endpoint ไม่พบ, 429 login ถี่เกิน. Error: `{"error":"ข้อความ"}`
- Firmware bench ปัจจุบันไม่มี hardware outputs, เก็บข้อมูลใน RAM. Node mock รันต่อแม้ปิดเว็บ. Local browser mode จงใจหยุดรอบเมื่อออกจากระบบ/refresh.

## PowerShell ตัวอย่าง (bench เท่านั้น)

```powershell
$base = "http://127.0.0.1:8787/api/v2" # เปลี่ยนเป็น IP บอร์ดสำหรับ bench firmware
$auth = Invoke-RestMethod -Method Post -Uri "$base/login" -ContentType "application/json" -Body (@{password=$env:RO_API_PASSWORD;now=[DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()} | ConvertTo-Json)
$headers = @{Authorization="Bearer $($auth.token)"}
Invoke-RestMethod -Uri "$base/snapshot" -Headers $headers
Invoke-RestMethod -Method Post -Uri "$base/commands" -Headers $headers -ContentType "application/json" -Body '{"action":"coin","amount":5}'
Invoke-RestMethod -Method Post -Uri "$base/logout" -Headers $headers -ContentType "application/json" -Body '{}'
```

ใช้เฉพาะวงทดสอบส่วนตัว; HTTP ไม่เข้ารหัส และห้ามต่ออินเทอร์เน็ตสาธารณะ. ก่อน live ต้องใช้ TLS หรือเครือข่ายที่แยกพร้อมกลไกความปลอดภัย, การเก็บเงินแบบทนไฟดับ, เซนเซอร์จริง และการรับรองวงจร.
