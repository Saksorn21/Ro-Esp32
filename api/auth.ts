const encoder = new TextEncoder()
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
export const token = () => hex(crypto.getRandomValues(new Uint8Array(32)))
export const digest = async (s: string) =>
  hex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s))))

// Split PBKDF2 into chained passes to stay within Workers' per-call iteration limit.
export async function passwordHash(password: string, salt = token()) {
  let input: Uint8Array<ArrayBuffer> = encoder.encode(password)
  for (let i = 0; i < 6; i++) {
    const key = await crypto.subtle.importKey('raw', input, 'PBKDF2', false, ['deriveBits'])
    input = new Uint8Array(await crypto.subtle.deriveBits({
      name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt + ':' + i), iterations: 100000
    }, key, 256))
  }
  return ['v1', salt, hex(input)].join('$')
}

export async function verify(password: string, stored?: string) {
  const computed = await passwordHash(password, stored?.split('$')[1])
  if (!stored || computed.length !== stored.length) return false
  let diff = 0
  for (let i = 0; i < computed.length; i++) diff |= computed.charCodeAt(i) ^ stored.charCodeAt(i)
  return diff === 0
}
