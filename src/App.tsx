import { useEffect, useMemo, useRef, useState } from 'react'
import { Exam, SampleStudent, initialExams, questions, sampleStudents, teacherId, totalGraded } from './data'
import QuestionIllustration from './illustrations'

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
  // Bảo mật mạnh chỉ dành cho giáo viên. Học sinh không cần mã 6 số.
  const [teacherSecurity, setTeacherSecurity] = useState<{ twoFactor: boolean; code: string }>(() => {
    try { return JSON.parse(localStorage.getItem('ltvl-teacher-security') ?? '') }
    catch { return { twoFactor: false, code: '' } }
  })
  const [loginCode, setLoginCode] = useState('')
  const [teacherOldPass, setTeacherOldPass] = useState('')
  const [teacherNewPass, setTeacherNewPass] = useState('')
  const [teacherCodeInput, setTeacherCodeInput] = useState('')
  const [securityMsg, setSecurityMsg] = useState('')
  // Học sinh đổi mật khẩu dễ dàng: chỉ mật khẩu cũ và mật khẩu mới.
  const [studentOldPass, setStudentOldPass] = useState('')
  const [studentNewPass, setStudentNewPass] = useState('')
  const [studentPassMsg, setStudentPassMsg] = useState('')
  const [students, setStudents] = useState<SampleStudent[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ltvl-students') ?? '') as SampleStudent[]
      // Máy đã mở bản cũ vẫn thấy tài khoản demo123 ở cuối danh sách.
      return saved.some((st) => st.id.toLowerCase() === 'demo123')
        ? saved
        : [...saved, sampleStudents[0]]
    }
    catch { return sampleStudents }
  })
  const [resetTarget, setResetTarget] = useState<SampleStudent | null>(null)
  const [resetChoice, setResetChoice] = useState<'old' | 'new'>('old')
  const [resetNewPass, setResetNewPass] = useState('')
  const leftAt = useRef<number | null>(null)

  useEffect(() => { localStorage.setItem('ltvl-exams', JSON.stringify(exams)) }, [exams])
  useEffect(() => { localStorage.setItem('ltvl-teacher-security', JSON.stringify(teacherSecurity)) }, [teacherSecurity])
  useEffect(() => { localStorage.setItem('ltvl-students', JSON.stringify(students)) }, [students])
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
    if (!loginId.trim() || !loginPass.trim()) {
      alert(role === 'teacher' ? 'Thầy nhập ID và mật khẩu giáo viên nhé.' : 'Em nhập ID và mật khẩu thầy đã cấp nhé.')
      return
    }
    if (role === 'teacher' && loginId.trim().toLowerCase() !== teacherId) {
      alert('ID giáo viên chưa đúng. Thầy kiểm tra lại ID đăng nhập nhé.')
      return
    }
    if (role === 'teacher' && teacherSecurity.twoFactor && loginCode.trim() !== teacherSecurity.code) {
      alert('Mã 6 số chưa đúng. Thầy nhập lại mã bảo mật của giáo viên nhé.')
      return
    }
    setUser(role === 'teacher'
      ? teacherId
      : loginId.trim().toLowerCase() === 'demo123'
        ? 'Học sinh demo'
        : loginId.trim())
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

  const changeTeacherPassword = () => {
    if (!teacherOldPass.trim() || teacherNewPass.trim().length < 8) {
      setSecurityMsg('Thầy nhập mật khẩu cũ và mật khẩu mới từ 8 ký tự trở lên nhé.')
      return
    }
    setTeacherOldPass(''); setTeacherNewPass('')
    setSecurityMsg('Đã đổi mật khẩu giáo viên. Lần sau thầy đăng nhập bằng mật khẩu mới.')
  }
  const toggleTwoFactor = (on: boolean) => {
    if (on && !/^\d{6}$/.test(teacherCodeInput.trim())) {
      setSecurityMsg('Thầy đặt mã gồm đúng 6 số rồi mới bật được.')
      return
    }
    setTeacherSecurity({ twoFactor: on, code: on ? teacherCodeInput.trim() : '' })
    setSecurityMsg(on
      ? 'Đã bật mã 6 số cho giáo viên. Khi đăng nhập, thầy nhập thêm mã này.'
      : 'Đã tắt mã 6 số của giáo viên.')
  }
  const changeStudentPassword = () => {
    if (!studentOldPass.trim() || studentNewPass.trim().length < 6) {
      setStudentPassMsg('Em nhập mật khẩu cũ và mật khẩu mới từ 6 ký tự trở lên nhé.')
      return
    }
    setStudentOldPass(''); setStudentNewPass('')
    setStudentPassMsg('Đã đổi mật khẩu. Lần sau em đăng nhập bằng mật khẩu mới nhé.')
  }
  const openReset = (student: SampleStudent) => {
    setResetTarget(student); setResetChoice('old'); setResetNewPass(student.password)
  }
  const confirmReset = () => {
    if (!resetTarget) return
    const next = resetChoice === 'old' ? resetTarget.password : resetNewPass.trim()
    if (next.length < 6) { alert('Mật khẩu mới cần từ 6 ký tự trở lên.'); return }
    if (!confirm(`Cấp lại mật khẩu cho ${resetTarget.name}?`)) return
    setStudents((list) => list.map((st) => (st.id === resetTarget.id ? { ...st, password: next } : st)))
    setResetTarget(null)
    setSecurityMsg(`Đã cấp lại mật khẩu cho ${resetTarget.name}. Thầy báo mật khẩu này cho học sinh nhé.`)
  }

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
          {role === 'teacher' && teacherSecurity.twoFactor && (
            <label>Mã 6 số của giáo viên
              <input inputMode="numeric" maxLength={6} value={loginCode}
                onChange={(e) => setLoginCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Nhập mã 6 số" autoComplete="one-time-code" />
            </label>
          )}
          <button className="primary big" onClick={login}>Đăng nhập</button>
          {role === 'teacher'
            ? <p className="muted">Khu vực này chỉ dành cho giáo viên. Thầy đăng nhập để mở bài, xem điểm và cấp lại mật khẩu cho học sinh.</p>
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
          <section className="panel">
            <h3>Đổi mật khẩu của em</h3>
            <p className="muted">Em chỉ cần nhập mật khẩu cũ và mật khẩu mới.</p>
            <label>Mật khẩu cũ
              <input type="password" value={studentOldPass} autoComplete="current-password"
                onChange={(e) => setStudentOldPass(e.target.value)} placeholder="Nhập mật khẩu cũ" />
            </label>
            <label>Mật khẩu mới
              <input type="password" value={studentNewPass} autoComplete="new-password"
                onChange={(e) => setStudentNewPass(e.target.value)} placeholder="Nhập mật khẩu mới" />
            </label>
            <button className="primary" onClick={changeStudentPassword}>Đổi mật khẩu</button>
            {studentPassMsg && <p className="ok">{studentPassMsg}</p>}
          </section>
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
                <QuestionIllustration id={q.id} practice={current.mode === 'practice'} />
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
          <p className="muted">ID giáo viên: {teacherId} · Lớp 10A · Bài ôn tập 20 câu · {totalGraded} ý có điểm. Thầy mở hoặc tắt từng bài, chọn luyện tập hay kiểm tra ở dưới.</p>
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
          <section className="panel">
            <h3>Bảo mật giáo viên</h3>
            <p className="muted">Phần này chỉ dành cho giáo viên. Học sinh không cần mã 6 số, chỉ đăng nhập bằng ID và mật khẩu thầy cấp.</p>
            <label>Mật khẩu giáo viên hiện tại
              <input type="password" value={teacherOldPass} autoComplete="current-password"
                onChange={(e) => setTeacherOldPass(e.target.value)} placeholder="Nhập mật khẩu hiện tại" />
            </label>
            <label>Mật khẩu giáo viên mới
              <input type="password" value={teacherNewPass} autoComplete="new-password"
                onChange={(e) => setTeacherNewPass(e.target.value)} placeholder="Ít nhất 8 ký tự" />
            </label>
            <button className="primary" onClick={changeTeacherPassword}>Đổi mật khẩu giáo viên</button>
            <label>Mã 6 số của giáo viên
              <input inputMode="numeric" maxLength={6} value={teacherCodeInput}
                onChange={(e) => setTeacherCodeInput(e.target.value.replace(/\D/g, ''))}
                placeholder="Đặt mã gồm 6 số" />
            </label>
            <label className="check-row">
              <input type="checkbox" checked={teacherSecurity.twoFactor}
                onChange={(e) => toggleTwoFactor(e.target.checked)} />
              Bật xác thực hai lớp cho giáo viên bằng mã 6 số
            </label>
            {securityMsg && <p className="ok">{securityMsg}</p>}
          </section>

          <section className="panel">
            <h3>Học sinh và mật khẩu</h3>
            <p className="muted">Khi học sinh quên mật khẩu, thầy bấm Cấp lại mật khẩu. Màn hình sẽ gợi ý sẵn mật khẩu cũ để thầy chọn dùng lại hoặc nhập mật khẩu mới.</p>
            {students.map((student) => (
              <article key={student.id} className="exam-row">
                <div>
                  <strong>{student.name}</strong>
                  <p className="muted">ID: {student.id}</p>
                </div>
                <button onClick={() => openReset(student)}>Cấp lại mật khẩu</button>
              </article>
            ))}
          </section>
          <button onClick={() => { setUser(''); setScreen('home') }}>Đăng xuất giáo viên</button>
        </main>
      )}

      {resetTarget && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label="Cấp lại mật khẩu cho học sinh">
          <div className="dialog">
            <h3>Cấp lại mật khẩu cho {resetTarget.name}</h3>
            <p className="muted">Thầy chọn dùng lại mật khẩu cũ hoặc nhập mật khẩu mới cho học sinh.</p>
            <label className="check-row">
              <input type="radio" name="reset-choice" checked={resetChoice === 'old'}
                onChange={() => { setResetChoice('old'); setResetNewPass(resetTarget.password) }} />
              Dùng lại mật khẩu cũ: <strong>{resetTarget.password}</strong>
            </label>
            <label className="check-row">
              <input type="radio" name="reset-choice" checked={resetChoice === 'new'}
                onChange={() => setResetChoice('new')} />
              Nhập mật khẩu mới
            </label>
            <label>Mật khẩu sẽ cấp cho học sinh
              <input value={resetChoice === 'old' ? resetTarget.password : resetNewPass}
                readOnly={resetChoice === 'old'}
                onChange={(e) => setResetNewPass(e.target.value)}
                placeholder="Nhập mật khẩu mới" />
            </label>
            <div className="dialog-actions">
              <button onClick={() => setResetTarget(null)}>Hủy</button>
              <button className="primary" onClick={confirmReset}>Xác nhận cấp lại</button>
            </div>
          </div>
        </div>
      )}

      <footer className="muted center">
        Làm bài cẩn thận, trình bày rõ ràng. Chúc em đạt kết quả tốt!
      </footer>
    </div>
  )
}
