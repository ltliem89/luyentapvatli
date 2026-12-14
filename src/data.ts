export type ItemKind = 'choice' | 'number' | 'truefalse' | 'text'
export interface Item {
  id: string
  label: string
  kind: ItemKind
  options?: string[]
  answer: string
  accept?: string[]
  hint: string
}
export interface Question {
  id: number
  part: string
  title: string
  stem: string
  items: Item[]
}
export interface Exam {
  code: string
  name: string
  className: string
  visible: boolean
  mode: 'practice' | 'test'
  allowBook: boolean
  trackFocus: boolean
  maxLeave: number
  requireFullscreen: boolean
  sessionOpen: boolean
  durationMinutes: number
  showAnswers: boolean
}

export const initialExams: Exam[] = [
  { code: 'VL10-CHK1-ONTAP-01', name: 'Ôn tập kiểm tra Cuối học kỳ 1 — Vật lí 10', className: '10A', visible: true, mode: 'practice', allowBook: true, trackFocus: true, maxLeave: 0, requireFullscreen: true, sessionOpen: true, durationMinutes: 45, showAnswers: false },
  { code: 'VL10-MAU-02', name: 'Bài kiểm tra thứ hai (chưa mở cho học sinh)', className: '10A', visible: false, mode: 'test', allowBook: false, trackFocus: true, maxLeave: 0, requireFullscreen: true, sessionOpen: false, durationMinutes: 45, showAnswers: false },
]

const c = (id: string, label: string, options: string[], answer: string, hint: string): Item =>
  ({ id, label, kind: 'choice', options, answer, hint })
const numericDistractors: Record<string, string[]> = {
  '5.1': ['80', '100', '140'],
  '5.2': ['20', '100', '120'],
  '5.3': ['2', '4', '8'],
  '5.4': ['1', '3', '4'],
  '6.1': ['2', '5', '15'],
  '6.2': ['24', '40', '80'],
  '7.1': ['4', '6,7', '10'],
  '8.1': ['8', '10', '15'],
  '9.1': ['24', '60', '96'],
  '10.1': ['20', '32', '64'],
  '11.1': ['10', '21', '25'],
  '11.2': ['7', '60', '77'],
  '12.1': ['7', '17', '60'],
  '12.2': ['2', '10', '100'],
  '19a': ['6', '7,5', '12'],
  '19b': ['9', '18', '54'],
  '20.1': ['2,5', '20', '30'],
  '20.2': ['25', '43,3', '100'],
  '20.3': ['25', '50', '86,6'],
}
const unitFromLabel = (label: string) =>
  (label.match(/\(([^)]*)\)\s*$/)?.[1] ?? '').split(',')[0].trim()
// Ý điền số được chuyển thành 4 lựa chọn để thống kê từng ý.
// Đáp án số cũ trong tiến độ vẫn được đối chiếu tương đương khi chấm/hiển thị lựa chọn.
const n = (id: string, label: string, answer: string, accept: string[], hint: string): Item => {
  const unit = unitFromLabel(label)
  const display = (value: string) => unit ? `${value} ${unit}` : value
  const values = [answer, ...(numericDistractors[id] ?? [])]
  const unique = [...new Set(values)].slice(0, 4)
  // Vị trí đáp án đúng thay đổi theo mã ý, không cố định một chữ cái.
  const correctIndex = [...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % unique.length
  const ordered = [...unique]
  ordered.splice(ordered.indexOf(answer), 1)
  ordered.splice(correctIndex, 0, answer)
  return {
    id,
    label: label.replace(/\s*=\s*\?\s*(\([^)]*\))?\s*$/, '').replace(/\?\s*(\([^)]*\))?\s*$/, '').trim(),
    kind: 'choice',
    options: ordered.map(display),
    answer: display(answer),
    accept: [...accept, answer, display(answer)],
    hint,
  }
}
const tf = (id: string, label: string, answer: string, hint: string): Item =>
  ({ id, label, kind: 'truefalse', options: ['Đúng', 'Sai'], answer, hint })

