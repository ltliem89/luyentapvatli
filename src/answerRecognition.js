// Nhận dạng đáp án số theo cách học sinh thường ghi.
// Chấp nhận: dấu phẩy/chấm thập phân, dấu ngăn nghìn, khoảng trắng,
// đơn vị dính hoặc rời, phân số, căn (√3, sqrt(3), 25√3), hướng đông/tây.
// Không dùng eval: tự phân tích biểu thức số học đơn giản.

const UNIT_PATTERN = /(m\/s2|m\/s|km\/h|n\/m|n|m|s)$/u
const DIRECTION_PATTERN = /(vềphíađông|phíađông|vềphíatây|phíatây|đông|tây)$/u

function stripUnitAndDirection(raw) {
  let value = String(raw ?? '').trim().toLowerCase()
    .replace(/[−–—]/g, '-')
    .replace(/²/g, '2').replace(/³/g, '3')
    .replace(/\s+/g, '')
  value = value.replace(DIRECTION_PATTERN, '')
  value = value.replace(UNIT_PATTERN, '')
  return value
}

// Một số thập phân đơn: trả về các cách hiểu (2.000 có thể là 2 hoặc 2000).
function decimalCandidates(body) {
  const sign = body.startsWith('-') ? -1 : 1
  const unsigned = body.replace(/^[+-]/, '')
  if (!/\d/.test(unsigned)) return []
  const candidates = new Set()
  const add = (text) => {
    const num = Number(text)
    if (Number.isFinite(num)) candidates.add(sign * num)
  }
  const hasDot = unsigned.includes('.')
  const hasComma = unsigned.includes(',')
  if (hasDot && hasComma) {
    const decimalSep = unsigned.lastIndexOf('.') > unsigned.lastIndexOf(',') ? '.' : ','
    const thousandSep = decimalSep === '.' ? ',' : '.'
    const parts = unsigned.split(decimalSep)
    if (parts.length !== 2) return []
    const wholeGroups = parts[0].split(thousandSep)
    if (wholeGroups.some((g, i) => !/^\d+$/.test(g) || (i > 0 && g.length !== 3))) return []
    if (!/^\d*$/.test(parts[1])) return []
    add(`${wholeGroups.join('')}.${parts[1] || '0'}`)
  } else if (hasDot || hasComma) {
    const sep = hasDot ? '.' : ','
    const parts = unsigned.split(sep)
    if (parts.some((g) => g !== '' && !/^\d+$/.test(g))) return []
    if (parts.length === 2) {
      add(`${parts[0] || '0'}.${parts[1] || '0'}`)
      if (parts[1].length === 3 && parts[0] && parts[0] !== '0') add(parts.join(''))
    } else if (parts[0] && parts.slice(1).every((g) => g.length === 3)) {
      add(parts.join(''))
    } else return []
  } else {
    if (!/^\d+$/.test(unsigned)) return []
    add(unsigned)
  }
  return [...candidates]
}

// Phân tích biểu thức: số, + - * / × ÷, ngoặc, √x, sqrt(x), nhân ngầm (25√3, 2(3+1)).
function evaluateNumericExpression(text) {
  const source = text.replace(/×/g, '*').replace(/÷/g, '/').replace(/:/g, '/')
  let pos = 0
  const peek = () => source[pos] ?? ''
  const parseNumber = () => {
    const match = source.slice(pos).match(/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)/)
    if (!match) throw new Error('number')
    pos += match[0].length
    const values = decimalCandidates(match[0])
    if (!values.length) throw new Error('number')
    return values[0]
  }
  const parsePrimary = () => {
    if (peek() === '(') {
      pos++
      const value = parseExpr()
      if (peek() !== ')') throw new Error('paren')
      pos++
      return value
    }
    if (source.startsWith('sqrt', pos)) {
      pos += 4
      return Math.sqrt(parsePrimary())
    }
    if (peek() === '√') {
      pos++
      return Math.sqrt(parsePrimary())
    }
    if (peek() === '-') { pos++; return -parsePrimary() }
    if (peek() === '+') { pos++; return parsePrimary() }
    return parseNumber()
  }
  const parseFactor = () => {
    let value = parsePrimary()
    // Nhân ngầm: 25√3, 2(1+2), (1+2)(3+4), 3sqrt(2)
    while (peek() === '(' || peek() === '√' || source.startsWith('sqrt', pos)) {
      value *= parsePrimary()
    }
    return value
  }
  const parseTerm = () => {
    let value = parseFactor()
    while (peek() === '*' || peek() === '/') {
      const op = source[pos++]
      const rhs = parseFactor()
      if (op === '/' && rhs === 0) throw new Error('div0')
      value = op === '*' ? value * rhs : value / rhs
    }
    return value
  }
  const parseExpr = () => {
    let value = parseTerm()
    while (peek() === '+' || peek() === '-') {
      const op = source[pos++]
      const rhs = parseTerm()
      value = op === '+' ? value + rhs : value - rhs
    }
    return value
  }
  const result = parseExpr()
  if (pos !== source.length || !Number.isFinite(result)) throw new Error('invalid')
  return result
}

