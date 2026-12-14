import { verifyToken } from './_auth.js'
// Nhận tiến độ/nộp bài. Lưu bền vững khi có Vercel KV (KV_REST_API_URL/KV_REST_API_TOKEN);
// chuyển tiếp Sheets khi có SHEETS_WEBHOOK_URL. Chưa cấu hình lưu trữ -> 503 để client giữ hàng đợi, không báo đồng bộ giả.
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  const auth = verifyToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  if (process.env.AUTH_SECRET && !auth) return res.status(401).json({ error: 'unauthorized' })
  const entry = req.body || {}
  const idempotencyKey = req.headers['idempotency-key'] || entry.id
  if (!idempotencyKey || !entry.key) return res.status(400).json({ error: 'missing_idempotency_key' })
  if (auth && !String(entry.key).toLowerCase().startsWith(`${String(auth.sub).toLowerCase()}::`))
    return res.status(403).json({ error: 'student_mismatch' })
  const kvUrl = process.env.KV_REST_API_URL, kvToken = process.env.KV_REST_API_TOKEN
  const webhook = process.env.SHEETS_WEBHOOK_URL
  const kvReady = Boolean(kvUrl && kvToken)
  if (!kvReady && !webhook) return res.status(503).json({ error: 'storage_not_configured', sheetsConnected: false })
  try {
  if (kvReady) {
    const r = await fetch(`${kvUrl}/set/${encodeURIComponent(`progress:${idempotencyKey}`)}`, {
      method: 'POST', headers: { Authorization: `Bearer ${kvToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(entry), signal: AbortSignal.timeout(8000),
    })
    if (!r.ok) return res.status(502).json({ error: 'kv_failed' })
  }
  if (webhook) {
    const r = await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey }, body: JSON.stringify(entry), signal: AbortSignal.timeout(8000) })
    if (!r.ok) return res.status(502).json({ error: 'sheets_webhook_failed' })
  }
  } catch {
    return res.status(502).json({ error: 'storage_unreachable', sheetsConnected: false })
  }
  return res.status(200).json({ ok: true, idempotencyKey, sheetsConnected: Boolean(webhook), serverStored: kvReady })
}
