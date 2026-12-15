// TỆP SINH TỰ ĐỘNG bởi scripts/build-apps-script.mjs — không sửa tay.
// Dán toàn bộ tệp này vào Apps Script rồi triển khai Web app.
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

function parseNumericCandidates(raw) {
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

function numericAnswerState(raw) {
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

function formatNumericPreview(raw, unit = '') {
  const candidates = parseNumericCandidates(raw)
  if (!candidates.length) return ''
  const suffix = unit ? ` ${unit}` : ''
  if (candidates.length > 1) {
    return candidates.map((v) => `${formatValue(v)}${suffix}`).join(' hoặc ')
  }
  return `${formatValue(candidates[0])}${suffix}`
}

function normalizeAnswerText(s) {
  return String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function toleranceFor(expectedText, expectedValue) {
  const decimalPlaces = String(expectedText).match(/[.,](\d+)/)?.[1].length ?? 0
  const byDecimals = decimalPlaces ? 0.5 * 10 ** -decimalPlaces : 0
  // Làm tròn hợp lý: 43,3 khớp 25√3; 43,30 khớp 43,3. Không nới quá mức.
  return Math.max(byDecimals, Math.abs(expectedValue) * 0.001, 1e-9)
}

function isCorrectAnswer(given, answer, accept) {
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
function matchChoiceOption(raw, options, answer, accept) {
  if (!raw || !options?.length) return ''
  const exact = options.find((opt) => normalizeAnswerText(opt) === normalizeAnswerText(raw))
  if (exact) return exact
  if (answer && isCorrectAnswer(raw, answer, accept)) {
    return options.find((opt) => normalizeAnswerText(opt) === normalizeAnswerText(answer)) ?? answer
  }
  return options.find((opt) => isCorrectAnswer(raw, opt)) ?? ''
}

var ANSWER_KEY = {"1.1":{"answer":"c. Vận tốc sau thời gian t","accept":[],"options":["a. Trọng lượng của vật","b. Độ lớn lực ma sát trượt","c. Vận tốc sau thời gian t","d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","e. Độ lớn hợp lực F_hl của hai lực vuông góc","f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","h. Vận tốc trung bình"],"questionId":1,"part":"A. Nhận diện nhanh"},"1.2":{"answer":"d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","accept":[],"options":["a. Trọng lượng của vật","b. Độ lớn lực ma sát trượt","c. Vận tốc sau thời gian t","d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","e. Độ lớn hợp lực F_hl của hai lực vuông góc","f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","h. Vận tốc trung bình"],"questionId":1,"part":"A. Nhận diện nhanh"},"1.3":{"answer":"f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","accept":[],"options":["a. Trọng lượng của vật","b. Độ lớn lực ma sát trượt","c. Vận tốc sau thời gian t","d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","e. Độ lớn hợp lực F_hl của hai lực vuông góc","f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","h. Vận tốc trung bình"],"questionId":1,"part":"A. Nhận diện nhanh"},"1.4":{"answer":"g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","accept":[],"options":["a. Trọng lượng của vật","b. Độ lớn lực ma sát trượt","c. Vận tốc sau thời gian t","d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","e. Độ lớn hợp lực F_hl của hai lực vuông góc","f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","h. Vận tốc trung bình"],"questionId":1,"part":"A. Nhận diện nhanh"},"1.5":{"answer":"b. Độ lớn lực ma sát trượt","accept":[],"options":["a. Trọng lượng của vật","b. Độ lớn lực ma sát trượt","c. Vận tốc sau thời gian t","d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","e. Độ lớn hợp lực F_hl của hai lực vuông góc","f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","h. Vận tốc trung bình"],"questionId":1,"part":"A. Nhận diện nhanh"},"1.6":{"answer":"e. Độ lớn hợp lực F_hl của hai lực vuông góc","accept":[],"options":["a. Trọng lượng của vật","b. Độ lớn lực ma sát trượt","c. Vận tốc sau thời gian t","d. Độ dịch chuyển d sau thời gian t (chỉ khi chuyển động thẳng không đổi chiều thì |d| = s, với s là quãng đường)","e. Độ lớn hợp lực F_hl của hai lực vuông góc","f. Độ dịch chuyển d khi biết v, v₀, a (không biết t)","g. Độ lớn hợp lực ΣF = F_hl gây gia tốc a cho vật khối lượng m","h. Vận tốc trung bình"],"questionId":1,"part":"A. Nhận diện nhanh"},"2.1":{"answer":"c. Định luật I Newton (quán tính)","accept":[],"options":["a. Định luật III Newton","b. Điều kiện cân bằng: hợp lực ΣF = F_hl bằng vectơ-không","c. Định luật I Newton (quán tính)","d. Định luật II Newton","e. Khối lượng đặc trưng cho mức quán tính"],"questionId":2,"part":"A. Nhận diện nhanh"},"2.2":{"answer":"d. Định luật II Newton","accept":[],"options":["a. Định luật III Newton","b. Điều kiện cân bằng: hợp lực ΣF = F_hl bằng vectơ-không","c. Định luật I Newton (quán tính)","d. Định luật II Newton","e. Khối lượng đặc trưng cho mức quán tính"],"questionId":2,"part":"A. Nhận diện nhanh"},"2.3":{"answer":"a. Định luật III Newton","accept":[],"options":["a. Định luật III Newton","b. Điều kiện cân bằng: hợp lực ΣF = F_hl bằng vectơ-không","c. Định luật I Newton (quán tính)","d. Định luật II Newton","e. Khối lượng đặc trưng cho mức quán tính"],"questionId":2,"part":"A. Nhận diện nhanh"},"2.4":{"answer":"b. Điều kiện cân bằng: hợp lực ΣF = F_hl bằng vectơ-không","accept":[],"options":["a. Định luật III Newton","b. Điều kiện cân bằng: hợp lực ΣF = F_hl bằng vectơ-không","c. Định luật I Newton (quán tính)","d. Định luật II Newton","e. Khối lượng đặc trưng cho mức quán tính"],"questionId":2,"part":"A. Nhận diện nhanh"},"3a":{"answer":"mốc thời gian","accept":[],"options":["lực tác dụng lên vật","quãng đường đi được","tốc độ của vật","vận tốc ban đầu của vật","gia tốc của vật","mốc thời gian"],"questionId":3,"part":"B. Lý thuyết cốt lõi"},"3b":{"answer":"vô hướng / không âm / vectơ","accept":[],"options":["vô hướng / không âm / vectơ","vectơ / không âm / vô hướng","vectơ / không âm / vectơ","vectơ / dương / vô hướng","vô hướng / luôn dương / vô hướng","vô hướng / âm / vectơ"],"questionId":3,"part":"B. Lý thuyết cốt lõi"},"3c":{"answer":"quãng đường / độ dịch chuyển","accept":[],"options":["quãng đường / quãng đường","thời gian / quãng đường","độ dịch chuyển / độ dịch chuyển","độ dịch chuyển / quãng đường","quãng đường / độ dịch chuyển","gia tốc / vận tốc"],"questionId":3,"part":"B. Lý thuyết cốt lõi"},"4a":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":4,"part":"B. Lý thuyết cốt lõi"},"4b":{"answer":"Sai","accept":[],"options":["Đúng","Sai"],"questionId":4,"part":"B. Lý thuyết cốt lõi"},"4c":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":4,"part":"B. Lý thuyết cốt lõi"},"4d":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":4,"part":"B. Lý thuyết cốt lõi"},"5a":{"answer":"3 m/s","accept":[],"options":["2 m/s","2,5 m/s","3 m/s","4,8 m/s","6 m/s","8 m/s"],"questionId":5,"part":"C. Bài tập cốt lõi sát đề"},"5b":{"answer":"2 m/s","accept":[],"options":["3 m/s","20 m/s","1 m/s","4 m/s","2 m/s","-2 m/s"],"questionId":5,"part":"C. Bài tập cốt lõi sát đề"},"6a":{"answer":"5 m/s","accept":[],"options":["1,7 m/s","3,3 m/s","4,4 m/s","5 m/s","6,7 m/s","30 m/s"],"questionId":6,"part":"C. Bài tập cốt lõi sát đề"},"6b":{"answer":"Đứng yên","accept":[],"options":["Nhanh dần đều","Chuyển động nhanh dần rồi chậm dần","Quay lại vị trí ban đầu","Thẳng đều với vận tốc 5 m/s","Chậm dần đều","Đứng yên"],"questionId":6,"part":"C. Bài tập cốt lõi sát đề"},"7a":{"answer":"12 m/s","accept":[],"options":["5,3 m/s","6 m/s","9,5 m/s","10,5 m/s","12 m/s","24 m/s"],"questionId":7,"part":"C. Bài tập cốt lõi sát đề"},"7b":{"answer":"48 m","accept":[],"options":["12 m","24 m","36 m","48 m","64 m","96 m"],"questionId":7,"part":"C. Bài tập cốt lõi sát đề"},"8a":{"answer":"v² − v₀² = 2·a·d","accept":[],"options":["P = m·g","v = v₀ + a·t","v² − v₀² = 2·a·d","ΣF = m·a","d = v₀·t + ½·a·t²","F_hl = √(F₁² + F₂²)"],"questionId":8,"part":"C. Bài tập cốt lõi sát đề"},"8b":{"answer":"40 m","accept":[],"options":["2 m","4 m","20 m","40 m","58 m","80 m"],"questionId":8,"part":"C. Bài tập cốt lõi sát đề"},"9a":{"answer":"15 N","accept":[],"options":["2,4 N","3,5 N","8,5 N","15 N","30 N","60 N"],"questionId":9,"part":"C. Bài tập cốt lõi sát đề"},"9b":{"answer":"70 N","accept":[],"options":["0 N","7 N","17 N","35 N","70 N","140 N"],"questionId":9,"part":"C. Bài tập cốt lõi sát đề"},"10a":{"answer":"13 N","accept":[],"options":["7 N","8,5 N","12 N","13 N","17 N","60 N"],"questionId":10,"part":"C. Bài tập cốt lõi sát đề"},"10b":{"answer":"20 N","accept":[],"options":["2 N","10 N","20 N","40 N","50 N","100 N"],"questionId":10,"part":"C. Bài tập cốt lõi sát đề"},"11.1":{"answer":"sự biến thiên nhanh hay chậm của vận tốc theo thời gian.","accept":[],"options":["tốc độ của vật tại một thời điểm.","sự thay đổi vị trí của vật theo thời gian.","sự biến thiên nhanh hay chậm của vận tốc theo thời gian.","sự nhanh hay chậm của chuyển động.","vị trí ban đầu và vị trí kết thúc của vật.","quãng đường vật đi được trong một đơn vị thời gian."],"questionId":11,"part":"D. Trắc nghiệm tình huống"},"11.2":{"answer":"a > 0 và v < 0.","accept":[],"options":["a > 0 và v < 0.","a < 0 và v > 0.","a > 0 và v > 0.","a < 0 và v < 0.","a = 0 và v < 0.","a > 0 và v = 0."],"questionId":11,"part":"D. Trắc nghiệm tình huống"},"11.3":{"answer":"tiếp tục chuyển động thẳng đều với vận tốc không đổi.","accept":[],"options":["chuyển động chậm dần nếu không có lực đẩy.","dừng lại ngay lập tức.","tiếp tục chuyển động thẳng đều với vận tốc không đổi.","đổi hướng chuyển động nhưng giữ nguyên tốc độ.","chuyển động nhanh dần theo hướng ban đầu.","chuyển động chậm dần rồi dừng lại."],"questionId":11,"part":"D. Trắc nghiệm tình huống"},"11.4":{"answer":"Lực căng có phương dọc theo sợi dây và có độ lớn bằng nhau tại mọi điểm trên dây.","accept":[],"options":["Lực căng chỉ tác dụng lên vật treo, không tác dụng lên điểm treo.","Lực căng chỉ xuất hiện khi dây bị chùng.","Lực căng lớn nhất ở đầu trên, nhỏ nhất ở đầu dưới của dây.","Lực căng có phương vuông góc với sợi dây.","Lực căng có phương dọc theo sợi dây và có độ lớn bằng nhau tại mọi điểm trên dây.","Lực căng có độ lớn bằng trọng lượng của dây."],"questionId":11,"part":"D. Trắc nghiệm tình huống"},"12a":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":12,"part":"E. Gần đề thi"},"12b":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":12,"part":"E. Gần đề thi"},"12c":{"answer":"Sai","accept":[],"options":["Đúng","Sai"],"questionId":12,"part":"E. Gần đề thi"},"12d":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":12,"part":"E. Gần đề thi"},"13a":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":13,"part":"E. Gần đề thi"},"13b":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":13,"part":"E. Gần đề thi"},"13c":{"answer":"Đúng","accept":[],"options":["Đúng","Sai"],"questionId":13,"part":"E. Gần đề thi"},"13d":{"answer":"Sai","accept":[],"options":["Đúng","Sai"],"questionId":13,"part":"E. Gần đề thi"},"14a":{"answer":"50 N","accept":[],"options":["12,5 N","25 N","28,9 N","43,3 N","50 N","86,6 N"],"questionId":14,"part":"E. Gần đề thi"},"14b":{"answer":"43,3 N","accept":[],"options":["25 N","28,9 N","43,3 N","50 N","57,7 N","86,6 N"],"questionId":14,"part":"E. Gần đề thi"}};
// Máy chủ nhận bài cho web Vật lí 10 lớp 10A.
// Triển khai dạng Web app: Execute as = Me, Who has access = Anyone.
// Ghi thẳng Google Sheets quản lý, chống trùng bằng submissionId, chấm lại phía máy chủ.
// Script Properties tùy chọn:
//   SUBMISSION_TOKEN: nếu đặt, client/máy chủ Vercel phải gửi đúng token.
//   TEACHER_TOKEN: bắt buộc nếu muốn xem danh sách bài qua doGet?action=list.
//   REQUIRE_TOKEN_FOR_TEST=true: chế độ Kiểm tra bắt buộc SUBMISSION_TOKEN.

