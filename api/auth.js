import { accounts, hashPassword, signToken } from './_auth.js'
// Xác thực phía máy chủ. STUDENT_ACCOUNTS_JSON: [{"id":"...","name":"...","salt":"...","passwordHash":"sha256(salt:password)"}]
// Không đặt mật khẩu thật trong repo. Chưa cấu hình -> 503, client chỉ dùng tài khoản mẫu/demo.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  const list = accounts()
  if (!list.length || !process.env.AUTH_SECRET) return res.status(503).json({ error: 'auth_not_configured' })
  const { id = '', password = '' } = req.body || {}
  const account = list.find((a) => String(a.id).toLowerCase() === String(id).trim().toLowerCase())
  if (!account || hashPassword(String(password), account.salt || '') !== account.passwordHash)
    return res.status(401).json({ error: 'invalid_credentials' })
  return res.status(200).json({ token: signToken({ sub: account.id, name: account.name }), name: account.name, id: account.id })
}
