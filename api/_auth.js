import crypto from 'node:crypto'
export const accounts = () => { try { return JSON.parse(process.env.STUDENT_ACCOUNTS_JSON || '[]') } catch { return [] } }
export const hashPassword = (password, salt='') => crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex')
export function signToken(payload) {
  const secret = process.env.AUTH_SECRET || ''
  if (!secret) return ''
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 3*60*60*1000 })).toString('base64url')
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url')
  return `${body}.${sig}`
}
export function verifyToken(token) {
  const secret = process.env.AUTH_SECRET || ''
  if (!secret || !token?.includes('.')) return null
  const [body, sig] = token.split('.')
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url')
  const sigBuf = Buffer.from(sig), expectedBuf = Buffer.from(expected)
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString())
    return payload.exp > Date.now() ? payload : null
  } catch { return null }
}