var SPREADSHEET_ID = '1WhuuLsFzzzhZxAWXZ6b-WaHE9QAJmuJEuahIKpI8mF4';
var DEMO_IDS = { demo123: true, 'hs-mau-01': true, 'hs-mau-02': true, 'hs-mau-03': true };

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function sheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers) sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.hideSheet();
  }
  return sh;
}

function values_(sh) {
  var last = sh.getLastRow();
  var lastCol = Math.max(sh.getLastColumn(), 1);
  return last ? sh.getRange(1, 1, last, lastCol).getValues() : [];
}

function roster_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var rows = values_(ss.getSheetByName('HocSinh_10A')).slice(1);
  var map = {};
  rows.forEach(function (r) {
    if (r[2]) map[String(r[2]).toLowerCase()] = { id: String(r[2]), name: String(r[1]), className: String(r[4] || '10A'), demo: false };
  });
  Object.keys(DEMO_IDS).forEach(function (id) {
    map[id] = { id: id, name: id === 'demo123' ? 'Học sinh demo' : 'Học sinh mẫu', className: '10A', demo: true };
  });
  return map;
}

function grade_(answers) {
  var itemStats = [];
  var score = 0;
  Object.keys(ANSWER_KEY).forEach(function (itemId) {
    var meta = ANSWER_KEY[itemId];
    var raw = answers && answers[itemId] != null ? String(answers[itemId]) : '';
    var chosen = matchChoiceOption(raw, meta.options, meta.answer, meta.accept) || raw;
    var correct = isCorrectAnswer(raw, meta.answer, meta.accept);
    if (correct) score++;
    itemStats.push({
      itemId: itemId, questionId: meta.questionId, part: meta.part,
      chosen: chosen, correct: correct, graded: true,
    });
  });
  return { score: score, total: Object.keys(ANSWER_KEY).length, itemStats: itemStats };
}

