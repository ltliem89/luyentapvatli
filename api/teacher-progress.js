import { verifyToken } from './_auth.js'

// Bảng giáo viên lấy tiến độ/bài nộp từ Apps Script + Google Sheets.
// Bắt buộc đăng nhập giáo viên phía máy chủ (AUTH_SECRET + token role=teacher)
// và biến SHEETS_WEBHOOK_URL + TEACHER_TOKEN phía Vercel. Chưa cấu hình -> 503,
// web báo rõ bảng chỉ có dữ liệu trên máy giáo viên, không giả vờ đã đồng bộ.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'method' })
  if (!process.env.AUTH_SECRET || !process.env.SHEETS_WEBHOOK_URL || !process.env.TEACHER_TOKEN) {
    return res.status(503).json({ ok: false, error: 'teacher_sync_not_configured' })
  }
  const auth = verifyToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  if (!auth || auth.role !== 'teacher') return res.status(401).json({ ok: false, error: 'unauthorized' })
  try {
    const url = new URL(process.env.SHEETS_WEBHOOK_URL)
    url.searchParams.set('action', 'list')
    url.searchParams.set('token', process.env.TEACHER_TOKEN)
    const r = await fetch(url, { signal: AbortSignal.timeout(15000) })
    const data = await r.json().catch(() => ({}))
    if (!r.ok || data.ok !== true) {
      return res.status(502).json({ ok: false, error: 'sheets_list_failed', detail: data.error || `http_${r.status}` })
    }
    return res.status(200).json({
      ok: true,
      progress: Array.isArray(data.progress) ? data.progress : [],
      submissions: Array.isArray(data.submissions) ? data.submissions : [],
    })
  } catch {
    return res.status(502).json({ ok: false, error: 'sheets_unreachable' })
  }
}
