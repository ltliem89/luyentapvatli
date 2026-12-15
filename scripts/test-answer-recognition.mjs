import assert from 'node:assert/strict'
import {
  parseNumericCandidates, formatNumericPreview, isCorrectAnswer, matchChoiceOption,
} from '../src/answerRecognition.js'

const cases = [
  ['120', '120 m', true], ['120m', '120 m', true], [' 120 m ', '120 m', true],
  ['120,0', '120 m', true], ['120.0 m', '120 m', true],
  ['2,5', '2.5 m/s', true], ['2.5m/s', '2,5 m/s', true],
  ['2 000', '2000 N', true], ['2.000', '2000 N', true], ['2,000', '2000 N', true],
  ['1/2', '0,5', true], ['25/0,5', '50 N', true],
  ['25√3', '43,3 N', true], ['25*sqrt(3)', '43,3 N', true],
  ['43,30 N', '43,3 N', true], ['43.301', '25√3 N', true],
  ['80 m về phía đông', '80 m', true], ['-2,5 m/s²', '-2.5 m/s2', true],
  ['119', '120 m', false], ['43,8', '43,3 N', false], ['abc', '120 m', false],
]
for (const [given, answer, expected] of cases) {
  assert.equal(isCorrectAnswer(given, answer), expected, `${given} vs ${answer}`)
}
assert.deepEqual(parseNumericCandidates('2.000'), [2, 2000])
assert.equal(formatNumericPreview('43.30', 'N'), '43,3 N')
assert.equal(formatNumericPreview('25√3', 'N'), '43,30127019 N')
assert.equal(matchChoiceOption('43.30N', ['34,6 N', '43,3 N', '54,1 N'], '43,3 N'), '43,3 N')
assert.equal(matchChoiceOption('25√3', ['34,6 N', '43,3 N'], '43,3 N'), '43,3 N')
console.log(`answer recognition: ${cases.length + 5} checks passed`)