function ensureCurrentSheets_(ss) {
  var ketQua = ss.getSheetByName('KetQua');
  if (ketQua) {
    var headers = ['Thời gian nộp','ID học sinh','Họ tên','Lớp','Mã bài','Số ý đúng','Điểm /10','Lần nộp','Mã biên nhận','Nguồn','Chế độ','Trạng thái','Tổng số ý chấm'];
    ketQua.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  var diem = ss.getSheetByName('Diem_10A');
  if (diem) {
    var diemHeaders = values_(diem)[0] || [];
    diemHeaders[4] = 'Số ý đúng /43';
    diem.getRange(1, 1, 1, Math.max(diemHeaders.length, 8)).setValues([diemHeaders]);
  }
  var stats = ss.getSheetByName('ThongKeCau');
  if (stats) {
    var byQuestion = {};
    Object.keys(ANSWER_KEY).forEach(function (itemId) {
      var meta = ANSWER_KEY[itemId];
      if (!byQuestion[meta.questionId]) byQuestion[meta.questionId] = { part: meta.part, count: 0 };
      byQuestion[meta.questionId].count++;
    });
    var rows = [['Câu','Phần','Số ý chấm','Số học sinh đã trả lời','Tỉ lệ đúng (%)','Nhận xét','Đáp án sai phổ biến nhất']];
    Object.keys(byQuestion).sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (q) {
      rows.push([Number(q), byQuestion[q].part, byQuestion[q].count, '', '', 'Chưa có dữ liệu', '']);
    });
    var existing = values_(stats);
    var sameShape = existing.length === rows.length && rows.every(function (row, idx) {
      return idx === 0 || (Number(existing[idx][0]) === row[0] && Number(existing[idx][2]) === row[2]);
    });
    if (!sameShape) {
      var oldLast = Math.max(stats.getLastRow(), rows.length);
      stats.getRange(1, 1, oldLast, 7).clearContent();
      stats.getRange(1, 1, rows.length, 7).setValues(rows);
    }
  }
  var tongQuan = ss.getSheetByName('TongQuan');
  if (tongQuan) {
    var tq = values_(tongQuan);
    tq.forEach(function (row, idx) {
      var label = String(row[0] || '');
      if (label.indexOf('Bài kiểm tra') >= 0) tongQuan.getRange(idx + 1, 2).setValue('14 câu/44 ý (43 ý chấm + 1 ý kết luận)');
      if (label.indexOf('Tổng số ý') >= 0) tongQuan.getRange(idx + 1, 2).setValue(43);
    });
  }
}

