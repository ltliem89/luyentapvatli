import { accounts, hashPassword, signToken, verifyToken } from './_auth.js'
// Xác thực phía máy chủ cho học sinh và giáo viên.
// Học sinh: STUDENT_ACCOUNTS_JSON=[{"id":"...","name":"...","salt":"...","passwordHash":"sha256(salt:password)"}]
// Giáo viên: TEACHER_ID (mặc định liemlt2) + TEACHER_SALT + TEACHER_PASSWORD_HASH=sha256(salt:password)
// Không đặt mật khẩu thật trong repo. Chưa cấu hình phần nào -> phần đó trả 503,
// client chỉ dùng tài khoản mẫu/demo đúng mật khẩu và nói rõ, không cho mật khẩu bất kỳ.
const teacherId = () => (process.env.TEACHER_ID || 'liemlt2').trim().toLowerCase()
export default async function handler(req, res) {
  // Kiểm tra lại mã khi khôi phục phiên: chỉ mã máy chủ ký, còn hạn, đúng quyền mới qua.
  if (req.method === 'GET') {
    if (!process.env.AUTH_SECRET) return res.status(503).json({ error: 'auth_not_configured' })
    const auth = verifyToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
    if (!auth) return res.status(401).json({ error: 'unauthorized' })
    return res.status(200).json({ id: auth.sub, name: auth.name, role: auth.role || 'student' })
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  if (!process.env.AUTH_SECRET) return res.status(503).json({ error: 'auth_not_configured' })
  const { id = '', password = '' } = req.body || {}
  const loginId = String(id).replace(/\s+/g, '').toLowerCase()
  if (loginId === teacherId()) {
    if (!process.env.TEACHER_PASSWORD_HASH) return res.status(503).json({ error: 'teacher_auth_not_configured' })
    if (hashPassword(String(password), process.env.TEACHER_SALT || '') !== process.env.TEACHER_PASSWORD_HASH)
      return res.status(401).json({ error: 'invalid_credentials' })
    const name = process.env.TEACHER_NAME || teacherId()
    return res.status(200).json({
      token: signToken({ sub: teacherId(), name, role: 'teacher' }),
      name, id: teacherId(), role: 'teacher',
    })
  }
  const list = accounts()
  if (!list.length) return res.status(503).json({ error: 'auth_not_configured' })
  const account = list.find((a) => String(a.id).replace(/\s+/g, '').toLowerCase() === loginId)
  if (!account || hashPassword(String(password), account.salt || '') !== account.passwordHash)
    return res.status(401).json({ error: 'invalid_credentials' })
  return res.status(200).json({
    token: signToken({ sub: account.id, name: account.name, role: 'student' }),
    name: account.name, id: account.id, role: 'student',
  })
}
