import { useEffect, useMemo, useRef, useState } from 'react'
import { Exam, initialExams, questions, totalGraded } from './data'

type Role = 'student' | 'teacher'
type Screen = 'home' | 'exams' | 'take' | 'result' | 'teacher'

const textbookUrl = import.meta.env.VITE_TEXTBOOK_URL as string | undefined

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}
function isCorrect(given: string, answer: string, accept?: string[]) {
  const g = normalize(given)
  if (!g) return false
  const all = [answer, ...(accept ?? [])].map(normalize)
  return all.includes(g)
}

export default function App() {
  const [role, setRole] = useState<Role>('student')
  const [screen, setScreen] = useState<Screen>('home')
  const [user, setUser] = useState('')
  const [loginId, setLoginId] = useState('')
  const [loginPass, setLoginPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [exams, setExams] = useState<Exam[]>(() => {
    try { return JSON.parse(localStorage.getItem('ltvl-exams') ?? '') as Exam[] }
    catch { return initialExams }
  })
  const [current, setCurrent] = useState<Exam | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    try { return JSON.parse(localStorage.getItem('ltvl-answers') ?? '{}') } catch { return {} }
  })
  const [savedAt, setSavedAt] = useState('')
  const [showBook, setShowBook] = useState(false)
  const [focusEvents, setFocusEvents] = useState<{ left: string; back?: string }[]>([])
  const [result, setResult] = useState<{ score: number; total: number } | null>(null)
  const leftAt = useRef<number | null>(null)

  useEffect(() => { localStorage.setItem('ltvl-exams', JSON.stringify(exams)) }, [exams])
  useEffect(() => {
    localStorage.setItem('ltvl-answers', JSON.stringify(answers))
    if (Object.keys(answers).length) {
      const d = new Date()
      setSavedAt(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
    }
  }, [answers])

  // Ghi nhận rời trang khi làm bài (chỉ ghi việc rời/quay lại, không biết học sinh sang trang nào)
  useEffect(() => {
    if (screen !== 'take' || !current?.trackFocus) return
    const onVis = () => {
      if (document.hidden) {
        leftAt.current = Date.now()
        setFocusEvents((ev) => [...ev, { left: new Date().toLocaleTimeString('vi-VN') }])
      } else if (leftAt.current) {
        setFocusEvents((ev) => ev.map((e, i) =>
          i === ev.length - 1 ? { ...e, back: new Date().toLocaleTimeString('vi-VN') } : e))
        leftAt.current = null
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [screen, current])

  const answered = useMemo(
    () => questions.flatMap((q) => q.items).filter((i) => (answers[i.id] ?? '').trim()).length,
    [answers])
  const totalItems = questions.reduce((s, q) => s + q.items.length, 0)

  const login = () => {
    if (!loginId.trim() || !loginPass.trim()) { alert('Em nhập ID và mật khẩu thầy đã cấp nhé.'); return }
    setUser(loginId.trim())
    setScreen(role === 'teacher' ? 'teacher' : 'exams')
  }
  const startExam = (exam: Exam) => { setCurrent(exam); setResult(null); setScreen('take') }
  const submit = () => {
    const missing = totalItems - answered
    if (missing > 0 && !confirm(`Còn ${missing} ý chưa làm. Vẫn nộp bài?`)) return
    let score = 0
    for (const q of questions) for (const item of q.items) {
      if (item.kind === 'text') continue
      if (isCorrect(answers[item.id] ?? '', item.answer, item.accept)) score++
    }
    setResult({ score, total: totalGraded })
    setScreen('result')
  }
  const patchExam = (code: string, patch: Partial<Exam>) =>
    setExams((list) => list.map((e) => (e.code === code ? { ...e, ...patch } : e)))

  return (
    <div className="app">
      <header className="hero">
        <div>
          <h1>Web kiểm tra Vật lí 10</h1>
          <p>Lớp 10A · Năm học 2026–2027 · Làm bài tự tin, trình bày rõ ràng</p>
        </div>
        <div className="role-switch" role="tablist" aria-label="Chuyển chế độ">
          <button className={role === 'student' ? 'active' : ''} onClick={() => { setRole('student'); setScreen(user ? 'exams' : 'home') }}>Học sinh</button>
          <button className={role === 'teacher' ? 'active' : ''} onClick={() => { setRole('teacher'); setScreen(user ? 'teacher' : 'home') }}>
            {user && role === 'student' ? 'Giáo viên' : 'Giáo viên'}
          </button>
        </div>
      </header>

      {screen === 'home' && (
        <main className="card narrow">
          <h2>{role === 'teacher' ? 'Đăng nhập giáo viên' : 'Đăng nhập học sinh'}</h2>
          <label>ID đăng nhập
            <input value={loginId} onChange={(e) => setLoginId(e.target.value)}
              placeholder={role === 'teacher' ? 'Nhập ID của thầy' : 'Nhập ID của em'} autoComplete="username" />
          </label>
          <label>Mật khẩu
            <span className="pass-row">
              <input type={showPass ? 'text' : 'password'} value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)} autoComplete="current-password" />
              <button type="button" onClick={() => setShowPass(!showPass)}>{showPass ? 'Ẩn' : 'Hiện'}</button>
            </span>
          </label>
          <button className="primary big" onClick={login}>Đăng nhập</button>
          {role === 'teacher'
            ? <p className="muted">Thầy đăng nhập để mở bài cho học sinh, xem điểm và thống kê. Quên mật khẩu thì liên hệ quản trị để được cấp lại.</p>
            : <p className="muted">Đăng nhập bằng ID và mật khẩu thầy cấp. Quên mật khẩu thì báo thầy để được cấp lại.</p>}
        </main>
      )}

      {screen === 'exams' && (
        <main className="card">
          <h2>Bài kiểm tra của lớp 10A</h2>
          <p className="muted">Xin chào {user}. Em chọn bài thầy đã mở để làm nhé.</p>
          {exams.filter((e) => e.visible).map((exam) => (
            <article key={exam.code} className="exam-row">
              <div>
                <strong>{exam.name}</strong>
                <p className="muted">{exam.code} · Lớp {exam.className} · {exam.mode === 'practice' ? 'Luyện tập (mở gợi ý)' : 'Kiểm tra (khóa gợi ý)'}</p>
              </div>
              <button className="primary" onClick={() => startExam(exam)}>Làm bài</button>
            </article>
          ))}
          {exams.every((e) => !e.visible) && <p>Thầy chưa mở bài nào. Em chờ thầy mở bài rồi quay lại nhé.</p>}
        </main>
      )}

      {screen === 'take' && current && (
        <main className={showBook ? 'take-layout with-book' : 'take-layout'}>
          {showBook && (
            <aside className="book-panel">
              <div className="book-head">
                <strong>Sách giáo khoa Vật lí 10</strong>
                <button onClick={() => setShowBook(false)}>Đóng sách</button>
              </div>
              {textbookUrl
                ? <iframe title="Sách giáo khoa" src={textbookUrl} />
                : <p className="muted">Sách chưa được mở ở bài này. Khi thầy mở sách, em xem ngay tại đây và vẫn làm bài tiếp được.</p>}
            </aside>
          )}
          <section className="card take-main">
            <div className="take-head">
              <div>
                <h2>{current.name}</h2>
                <p className="muted">{current.mode === 'practice' ? 'Bài luyện tập: em mở gợi ý ở từng câu nếu chưa biết cách làm.' : 'Bài kiểm tra: em tự làm, không xem gợi ý và đáp án.'}
                  {current.trackFocus && ' Em ở lại trang này để làm bài; nếu rời khỏi trang, thầy sẽ biết.'}</p>
              </div>
              {current.allowBook && <button onClick={() => setShowBook(!showBook)}>{showBook ? 'Ẩn sách' : 'Xem sách'}</button>}
            </div>
            <div className="progress-wrap">
              <div className="progress"><span style={{ width: `${(answered / totalItems) * 100}%` }} /></div>
              <p className="muted">{answered}/{totalItems} ý ({totalGraded} ý có điểm + 1 câu kết luận thầy đọc riêng)
                {savedAt && ` · Bài đã được lưu lúc ${savedAt}`}</p>
              <nav className="qmap" aria-label="Danh sách câu">
                {questions.map((q) => (
                  <a key={q.id} href={`#cau-${q.id}`}
                    className={q.items.every((i) => (answers[i.id] ?? '').trim()) ? 'done' : ''}>{q.id}</a>
                ))}
              </nav>
            </div>
            {questions.map((q) => (
              <article key={q.id} id={`cau-${q.id}`} className="question">
                <p className="part">{q.part}</p>
                <h3>Câu {q.id}. {q.title}</h3>
                <p>{q.stem}</p>
                {q.items.map((item) => (
                  <div key={item.id} className="item">
                    <p>{item.label}</p>
                    {(item.kind === 'choice' || item.kind === 'truefalse') && item.options?.map((opt) => (
                      <label key={opt} className="option">
                        <input type="radio" name={item.id} checked={answers[item.id] === opt}
                          onChange={() => setAnswers({ ...answers, [item.id]: opt })} /> {opt}
                      </label>
                    ))}
                    {item.kind === 'number' && (
                      <input inputMode="decimal" placeholder="Điền kết quả, nhớ ghi đơn vị"
                        value={answers[item.id] ?? ''}
                        onChange={(e) => setAnswers({ ...answers, [item.id]: e.target.value })} />
                    )}
                    {item.kind === 'text' && (
                      <textarea rows={2} value={answers[item.id] ?? ''}
                        onChange={(e) => setAnswers({ ...answers, [item.id]: e.target.value })} />
                    )}
                    {current.mode === 'practice' && <details><summary>Gợi ý cách làm</summary><p>{item.hint}</p></details>}
                  </div>
                ))}
              </article>
            ))}
            <button className="primary big" onClick={submit}>Nộp bài</button>
          </section>
        </main>
      )}

      {screen === 'result' && result && current && (
        <main className="card">
          <h2>Kết quả: {result.score}/{result.total} ý = {(result.score * 10 / result.total).toFixed(1).replace('.', ',')} điểm</h2>
          <p className="muted">{user} · {current.name} · Rời trang làm bài: {focusEvents.length} lần</p>
          {current.mode === 'practice' ? questions.map((q) => (
            <article key={q.id} className="question">
              <h3>Câu {q.id}. {q.title}</h3>
              {q.items.map((item) => {
                const given = answers[item.id] ?? ''
                const ok = item.kind !== 'text' && isCorrect(given, item.answer, item.accept)
                return (
                  <p key={item.id} className={item.kind === 'text' ? '' : ok ? 'ok' : 'bad'}>
                    {item.kind === 'text' ? '✎' : ok ? '✓' : '✗'} {item.label}<br />
                    <span className="muted">Em đã làm: {given || 'chưa làm'}
                      {item.kind !== 'text' && ` · Đáp án đúng: ${item.answer}`} · {item.hint}</span>
                  </p>
                )
              })}
            </article>
          )) : <p>Đây là bài kiểm tra nên em chỉ xem điểm. Thầy sẽ chữa bài và công bố đáp án sau.</p>}
          <button className="primary" onClick={() => setScreen('exams')}>Về danh sách bài</button>
        </main>
      )}

      {screen === 'teacher' && (
        <main className="card">
          <h2>Khu vực của giáo viên</h2>
          <p className="muted">Lớp 10A · Bài ôn tập 20 câu · {totalGraded} ý có điểm. Thầy mở hoặc tắt từng bài, chọn luyện tập hay kiểm tra ở dưới.</p>
          <div className="stats">
            <div><strong>32</strong><span>học sinh lớp 10A</span></div>
            <div><strong>{exams.filter((e) => e.visible).length}/{exams.length}</strong><span>bài đang bật</span></div>
            <div><strong>{focusEvents.length}</strong><span>lần rời trang trong lượt xem này</span></div>
          </div>
          {exams.map((exam) => (
            <article key={exam.code} className="exam-row">
              <div>
                <strong>{exam.name}</strong>
                <p className="muted">{exam.code} · Lớp {exam.className}</p>
              </div>
              <div className="toggles">
                <label><input type="checkbox" checked={exam.visible}
                  onChange={(e) => patchExam(exam.code, { visible: e.target.checked })} /> Hiện cho học sinh</label>
                <label><input type="checkbox" checked={exam.mode === 'practice'}
                  onChange={(e) => patchExam(exam.code, { mode: e.target.checked ? 'practice' : 'test' })} /> Luyện tập (mở gợi ý)</label>
                <label><input type="checkbox" checked={exam.allowBook}
                  onChange={(e) => patchExam(exam.code, { allowBook: e.target.checked })} /> Cho xem sách</label>
                <label><input type="checkbox" checked={exam.trackFocus}
                  onChange={(e) => patchExam(exam.code, { trackFocus: e.target.checked })} /> Ghi nhận chuyển trang</label>
                <button onClick={() => { setRole('student'); startExam(exam) }}>Xem như học sinh</button>
              </div>
            </article>
          ))}
          <button onClick={() => { setUser(''); setScreen('home') }}>Đăng xuất giáo viên</button>
        </main>
      )}

      <footer className="muted center">
        Làm bài cẩn thận, trình bày rõ ràng. Chúc em đạt kết quả tốt!
      </footer>
    </div>
  )
}