function updateDiem_(ss) {
  var rosterRows = values_(ss.getSheetByName('HocSinh_10A')).slice(1);
  var ketQua = values_(ss.getSheetByName('KetQua')).slice(1);
  var diem = ss.getSheetByName('Diem_10A');
  rosterRows.forEach(function (r, idx) {
    var id = String(r[2]);
    var rows = ketQua.filter(function (k) { return String(k[1]).toLowerCase() === id.toLowerCase() && String(k[4]) === 'VL10-CHK1-ONTAP-01'; });
    var latest = rows.length ? rows[rows.length - 1] : null;
    diem.getRange(idx + 2, 4, 1, 5).setValues([[
      latest ? 'Đã nộp' : 'Chưa nộp',
      latest ? Number(latest[5]) : '',
      latest ? Number(latest[6]) : '',
      rows.length,
      latest ? String(latest[0]) : '',
    ]]);
  });
}

function updateThongKe_(ss, detailSheet) {
  var rows = values_(detailSheet).slice(1);
  var latestByStudent = {};
  rows.forEach(function (r) {
    var studentId = String(r[1]).toLowerCase();
    if (DEMO_IDS[studentId]) return;
    var key = studentId + '::' + String(r[2]);
    if (!latestByStudent[key] || String(r[3]) > String(latestByStudent[key][3])) {
      latestByStudent[key] = r;
    }
  });
  var latest = Object.keys(latestByStudent).map(function (k) { return latestByStudent[k]; });
  var statsSheet = ss.getSheetByName('ThongKeCau');
  var statsRows = values_(statsSheet).slice(1);
  statsRows.forEach(function (row, idx) {
    var questionId = Number(row[0]);
    var itemCount = Number(row[2]) || 0;
    var answeredStudents = 0;
    var correct = 0;
    var wrongCounts = {};
    latest.forEach(function (r) {
      var itemStats = [];
      try { itemStats = JSON.parse(String(r[6] || '[]')); } catch (e) { itemStats = []; }
      var mine = itemStats.filter(function (x) { return Number(x.questionId) === questionId; });
      if (mine.some(function (x) { return String(x.chosen || '').trim(); })) answeredStudents++;
      mine.forEach(function (x) {
        if (x.correct) correct++;
        else if (String(x.chosen || '').trim()) wrongCounts[x.chosen] = (wrongCounts[x.chosen] || 0) + 1;
      });
    });
    var totalSlots = latest.length * itemCount;
    var rate = totalSlots ? Math.round(correct * 1000 / totalSlots) / 10 : '';
    var commonWrong = Object.keys(wrongCounts).sort(function (a, b) {
      return wrongCounts[b] - wrongCounts[a];
    })[0] || '';
    statsSheet.getRange(idx + 2, 4, 1, 4).setValues([[
      answeredStudents,
      rate,
      latest.length ? (rate >= 80 ? 'Tốt' : rate >= 50 ? 'Cần luyện thêm' : 'Yếu') : 'Chưa có dữ liệu',
      commonWrong,
    ]]);
  });
}