export function parseNumericCandidates(raw) {
  const value = stripUnitAndDirection(raw)
  if (!value) return []
  // Số đơn giữ mọi cách hiểu dấu ngăn nghìn; biểu thức lấy cách hiểu thập phân.
  if (/^[+-]?[\d.,]+$/.test(value)) return decimalCandidates(value)
  try {
    return [evaluateNumericExpression(value)]
  } catch {
    return []
  }
}

export function numericAnswerState(raw) {
  const value = String(raw ?? '').trim()
  if (!value) return 'empty'
  if (/^[+-]?$/.test(value) || /^[+-]?(?:\d+[.,]?|[.,])$/.test(value)) return 'partial'
  return parseNumericCandidates(value).length ? 'valid' : 'invalid'
}

function formatValue(value) {
  if (Number.isInteger(value)) return String(value)
  const rounded = Number(value.toPrecision(10))
  return String(rounded).replace('.', ',')
}

export function formatNumericPreview(raw, unit = '') {
  const candidates = parseNumericCandidates(raw)
  if (!candidates.length) return ''
  const suffix = unit ? ` ${unit}` : ''
  if (candidates.length > 1) {
    return candidates.map((v) => `${formatValue(v)}${suffix}`).join(' hoặc ')
  }
  return `${formatValue(candidates[0])}${suffix}`
}

export function normalizeAnswerText(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function toleranceFor(expectedText, expectedValue) {
  const decimalPlaces = String(expectedText).match(/[.,](\d+)/)?.[1].length ?? 0
  const byDecimals = decimalPlaces ? 0.5 * 10 ** -decimalPlaces : 0
  // Làm tròn hợp lý: 43,3 khớp 25√3; 43,30 khớp 43,3. Không nới quá mức.
  return Math.max(byDecimals, Math.abs(expectedValue) * 0.001, 1e-9)
}

export function isCorrectAnswer(given, answer, accept) {
  const g = normalizeAnswerText(given)
  if (!g) return false
  const expected = [answer, ...(accept ?? [])].filter(Boolean)
  if (expected.map(normalizeAnswerText).includes(g)) return true
  const givenNums = parseNumericCandidates(given)
  if (!givenNums.length) return false
  return expected.some((item) => {
    const expectedNums = parseNumericCandidates(item)
    return expectedNums.some((expectedNum) => givenNums.some((givenNum) =>
      Math.abs(givenNum - expectedNum) <= toleranceFor(item, expectedNum)))
  })
}

// Gắn đáp án ghi tự do về đúng lựa chọn để thống kê theo phương án.
export function matchChoiceOption(raw, options, answer, accept) {
  if (!raw || !options?.length) return ''
  const exact = options.find((opt) => normalizeAnswerText(opt) === normalizeAnswerText(raw))
  if (exact) return exact
  if (answer && isCorrectAnswer(raw, answer, accept)) {
    return options.find((opt) => normalizeAnswerText(opt) === normalizeAnswerText(answer)) ?? answer
  }
  return options.find((opt) => isCorrectAnswer(raw, opt)) ?? ''
}
