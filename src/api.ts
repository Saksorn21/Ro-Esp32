export async function api<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch('/api/v1' + path, {
    method, signal, cache: 'no-store',
    headers: body ? {'Content-Type':'application/json'} : {},
    body: JSON.stringify(body),
  }).catch(() => { throw Error('เชื่อมต่อ API ไม่ได้') })
  if (response.status === 401 && path !== '/auth/login') window.dispatchEvent(new Event('ro-expired'))
  if (!response.ok) {
    const messages: Record<number,string> = {
      400:'กรุณาตรวจสอบค่าที่กรอก', 401:'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
      403:'ไม่มีสิทธิ์ดำเนินการ', 409:'การตั้งค่ามีการเปลี่ยนแปลง กรุณาโหลดใหม่',
      429:'ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอ 5 นาที',
    }
    throw Error(messages[response.status] ?? 'ติดต่อเซิร์ฟเวอร์ไม่สำเร็จ')
  }
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('ตรวจสอบการเชื่อมต่อ API')
  return response.json()
}
