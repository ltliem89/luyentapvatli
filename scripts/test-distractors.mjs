import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
execFileSync('./node_modules/.bin/esbuild', ['src/data.ts','--bundle','--format=esm','--outfile=/tmp/ltvl-data-test.mjs'], {stdio:'inherit'})
const data = await import('/tmp/ltvl-data-test.mjs')
const items = data.questions.flatMap(q => q.items)
assert.equal(data.questions.length, 14)
assert.equal(items.length, 44)
assert.equal(items.filter(i => i.kind !== 'text').length, 43)
assert.equal(data.totalItems, 44)
assert.equal(data.totalGraded, 43)
assert.equal(data.classRoster.length, 32)
for (const item of items) {
  assert.ok(item.options?.length, `${item.id} missing options`)
  assert.equal(new Set(item.options).size, item.options.length, `${item.id} duplicate options`)
  assert.ok(item.options.includes(item.answer), `${item.id} answer missing`)
  assert.equal(item.options.filter(o => o === item.answer).length, 1, `${item.id} answer duplicated`)
  if (item.kind === 'truefalse') assert.deepEqual(item.options, ['Đúng','Sai'])
  else assert.ok(item.options.length >= 5 && item.options.length <= 8, `${item.id} has ${item.options.length} options`)
}
const conclusion = items.find(i => i.id === data.conclusionItemId)
assert.equal(conclusion.id, '14c')
assert.equal(conclusion.kind, 'text')
assert.equal(conclusion.options.length, 6)
console.log('distractors: 14 questions, 44 items, 43 graded, high-distractor options, roster 32 — passed')