function updateThongKeNhieu_(ss, detailSheet) {
  var headers = ['Mã bài','Câu','Ý','Phần','Phương án','Đúng/Sai','Số lượt kéo','% bài đã nộp','Đã trả lời','Đã nộp','Chưa làm','Cập nhật'];
  var sheet = sheet_(ss, 'ThongKeNhieu', headers);
  var rows = values_(detailSheet).slice(1);
  var latestByStudent = {};
  rows.forEach(function (r) {
    var studentId = String(r[1]).toLowerCase();
    if (DEMO_IDS[studentId]) return;
    var key = studentId + '::' + String(r[2]);
    if (!latestByStudent[key] || String(r[3]) > String(latestByStudent[key][3])) latestByStudent[key] = r;
  });
  var latest = Object.keys(latestByStudent).map(function (k) { return latestByStudent[k]; });
  var examCode = latest.length ? String(latest[0][2]) : '';
  var out = [headers];
  Object.keys(ANSWER_KEY).forEach(function (itemId) {
    var meta = ANSWER_KEY[itemId];
    var answered = 0;
    var counts = {};
    latest.forEach(function (r) {
      var stats = [];
      try { stats = JSON.parse(String(r[6] || '[]')); } catch (e) { stats = []; }
      var mine = stats.filter(function (x) { return x.itemId === itemId; })[0];
      if (mine && String(mine.chosen || '').trim()) {
        answered++;
        counts[mine.chosen] = (counts[mine.chosen] || 0) + 1;
      }
    });
    meta.options.forEach(function (opt) {
      var count = counts[opt] || 0;
      out.push([examCode, meta.questionId, itemId, meta.part, opt,
        opt === meta.answer ? 'Đáp án đúng' : 'Đáp án nhiễu', count,
        latest.length ? Math.round(count * 1000 / latest.length) / 10 : '',
        answered, latest.length, Math.max(0, latest.length - answered), new Date().toISOString()]);
    });
  });
  sheet.clearContents();
  sheet.getRange(1, 1, out.length, headers.length).setValues(out);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var entry = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var props = PropertiesService.getScriptProperties();
    var requiredToken = (typeof SUBMISSION_TOKEN !== 'undefined' && SUBMISSION_TOKEN) || props.getProperty('SUBMISSION_TOKEN') || '';
    var sentToken = String(entry.token || (e && e.parameter && e.parameter.token) || '');
    var requireForTest = (typeof REQUIRE_TOKEN_FOR_TEST !== 'undefined' && REQUIRE_TOKEN_FOR_TEST) || props.getProperty('REQUIRE_TOKEN_FOR_TEST') === 'true';
    if (!requiredToken) return jsonOut_({ ok: false, error: 'submission_token_not_configured' });
    if ((requireForTest ? entry.mode === 'test' : true) && sentToken !== requiredToken) {
      return jsonOut_({ ok: false, error: 'unauthorized' });
    }
    var studentId = String(entry.studentId || '').trim();
    var examCode = String(entry.examCode || '').trim();
    if (!studentId || !examCode || !entry.payload) {
      return jsonOut_({ ok: false, error: 'missing_student_or_exam' });
    }
    if (['VL10-CHK1-ONTAP-01', 'VL10-MAU-02'].indexOf(examCode) < 0) return jsonOut_({ ok: false, error: 'unknown_exam' });
    var roster = roster_();
    var student = roster[studentId.toLowerCase()];
    if (!student) return jsonOut_({ ok: false, error: 'unknown_student' });
    studentId = student.id;

    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    ensureCurrentSheets_(ss);
    var progressSheet = sheet_(ss, 'WebTienDo',
      ['key', 'studentId', 'examCode', 'revision', 'updatedAt', 'payloadJson']);
    var detailSheet = sheet_(ss, 'WebNopBai',
      ['submissionId', 'studentId', 'examCode', 'submittedAt', 'score', 'total',
       'itemStatsJson', 'answersJson', 'mode', 'leaveCount']);
    var now = new Date().toISOString();

    if (entry.type === 'progress') {
      var key = studentId.toLowerCase() + '::' + examCode;
      var rows = values_(progressSheet);
      var found = -1;
      for (var i = 1; i < rows.length; i++) if (String(rows[i][0]) === key) found = i;
      var revision = Number(entry.revision || 0);
      if (found >= 0 && Number(rows[found][3]) >= revision) {
        return jsonOut_({ ok: true, receiptId: 'progress:' + key, sheetsConnected: true,
          teacherReceivedAt: now, duplicate: true });
      }
      var values = [[key, studentId, examCode, revision, now, JSON.stringify(entry.payload)]];
      if (found >= 0) progressSheet.getRange(found + 1, 1, 1, 6).setValues(values);
      else progressSheet.appendRow(values[0]);
      return jsonOut_({ ok: true, receiptId: 'progress:' + key, sheetsConnected: true,
        teacherReceivedAt: now });
    }

    if (entry.type !== 'submit') return jsonOut_({ ok: false, error: 'unknown_type' });
    var submissionId = String(entry.submissionId || entry.payload.submissionId || '').trim();
    if (!submissionId) return jsonOut_({ ok: false, error: 'missing_submission_id' });
    var receiptId = 'WEB-' + submissionId;
    var ketQuaSheet = ss.getSheetByName('KetQua');
    var ketQua = values_(ketQuaSheet);
    var detailRows = values_(detailSheet);
    var existingKetQua = null;
    var existingDetail = null;
    for (var j = 1; j < ketQua.length; j++) if (String(ketQua[j][8]) === receiptId) existingKetQua = ketQua[j];
    for (var d = 1; d < detailRows.length; d++) if (String(detailRows[d][0]) === submissionId) existingDetail = detailRows[d];
    if ((existingKetQua && (String(existingKetQua[1]).toLowerCase() !== studentId.toLowerCase() || String(existingKetQua[4]) !== examCode))
      || (existingDetail && (String(existingDetail[1]).toLowerCase() !== studentId.toLowerCase() || String(existingDetail[2]) !== examCode))) {
      return jsonOut_({ ok: false, error: 'submission_id_conflict' });
    }
    var answers = entry.payload.answers || {};
    var graded = grade_(answers);
    var submittedAt = String(entry.submittedAt || entry.payload.submittedAt || now);
    if (existingDetail) {
      graded = { score: Number(existingDetail[4]), total: Number(existingDetail[5]) || 43,
        itemStats: JSON.parse(String(existingDetail[6] || '[]')) };
      submittedAt = String(existingDetail[3] || submittedAt);
      try { answers = JSON.parse(String(existingDetail[7] || '{}')); } catch (e2) {}
    }
    // Ghi chi tiết trước, rồi KetQua; nếu lần trước đứt giữa chừng, lần gửi lại
    // cùng submissionId sẽ bù đúng phần còn thiếu thay vì báo trùng rồi bỏ qua.
    if (!existingDetail) {
      detailSheet.appendRow([
        submissionId, studentId, examCode, submittedAt, graded.score, graded.total,
        JSON.stringify(graded.itemStats), JSON.stringify(answers),
        entry.mode || 'practice', Number(entry.leaveCount || 0),
      ]);
    }
    if (!existingKetQua) {
      var previous = ketQua.slice(1).filter(function (r) {
        return String(r[1]).toLowerCase() === studentId.toLowerCase() && String(r[4]) === examCode;
      }).length;
      ketQuaSheet.appendRow([
        submittedAt, studentId, student.name, student.className, examCode,
        graded.score, Math.round(graded.score * 100 / graded.total) / 10,
        previous + 1, receiptId, 'WEB',
        entry.mode === 'test' ? 'Kiểm tra' : 'Luyện tập',
        student.demo ? 'Demo — không tính lớp' : 'Hợp lệ', graded.total,
      ]);
    }
    updateDiem_(ss);
    updateThongKe_(ss, detailSheet);
    updateThongKeNhieu_(ss, detailSheet);
    return jsonOut_({ ok: true, receiptId: receiptId, sheetsConnected: true,
      teacherReceivedAt: existingKetQua ? String(existingKetQua[0]) : now,
      duplicate: Boolean(existingKetQua || existingDetail),
      score: graded.score, total: graded.total });
  } catch (err) {
    return jsonOut_({ ok: false, error: 'server_error', detail: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  var action = e && e.parameter && e.parameter.action;
  if (action === 'health') {
    try {
      var healthSs = SpreadsheetApp.openById(SPREADSHEET_ID);
      var required = ['HocSinh_10A', 'KetQua', 'Diem_10A', 'ThongKeCau'];
      var missing = required.filter(function (name) { return !healthSs.getSheetByName(name); });
      return jsonOut_({ ok: missing.length === 0, service: 'web-kiem-tra-vat-li-10',
        sheetsConnected: missing.length === 0, missingSheets: missing });
    } catch (healthErr) {
      return jsonOut_({ ok: false, service: 'web-kiem-tra-vat-li-10', sheetsConnected: false,
        error: 'sheets_unreachable' });
    }
  }
  if (action !== 'list') return jsonOut_({ ok: false, error: 'unknown_action' });
  var teacherToken = (typeof TEACHER_TOKEN !== 'undefined' && TEACHER_TOKEN) || PropertiesService.getScriptProperties().getProperty('TEACHER_TOKEN') || '';
  if (!teacherToken || String(e.parameter.token || '') !== teacherToken) {
    return jsonOut_({ ok: false, error: 'unauthorized' });
  }
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  ensureCurrentSheets_(ss);
  var progressSheet = sheet_(ss, 'WebTienDo',
    ['key', 'studentId', 'examCode', 'revision', 'updatedAt', 'payloadJson']);
  var detailSheet = sheet_(ss, 'WebNopBai',
    ['submissionId', 'studentId', 'examCode', 'submittedAt', 'score', 'total',
     'itemStatsJson', 'answersJson', 'mode', 'leaveCount']);
  return jsonOut_({
    ok: true,
    progress: values_(progressSheet).slice(1).map(function (r) {
      return { key: r[0], studentId: r[1], examCode: r[2], revision: r[3], updatedAt: r[4],
        payload: JSON.parse(String(r[5] || '{}')) };
    }),
    submissions: values_(detailSheet).slice(1).map(function (r) {
      return { submissionId: r[0], studentId: r[1], examCode: r[2], submittedAt: r[3],
        score: r[4], total: r[5], itemStats: JSON.parse(String(r[6] || '[]')),
        answers: JSON.parse(String(r[7] || '{}')), mode: r[8], leaveCount: r[9] };
    }),
  });
}

// Chạy tay trong Apps Script để dọn một bài demo sau kiểm chứng.
function deleteDemoSubmission(submissionId) {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var receiptId = 'WEB-' + submissionId;
  ['KetQua', 'WebNopBai'].forEach(function (name) {
    var sh = ss.getSheetByName(name);
    if (!sh) return;
    var rows = values_(sh);
    for (var i = rows.length - 1; i >= 1; i--) {
      if (String(rows[i][name === 'KetQua' ? 8 : 0]) === (name === 'KetQua' ? receiptId : submissionId)) {
        sh.deleteRow(i + 1);
      }
    }
  });
  updateDiem_(ss);
  var detailSheet = sheet_(ss, 'WebNopBai',
    ['submissionId', 'studentId', 'examCode', 'submittedAt', 'score', 'total',
     'itemStatsJson', 'answersJson', 'mode', 'leaveCount']);
  updateThongKe_(ss, detailSheet);
  updateThongKeNhieu_(ss, detailSheet);
}
