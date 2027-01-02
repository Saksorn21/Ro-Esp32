# RO API • Phase 2

ใช้ Node 26 และ pnpm แยกแพ็กเกจ API จาก Vite เรียกจากโฟลเดอร์ api

```powershell
pnpm.cmd install
pnpm.cmd check
pnpm.cmd test
pnpm.cmd migrate
```

สำหรับฐานข้อมูล **local ใหม่เท่านั้น** ให้สร้างบัญชี admin ของ RO-001 ด้วยรหัส 12–256 ตัวอักษรใน PowerShell 7

```powershell
$env:RO_ADMIN_PASSWORD = Read-Host 'Admin password' -MaskInput
try { pnpm.cmd bootstrap } finally { Remove-Item Env:RO_ADMIN_PASSWORD }
pnpm.cmd exec wrangler d1 execute ro-water --local --file=bootstrap.sql
pnpm.cmd dev
```

bootstrap.sql มี hash ของรหัสผ่านและโทเคน ส่วน device-token.txt มี Bearer token จริง เก็บไว้เป็นความลับ สคริปต์ไม่เขียนทับไฟล์เดิม แยกข้อมูลทดสอบจากเครื่องจริงเสมอ ไม่มีรหัสเริ่มต้นจาก React

## การเรียก API

ใช้ origin เดียวกับเว็บผ่าน proxy ที่ /api/v1 โดยรักษา Host และ Origin เดิม ล็อกอินด้วย POST /api/v1/auth/login ส่ง JSON username และ password เบราว์เซอร์เก็บ cookie ro_session อายุ 8 ชั่วโมง เว็บต้องใช้ HTTPS ในระบบจริง ทุกคำขอเขียนข้อมูลของเว็บต้องแนบ Origin ตรงกับปลายทาง ส่วน ESP32 ส่ง Authorization แบบ Bearer ตาม [สัญญา API](../API.md)

- รองรับ 31 operations ส่วน LINE webhook และ pair ส่ง 501 จนถึง Phase 6
- ช่วง custom ไม่เกิน 366 วัน ขนาด body ไม่เกิน 64 KiB รายการเรียงตามลำดับบันทึกล่าสุด ส่ง nextCursor กลับเป็น cursor
- Login จำกัด 10 ครั้งต่อ IP ใน 5 นาที ล้างเมื่อสำเร็จ ตรวจเวลาออนไลน์เมื่อเรียก status ยังไม่มีงานส่งแจ้งเตือนเบื้องหลัง
- ทดสอบจากรากโปรเจกต์ด้วย node --test tests/*.test.mjs ใช้ Fetch Request และ SQLite ชั่วคราว ไม่ต้องมีบัญชี Cloudflare
- ก่อนใช้งานบน Cloudflare ต้องใส่ D1 database_id จริงแทนค่าตัวอย่างใน wrangler.toml ทดสอบบน Wrangler รวมถึง CPU ของการล็อกอินและข้อจำกัด D1 ก่อน deploy การทดสอบด้วย Node ไม่ครอบคลุม Hono หรือ runtime ของ Workers
