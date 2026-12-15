import assert from 'node:assert/strict'

process.env.SHEETS_WEBHOOK_URL = 'https://example.invalid/apps-script'
process.env.AUTH_SECRET = 'test-secret-for-receipt-test'
delete process.env.KV_REST_API_URL
delete process.env.KV_REST_API_TOKEN
const { signToken } = await import('../api/_auth.js')
const { default: handler } = await import('../api/progress-sync.js')

function mockRes() {
  return {
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}
const entry = {
  id: 'submit:test-1', key: 'demo123::VL10-CHK1-ONTAP-01', type: 'submit',
  submissionId: 'test-1', payload: { answers: {} },
}
const req = { method: 'POST', headers: { 'idempotency-key': entry.id, authorization: `Bearer ${signToken({ sub: 'demo123', role: 'student' })}` }, body: entry }

// Webhook trả HTTP 200 nhưng không có biên nhận -> không được báo Sheets đã nhận.
globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ ok: true }) })
let res = mockRes()
await handler(req, res)
assert.equal(res.statusCode, 502)
assert.equal(res.body.sheetsConnected, false)

// Biên nhận đầy đủ -> mới báo thầy/Sheets đã nhận, chống trùng giữ nguyên receipt.
globalThis.fetch = async () => ({
  ok: true, status: 200,
  json: async () => ({ ok: true, receiptId: 'WEB-test-1', sheetsConnected: true, duplicate: true, score: 43, total: 43 }),
})
res = mockRes()
await handler(req, res)
assert.equal(res.statusCode, 200)
assert.equal(res.body.sheetsConnected, true)
assert.equal(res.body.receiptId, 'WEB-test-1')
assert.equal(res.body.duplicate, true)
console.log('api receipt: no-receipt rejected, full receipt accepted — passed')