// Bộ câu hỏi gồm 5 phần A–E và đủ các dạng câu học sinh thường gặp.
// Khi dùng chính thức, việc chấm điểm cần được bảo vệ để học sinh không xem trước đáp án.
export const questions: Question[] = [
  { id: 1, part: 'A. Khởi động', title: 'Ghép công thức với đại lượng', stem: 'Chọn đại lượng mà mỗi công thức dùng để tính.', items: [
    c('1.1', 'v = v₀ + a·t', ['Vận tốc', 'Quãng đường', 'Lực', 'Trọng lượng'], 'Vận tốc', 'Công thức vận tốc theo thời gian của chuyển động thẳng biến đổi đều.'),
    c('1.2', 'd = v₀·t + ½·a·t²', ['Độ dịch chuyển', 'Gia tốc', 'Hợp lực', 'Tốc độ trung bình'], 'Độ dịch chuyển', 'd là độ dịch chuyển, s là quãng đường; |d| = s chỉ khi chuyển động thẳng không đổi chiều.'),
    c('1.3', 'ΣF = Fₕₗ = m·a', ['Hợp lực', 'Trọng lượng', 'Lực ma sát', 'Phản lực'], 'Hợp lực', 'Định luật II Newton: hợp lực ΣF = Fₕₗ (hl là chỉ số dưới) bằng khối lượng nhân gia tốc.'),
    c('1.4', 'Fₘₛₜ = μₜ·N', ['Lực ma sát trượt', 'Lực căng', 'Hợp lực', 'Trọng lượng'], 'Lực ma sát trượt', 'μₜ là hệ số ma sát trượt, N là phản lực.'),
  ]},
  { id: 2, part: 'A. Khởi động', title: 'Ghép tình huống với định luật Newton', stem: 'Chọn định luật hoặc trạng thái phù hợp nhất.', items: [
    c('2.1', 'Xe chạy thẳng đều, hợp lực bằng 0, xe cứ chạy thẳng đều mãi.', ['Định luật I Newton', 'Định luật II Newton', 'Định luật III Newton'], 'Định luật I Newton', 'Hợp lực bằng 0 thì vận tốc không đổi.'),
    c('2.2', 'Đẩy cùng một lực, xe nhẹ tăng tốc nhanh hơn xe nặng.', ['Định luật I Newton', 'Định luật II Newton', 'Định luật III Newton'], 'Định luật II Newton', 'a = Fₕₗ/m với ΣF = Fₕₗ; khối lượng nhỏ thì gia tốc lớn.'),
    c('2.3', 'Đạp chân vào thành hồ, người bơi bị đẩy về phía trước.', ['Định luật I Newton', 'Định luật II Newton', 'Định luật III Newton'], 'Định luật III Newton', 'Cặp lực và phản lực cùng độ lớn, ngược chiều.'),
  ]},
  { id: 3, part: 'B. Hiểu khái niệm', title: 'Điền từ: độ dịch chuyển d và quãng đường s', stem: 'Kí hiệu d là độ dịch chuyển, s là quãng đường. |d| = s chỉ khi chuyển động thẳng không đổi chiều. Chọn từ đúng để hoàn thành nhận định.', items: [
    c('3.1', 'Quãng đường là đại lượng …', ['vô hướng, không âm', 'vectơ', 'có thể âm'], 'vô hướng, không âm', 's là quãng đường, chỉ có độ lớn, không có hướng; d là độ dịch chuyển.'),
    c('3.2', 'Vận tốc trung bình là đại lượng …', ['vectơ', 'vô hướng'], 'vectơ', 'Vận tốc trung bình có hướng của độ dịch chuyển d.'),
  ]},
  { id: 4, part: 'B. Hiểu khái niệm', title: 'Đúng/Sai nhanh', stem: 'Xác định mỗi nhận định đúng hay sai.', items: [
    tf('4.1', 'Vật chuyển động thẳng đều thì gia tốc bằng 0.', 'Đúng', 'Vận tốc không đổi nên a = 0.'),
    tf('4.2', 'Vật đang chậm dần thì a và v luôn cùng dấu.', 'Sai', 'Chậm dần thì a ngược chiều v, a·v < 0.'),
    tf('4.3', 'Hợp lực bằng 0 thì vật đứng yên hoặc chuyển động thẳng đều.', 'Đúng', 'Định luật I Newton.'),
  ]},
  { id: 5, part: 'C. Làm theo bước', title: 'Tốc độ và vận tốc trung bình', stem: 'Học sinh đi 100 m về phía đông trong 25 s, rồi quay lại 20 m về phía tây trong 15 s.', items: [
    n('5.1', 'Quãng đường s = 100 + 20 = ? (m)', '120', ['120', '120 m', '120m'], 's là quãng đường: cộng hai đoạn đường đã đi.'),
    n('5.2', 'Độ dịch chuyển d = 100 − 20 = ? (m, về phía đông)', '80', ['80', '80 m', '80m'], 'd là độ dịch chuyển: đoạn quay lại ngược chiều nên trừ; ở đây |d| khác s vì có đổi chiều.'),
    n('5.3', 'Tốc độ trung bình = s/t = ? (m/s)', '3', ['3', '3 m/s', '3,0', '3.0'], '120/40 = 3 m/s.'),
    n('5.4', 'Vận tốc trung bình = d/t = ? (m/s, về phía đông)', '2', ['2', '2 m/s', '2 m/s về phía đông'], '80/40 = 2 m/s về phía đông.'),
  ]},
  { id: 6, part: 'C. Làm theo bước', title: 'Cộng vận tốc xuôi dòng', stem: 'Ca nô đi xuôi dòng, vận tốc so với nước 5 m/s, dòng nước chảy 3 m/s, đoạn sông dài 240 m.', items: [
    n('6.1', 'Vận tốc so với bờ v = 5 + 3 = ? (m/s)', '8', ['8', '8 m/s'], 'Xuôi dòng thì cộng vận tốc.'),
    n('6.2', 'Thời gian t = 240/8 = ? (s)', '30', ['30', '30 s'], 't = s/v.'),
  ]},
  { id: 7, part: 'C. Làm theo bước', title: 'Đồ thị độ dịch chuyển – thời gian', stem: 'Đồ thị d–t đi từ (0 s; 10 m) đến (6 s; 40 m), sau đó nằm ngang đến 9 s.', items: [
    n('7.1', 'Vận tốc trong 6 s đầu v = (40 − 10)/6 = ? (m/s)', '5', ['5', '5 m/s'], 'Độ dốc Δd/Δt của đồ thị d–t là vận tốc; d là độ dịch chuyển.'),
    c('7.2', 'Từ 6 s đến 9 s vật …', ['đứng yên', 'chạy nhanh dần', 'quay lại'], 'đứng yên', 'Đồ thị nằm ngang, d không đổi.'),
  ]},
  { id: 8, part: 'C. Làm theo bước', title: 'Vận tốc sau thời gian tăng tốc', stem: 'Vật khởi hành từ trạng thái nghỉ, gia tốc 1,5 m/s² trong 8 s.', items: [
    n('8.1', 'v = 0 + 1,5 × 8 = ? (m/s)', '12', ['12', '12 m/s', '12,0'], 'v = v₀ + a·t.'),
  ]},
  { id: 9, part: 'C. Làm theo bước', title: 'Độ dịch chuyển khi tăng tốc', stem: 'Cùng chuyển động ở Câu 8: từ nghỉ, a = 1,5 m/s², t = 8 s.', items: [
    n('9.1', 'd = ½ × 1,5 × 8² = ? (m)', '48', ['48', '48 m'], 'd = v₀·t + ½·a·t²; chuyển động thẳng không đổi chiều nên |d| = s.'),
  ]},
  { id: 10, part: 'C. Làm theo bước', title: 'Hệ thức độc lập thời gian', stem: 'Vật tăng tốc từ 6 m/s lên 14 m/s với gia tốc 2 m/s², đề không cho thời gian.', items: [
    n('10.1', 'd = (14² − 6²)/(2 × 2) = ? (m)', '40', ['40', '40 m'], 'v² − v₀² = 2·a·d; chuyển động thẳng không đổi chiều nên |d| = s.'),
  ]},
  { id: 11, part: 'C. Làm theo bước', title: 'Định luật II Newton và trọng lượng', stem: 'Lấy g = 10 m/s².', items: [
    n('11.1', 'Vật 6 kg, a = 2,5 m/s²: hợp lực ΣF = Fₕₗ = 6 × 2,5 = ? (N)', '15', ['15', '15 N'], 'ΣF = Fₕₗ = m·a.'),
    n('11.2', 'Vật 7 kg treo cân bằng: lực căng T = P = 7 × 10 = ? (N)', '70', ['70', '70 N'], 'Cân bằng nên T = P = m·g.'),
  ]},
  { id: 12, part: 'C. Làm theo bước', title: 'Hợp lực vuông góc và ma sát', stem: 'Hai lực vuông góc 5 N và 12 N. Vật 10 kg trên sàn ngang, μₜ = 0,2, g = 10 m/s².', items: [
    n('12.1', 'Hợp lực F = √(5² + 12²) = ? (N)', '13', ['13', '13 N'], 'Bộ ba 5–12–13.'),
    n('12.2', 'Lực ma sát trượt Fₘₛₜ = 0,2 × 100 = ? (N)', '20', ['20', '20 N'], 'N = m·g = 100 N.'),
  ]},
  { id: 13, part: 'D. Vận dụng', title: 'Định nghĩa gia tốc', stem: 'Gia tốc cho biết điều gì?', items: [
    c('13.1', 'Chọn đáp án đúng nhất.', ['Mức thay đổi vận tốc trong một đơn vị thời gian', 'Quãng đường đi trong một giây', 'Độ lớn của vận tốc'], 'Mức thay đổi vận tốc trong một đơn vị thời gian', 'a = Δv/Δt.'),
  ]},
  { id: 14, part: 'D. Vận dụng', title: 'Dấu của vận tốc và gia tốc', stem: 'Xe lùi theo chiều âm và đang hãm phanh chậm dần.', items: [
    c('14.1', 'Dấu của v và a là:', ['v < 0, a > 0', 'v < 0, a < 0', 'v > 0, a < 0'], 'v < 0, a > 0', 'Chậm dần nên a ngược chiều v.'),
  ]},
  { id: 15, part: 'D. Vận dụng', title: 'Hợp lực bằng không', stem: 'Vật đang chuyển động thẳng đều, hợp lực ΣF = Fₕₗ tác dụng bằng 0.', items: [
    c('15.1', 'Vật sẽ:', ['tiếp tục chuyển động thẳng đều', 'dừng lại ngay', 'tăng tốc'], 'tiếp tục chuyển động thẳng đều', 'Định luật I Newton.'),
  ]},
  { id: 16, part: 'D. Vận dụng', title: 'Lực căng dây', stem: 'Sợi dây nhẹ, không dãn, kéo vật.', items: [
    c('16.1', 'Lực căng có đặc điểm:', ['dọc theo dây, cùng độ lớn ở mọi điểm', 'vuông góc với dây', 'chỉ có ở đầu dây'], 'dọc theo dây, cùng độ lớn ở mọi điểm', 'Dây nhẹ không dãn truyền lực căng như nhau.'),
  ]},
  { id: 17, part: 'E. Gần đề thi', title: 'Đúng/Sai: ô tô hãm phanh', stem: 'Ô tô 800 kg chạy 36 km/h rồi hãm phanh với |a| = 2,5 m/s² đến khi dừng.', items: [
    tf('17a', 'Tốc độ ban đầu của ô tô là 10 m/s.', 'Đúng', '36/3,6 = 10 m/s.'),
    tf('17b', 'Thời gian hãm phanh đến khi dừng hẳn là 4 s.', 'Đúng', 't = 10/2,5 = 4 s.'),
    tf('17c', 'Quãng đường ô tô đi thêm đến khi dừng hẳn là 40 m.', 'Sai', 'Quãng đường s = 20 m; xe đi thẳng không đổi chiều nên |d| = s.'),
    tf('17d', 'Độ lớn hợp lực hãm là 2 000 N.', 'Đúng', 'Fₕₗ = 800 × 2,5 = 2 000 N.'),
  ]},
  { id: 18, part: 'E. Gần đề thi', title: 'Đúng/Sai: kéo vật trên sàn có ma sát', stem: 'Vật 3 kg được kéo ngang 9 N thì chuyển động thẳng đều, g = 10 m/s².', items: [
    tf('18a', 'Trọng lượng và phản lực của sàn đều là 30 N.', 'Đúng', 'P = N = m·g = 30 N.'),
    tf('18b', 'Lực ma sát trượt có độ lớn 9 N.', 'Đúng', 'Thẳng đều nên ma sát cân bằng lực kéo.'),
    tf('18c', 'Tăng lực kéo lên 18 N, vật nhanh dần đều với gia tốc 3 m/s².', 'Đúng', 'a = (18 − 9)/3 = 3 m/s².'),
    tf('18d', 'Lực kéo và trọng lực là cặp lực – phản lực.', 'Sai', 'Hai lực cùng đặt lên vật, không phải cặp tác dụng – phản tác dụng.'),
  ]},
  { id: 19, part: 'E. Gần đề thi', title: 'Tự luận theo khung: tăng tốc', stem: 'Ô tô khởi hành từ nghỉ, nhanh dần đều a = 1,5 m/s² trong 6 s. Trình bày: Tóm tắt → Công thức → Thay số → Kết quả kèm đơn vị → Kết luận.', items: [
    n('19a', 'Vận tốc sau 6 s: v = 0 + 1,5 × 6 = ? (m/s)', '9', ['9', '9 m/s'], 'v = v₀ + a·t.'),
    n('19b', 'Độ dịch chuyển sau 6 s: d = ½ × 1,5 × 6² = ? (m)', '27', ['27', '27 m'], 'd = v₀·t + ½·a·t²; chuyển động thẳng không đổi chiều nên |d| = s.'),
    c('19c', 'Chọn câu kết luận đầy đủ nhất:', ['Sau 6 s ô tô đạt 9 m/s và đi được 27 m.', 'Ô tô đi được 27.', 'Vận tốc là 9.'], 'Sau 6 s ô tô đạt 9 m/s và đi được 27 m.', 'Kết luận phải có số liệu và đơn vị.'),
  ]},
  { id: 20, part: 'E. Gần đề thi', title: 'Tự luận theo khung: vật treo hai dây', stem: 'Đèn 2,5 kg treo cân bằng bằng dây OA nằm ngang và dây OB nghiêng 30° so với phương ngang, g = 10 m/s². T_A là lực căng OA, T_B là lực căng OB.', items: [
    n('20.1', 'Trọng lượng P = 2,5 × 10 = ? (N)', '25', ['25', '25 N'], 'P = m·g.'),
    n('20.2', 'T_B = P/sin(30°) = 25/0,5 = ? (N)', '50', ['50', '50 N'], 'Thành phần đứng của T_B cân bằng trọng lượng.'),
    n('20.3', 'T_A = T_B·cos(30°) ≈ ? (N, một chữ số thập phân)', '43,3', ['43,3', '43.3', '43,3 N', '43.3N'], '50 × √3/2 ≈ 43,3 N.'),
    { id: '20.4', label: 'Viết một câu kết luận đầy đủ, có số liệu và đơn vị:', kind: 'text', answer: '', hint: 'Ví dụ: Lực căng dây OB là 50 N và dây OA là 43,3 N.' },
  ]},
]

export const totalGraded = questions.reduce(
  (sum, q) => sum + q.items.filter((i) => i.kind !== 'text').length, 0)

// ID giáo viên của bản này. Mật khẩu giáo viên không lưu trong mã nguồn.
export const teacherId = 'liemlt2'

// Học sinh mẫu để xem cách làm. Đây không phải học sinh thật,
// mật khẩu dưới đây cũng chỉ là mật khẩu mẫu.
export interface SampleStudent { id: string; name: string; password: string }
export const sampleStudents: SampleStudent[] = [
  { id: 'demo123', name: 'Học sinh demo', password: 'matkhau-mau-demo' },
  { id: 'HS-MAU-01', name: 'Học sinh mẫu 1', password: 'matkhau-mau-1' },
  { id: 'HS-MAU-02', name: 'Học sinh mẫu 2', password: 'matkhau-mau-2' },
  { id: 'HS-MAU-03', name: 'Học sinh mẫu 3', password: 'matkhau-mau-3' },
]
