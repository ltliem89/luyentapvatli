import { verifyToken } from './_auth.js'

// Nhận tiến độ/nộp bài từ web học sinh.
// - Có SHEETS_WEBHOOK_URL (Apps Script của thầy): chuyển bài sang Sheets và
//   CHỈ báo sheetsConnected=true khi Apps Script trả biên nhận rõ ràng
//   { ok:true, receiptId, sheetsConnected:true }.
// - Chỉ có Vercel KV: máy chủ đã lưu nhưng thầy chưa thấy trên Sheets,
//   sheetsConnected=false để web không báo "thầy đã nhận" giả.
// - Chưa cấu hình nơi nhận: 503 để trình duyệt giữ hàng đợi + mã khôi phục.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  const auth = verifyToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  // Fail-closed: có nơi nhận bài mà thiếu xác thực máy chủ thì không chuyển tiếp,
  // tránh bất kỳ ai POST giả danh học sinh qua API.
  if ((process.env.SHEETS_WEBHOOK_URL || process.env.KV_REST_API_URL) && !process.env.AUTH_SECRET) {
    return res.status(503).json({ error: 'auth_not_configured', sheetsConnected: false })
  }
  if (process.env.AUTH_SECRET && !auth) return res.status(401).json({ error: 'unauthorized' })
  const entry = req.body || {}
  const idempotencyKey = req.headers['idempotency-key'] || entry.id
  if (!idempotencyKey || !entry.key) return res.status(400).json({ error: 'missing_idempotency_key' })
  if (auth && auth.role !== 'teacher') {
    const authId = String(auth.sub).trim().toLowerCase()
    const entryId = String(entry.studentId || '').trim().toLowerCase()
    if (!String(entry.key).toLowerCase().startsWith(`${authId}::`) || (entryId && entryId !== authId)) {
      return res.status(403).json({ error: 'student_mismatch' })
    }
  }
  if (entry.type === 'submit' && !entry.submissionId) {
    return res.status(400).json({ error: 'missing_submission_id' })
  }

  const kvUrl = process.env.KV_REST_API_URL
  const kvToken = process.env.KV_REST_API_TOKEN
  const webhook = process.env.SHEETS_WEBHOOK_URL
  const kvReady = Boolean(kvUrl && kvToken)
  if (!kvReady && !webhook) {
    return res.status(503).json({ error: 'storage_not_configured', sheetsConnected: false })
  }

  let serverStored = false
  let receipt = null
  try {
    if (kvReady) {
      const r = await fetch(`${kvUrl}/set/${encodeURIComponent(`progress:${idempotencyKey}`)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${kvToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: AbortSignal.timeout(8000),
      })
      if (!r.ok) return res.status(502).json({ error: 'kv_failed', sheetsConnected: false })
      serverStored = true
    }
    if (webhook) {
      const r = await fetch(webhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          ...entry,
          token: process.env.SHEETS_WEBHOOK_TOKEN || entry.token || '',
        }),
        signal: AbortSignal.timeout(15000),
      })
      const data = await r.json().catch(() => ({}))
      if (!r.ok || data.ok !== true || !data.receiptId || data.sheetsConnected !== true) {
        return res.status(502).json({
          error: 'sheets_webhook_failed',
          sheetsConnected: false,
          serverStored,
          detail: data.error || `http_${r.status}`,
        })
      }
      receipt = data
      serverStored = true
    }
  } catch {
    return res.status(502).json({ error: 'storage_unreachable', sheetsConnected: false, serverStored })
  }

  return res.status(200).json({
    ok: true,
    idempotencyKey,
    receiptId: receipt?.receiptId || '',
    sheetsConnected: Boolean(receipt),
    teacherReceivedAt: receipt?.teacherReceivedAt || '',
    duplicate: Boolean(receipt?.duplicate),
    score: receipt?.score,
    total: receipt?.total,
    serverStored,
  })
}
