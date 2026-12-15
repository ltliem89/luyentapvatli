import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
execFileSync(join(root, 'node_modules/.bin/esbuild'), [
  join(root, 'src/data.ts'), '--bundle', '--format=esm',
  '--outfile=/tmp/ltvl-data-bundle.mjs',
], { stdio: 'inherit' })
const data = await import('/tmp/ltvl-data-bundle.mjs')
const key = {}
for (const question of data.questions) {
  for (const item of question.items) {
    if (item.kind === 'text') continue
    key[item.id] = {
      answer: item.answer, accept: item.accept ?? [], options: item.options ?? [],
      questionId: question.id, part: question.part,
    }
  }
}
if (Object.keys(key).length !== 43) throw new Error(`Expected 43 graded items, got ${Object.keys(key).length}`)
const recognition = readFileSync(join(root, 'src/answerRecognition.js'), 'utf8')
  .replace(/^export /gm, '')
const backend = readFileSync(join(root, 'apps-script/backend.gs'), 'utf8')
const generated = [
  '// TỆP SINH TỰ ĐỘNG bởi scripts/build-apps-script.mjs — không sửa tay.',
  '// Dán toàn bộ tệp này vào Apps Script rồi triển khai Web app.',
  recognition,
  `var ANSWER_KEY = ${JSON.stringify(key)};`,
  backend,
].join('\n')
writeFileSync(join(root, 'apps-script/Code.gs'), generated)
console.log(`apps-script/Code.gs generated with ${Object.keys(key).length} graded items`)
