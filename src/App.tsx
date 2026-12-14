import { useEffect, useMemo, useRef, useState } from 'react'
import { Exam, SampleStudent, initialExams, questions, sampleStudents, teacherId, totalGraded } from './data'
import QuestionIllustration from './illustrations'

type Role = 'student' | 'teacher'
type Screen = 'home' | 'exams' | 'take' | 'result' | 'teacher'
interface SessionState { role: Role; accountId: string; user: string; loginId: string; screen: Screen; currentCode: string }
type IntegrityType = 'leave' | 'return' | 'blur' | 'focus' | 'fullscreen-exit' | 'fullscreen-enter'
  | 'copy' | 'cut' | 'paste' | 'contextmenu' | 'shortcut' | 'print' | 'locked' | 'unlocked' | 'acknowledged'
interface IntegrityEvent {
  id: string
  type: IntegrityType
  at: string
  durationSec?: number
  detail?: string
}
interface ActionLogEntry {
  id: string
  at: string
  actor: string
  action: string
  examCode?: string
  studentId?: string
  detail?: string
}
interface ProgressState {
  answers: Record<string, string>
  currentQuestionId: number
  scrollY: number
  showBook: boolean
  focusEvents: { left: string; back?: string }[]
  integrityEvents: IntegrityEvent[]
  locked: boolean
  manualLocked: boolean
  alertActive: boolean
  lastAlertAt: string
  alertScreenshot: string
  alertQuestionId: number
  enteredAt: string
  unlockedAtLeaveCount: number
  result: { score: number; total: number } | null
  startedAt: string
  submittedAt: string
  submitReason: 'manual' | 'timeout' | ''
  warned5: boolean
  warned1: boolean
  savedAt: string
  updatedAt: number
}
const emptyProgress = (): ProgressState => ({
  answers: {}, currentQuestionId: 1, scrollY: 0, showBook: false,
  focusEvents: [], integrityEvents: [], locked: false, manualLocked: false, alertActive: false, lastAlertAt: '', alertScreenshot: '', alertQuestionId: 0, enteredAt: '', unlockedAtLeaveCount: 0,
  result: null, startedAt: '', submittedAt: '', submitReason: '', warned5: false, warned1: false,
  savedAt: '', updatedAt: 0,
})
const integrityLabels: Record<IntegrityType, string> = {
  leave: 'Rời trang / chuyển tab', return: 'Quay lại trang làm bài',
  blur: 'Mất tập trung / chuyển ứng dụng', focus: 'Quay lại cửa sổ làm bài',
  'fullscreen-exit': 'Thoát toàn màn hình', 'fullscreen-enter': 'Vào toàn màn hình',
  copy: 'Sao chép', cut: 'Cắt nội dung', paste: 'Dán nội dung',
  contextmenu: 'Mở menu chuột phải', shortcut: 'Phím tắt bị chặn', print: 'In trang',
  locked: 'Tạm khóa bài', unlocked: 'Thầy mở khóa', acknowledged: 'Thầy đã xác nhận cảnh báo',
}
const leaveTypes: IntegrityType[] = ['leave', 'blur', 'fullscreen-exit']
const countLeaves = (events: IntegrityEvent[] = []) =>
  events.filter((e) => leaveTypes.includes(e.type)).length
const fmtClock = (totalSec: number) => {
  const sec = Math.max(0, Math.ceil(totalSec))
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
}
const fmtTime = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN')
}
function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback }
  catch { return fallback }
}
const restoredSession = readJson<SessionState | null>('ltvl-session-v1', null)
const validSession = restoredSession?.accountId && restoredSession.user ? restoredSession : null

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
  const [role, setRole] = useState<Role>(validSession?.role ?? 'student')
  const [screen, setScreen] = useState<Screen>(validSession?.screen ?? 'home')
  const [user, setUser] = useState(validSession?.user ?? '')
  const [accountId, setAccountId] = useState(validSession?.accountId ?? '')
  const [loginId, setLoginId] = useState(validSession?.loginId ?? '')
  const [loginPass, setLoginPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [exams, setExams] = useState<Exam[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ltvl-exams') ?? '') as Exam[]
      const migrated = localStorage.getItem('ltvl-exam-defaults-60-10') === '1'
      if (!migrated) localStorage.setItem('ltvl-exam-defaults-60-10', '1')
      return saved.map((e) => ({
        ...e,
        maxLeave: migrated ? (e.maxLeave ?? 10) : Math.max(e.maxLeave ?? 10, 10),
        requireFullscreen: e.requireFullscreen ?? true,
        sessionOpen: e.sessionOpen ?? e.visible,
        durationMinutes: migrated ? (e.durationMinutes ?? 60) : Math.max(e.durationMinutes ?? 60, 60),
      }))
    } catch { return initialExams }
  })
  const [currentCode, setCurrentCode] = useState(validSession?.currentCode ?? '')
  const current = exams.find((exam) => exam.code === currentCode) ?? null
  // Tiến độ tách riêng theo tài khoản + bài. Đăng xuất không xóa phần này.
  const [progressStore, setProgressStore] = useState<Record<string, ProgressState>>(
    () => readJson('ltvl-progress-v1', {}))
  const [actionLog, setActionLog] = useState<ActionLogEntry[]>(() => readJson('ltvl-action-log-v1', []))
  const logAction = (action: string, detail?: string, examCode?: string, studentId?: string, actor?: string) => {
    const entry: ActionLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      at: new Date().toISOString(), actor: actor || accountId || user || 'chưa đăng nhập',
      action, detail, examCode: examCode || currentCode || undefined,
      studentId: studentId || (accountId && accountId !== teacherId ? accountId : undefined),
    }
    setActionLog((old) => [entry, ...old].slice(0, 500))
  }
  const progressKey = accountId && currentCode ? `${accountId.toLowerCase()}::${currentCode}` : ''
  const progress: ProgressState = { ...emptyProgress(), ...(progressKey ? progressStore[progressKey] : undefined) }
  const answers = progress.answers
  const savedAt = progress.savedAt
  const showBook = progress.showBook
  const focusEvents = progress.focusEvents
  const result = progress.result
  const patchProgress = (patch: Partial<ProgressState> | ((old: ProgressState) => Partial<ProgressState>)) => {
    if (!progressKey) return
    setProgressStore((store) => {
      const old = store[progressKey] ?? emptyProgress()
      const nextPatch = typeof patch === 'function' ? patch(old) : patch
      return { ...store, [progressKey]: { ...old, ...nextPatch, updatedAt: Date.now() } }
    })
  }
  const setAnswers = (next: Record<string, string>) => {
    const d = new Date()
    patchProgress({ answers: next, savedAt: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` })
  }
  const setShowBook = (next: boolean) => patchProgress({ showBook: next })
  const setFocusEvents = (next: { left: string; back?: string }[] |
    ((old: { left: string; back?: string }[]) => { left: string; back?: string }[])) =>
    patchProgress((old) => ({ focusEvents: typeof next === 'function' ? next(old.focusEvents) : next }))
  const setResult = (next: { score: number; total: number } | null) => patchProgress({ result: next })
  const logIntegrity = (type: IntegrityType, detail?: string, durationSec?: number) => {
    if (!progressKey) return
    if (leaveTypes.includes(type) || type === 'return' || type === 'focus') {
      logAction(integrityLabels[type], durationSec !== undefined ? `${durationSec} giây` : detail)
    }
    const event: IntegrityEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      type, at: new Date().toISOString(), detail, durationSec,
    }
    setProgressStore((store) => {
      const old: ProgressState = { ...emptyProgress(), ...store[progressKey] }
      const events = [...old.integrityEvents, event]
      const leaves = countLeaves(events)
      const maxLeave = current?.maxLeave ?? 10
      const shouldLock = current?.mode === 'test' && maxLeave > 0
        && leaves - (old.unlockedAtLeaveCount ?? 0) >= maxLeave && !old.locked
      if (shouldLock) {
        events.push({
          id: `${event.id}-lock`, type: 'locked', at: new Date().toISOString(),
          detail: `Rời trang ${leaves} lần, đến mức thầy đặt là ${maxLeave} lần thì tạm khóa`,
        })
      }
      return {
        ...store,
        [progressKey]: {
          ...old, integrityEvents: events, locked: old.locked || shouldLock,
          alertActive: leaveTypes.includes(type) ? true : old.alertActive,
          lastAlertAt: leaveTypes.includes(type) ? event.at : old.lastAlertAt,
          alertScreenshot: leaveTypes.includes(type) ? (latestScreenshot.current || old.alertScreenshot) : old.alertScreenshot,
          alertQuestionId: leaveTypes.includes(type) ? (old.currentQuestionId || 1) : old.alertQuestionId,
          focusEvents: type === 'leave' || type === 'blur' || type === 'fullscreen-exit'
            ? [...old.focusEvents, { left: fmtTime(event.at) }]
            : type === 'return' || type === 'focus'
              ? old.focusEvents.map((e, i) => i === old.focusEvents.length - 1 && !e.back
                ? { ...e, back: fmtTime(event.at) } : e)
              : old.focusEvents,
          updatedAt: Date.now(),
        },
      }
    })
  }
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
  const latestScreenshot = useRef('')
  const [zoomShot, setZoomShot] = useState<{ src: string; title: string } | null>(null)
  const awayKind = useRef<IntegrityType | null>(null)
  const [integrityWarning, setIntegrityWarning] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(document.fullscreenElement))
  const [fullscreenUnsupported, setFullscreenUnsupported] = useState(false)
  const [boardExamCode, setBoardExamCode] = useState('')
  const [durationDrafts, setDurationDrafts] = useState<Record<string, string>>({})
  const [nowMs, setNowMs] = useState(Date.now())

  useEffect(() => { localStorage.setItem('ltvl-exams', JSON.stringify(exams)) }, [exams])
  useEffect(() => { localStorage.setItem('ltvl-teacher-security', JSON.stringify(teacherSecurity)) }, [teacherSecurity])
  useEffect(() => { localStorage.setItem('ltvl-students', JSON.stringify(students)) }, [students])
  useEffect(() => { localStorage.setItem('ltvl-progress-v1', JSON.stringify(progressStore)) }, [progressStore])
  useEffect(() => { localStorage.setItem('ltvl-action-log-v1', JSON.stringify(actionLog)) }, [actionLog])
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!accountId || !user) return
    const session: SessionState = { role, accountId, user, loginId, screen, currentCode }
    localStorage.setItem('ltvl-session-v1', JSON.stringify(session))
  }, [role, accountId, user, loginId, screen, currentCode])

  useEffect(() => {
    if (user && (screen === 'take' || screen === 'result') && !current) setScreen('exams')
  }, [user, screen, current])

  // Tải lại/đóng mở lại: trở về đúng câu và vị trí đang làm của tài khoản này.
  const restoredProgressKey = useRef('')
  useEffect(() => {
    if (screen !== 'take' || !progressKey || restoredProgressKey.current === progressKey) return
    restoredProgressKey.current = progressKey
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
    const timer = window.setTimeout(() => {
      const target = document.getElementById(`cau-${progress.currentQuestionId}`)
      if (progress.scrollY > 0) window.scrollTo({ top: progress.scrollY, behavior: 'auto' })
      else target?.scrollIntoView({ block: 'start' })
    }, 80)
    return () => window.clearTimeout(timer)
    // Chỉ khôi phục một lần cho mỗi lượt vào bài; không chạy lại khi đáp án thay đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, progressKey])

  useEffect(() => {
    if (screen !== 'take' || !progressKey) return
    let ticking = false
    let lastSaved = 0
    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        ticking = false
        const now = Date.now()
        if (now - lastSaved < 250) return
        lastSaved = now
        let currentQuestionId = 1
        for (const q of questions) {
          const el = document.getElementById(`cau-${q.id}`)
          if (el && el.getBoundingClientRect().top <= 180) currentQuestionId = q.id
        }
        patchProgress({ currentQuestionId, scrollY: window.scrollY })
      })
    }
    const saveNow = () => {
      // Ghi thẳng khi đóng/tải lại trang để không mất vị trí cuối.
      const store = readJson<Record<string, ProgressState>>('ltvl-progress-v1', {})
      const old = store[progressKey] ?? progress
      let currentQuestionId = old.currentQuestionId || 1
      for (const q of questions) {
        const el = document.getElementById(`cau-${q.id}`)
        if (el && el.getBoundingClientRect().top <= 180) currentQuestionId = q.id
      }
      store[progressKey] = { ...old, currentQuestionId, scrollY: window.scrollY, updatedAt: Date.now() }
      localStorage.setItem('ltvl-progress-v1', JSON.stringify(store))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('pagehide', saveNow)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', saveNow)
    }
    // patchProgress dùng progressKey hiện tại của lượt làm bài này.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, progressKey])

  // Chụp sẵn màn hình bài làm định kỳ để khi rời trang có ảnh ngay lúc đó.
  // Chỉ chụp trang bài làm này; trình duyệt không chụp được nội dung tab khác.
  useEffect(() => {
    if (screen !== 'take' || accountId === teacherId) return
    let alive = true
    const capture = async () => {
      try {
        const el = document.querySelector('.take-layout') as HTMLElement | null
        if (!el || document.hidden) return
        const { default: html2canvas } = await import('html2canvas')
        const canvas = await html2canvas(el, { scale: 0.45, logging: false, useCORS: true,
          windowWidth: document.documentElement.clientWidth,
          height: Math.min(el.scrollHeight, window.innerHeight * 1.6) })
        const out = document.createElement('canvas')
        const w = Math.min(900, canvas.width)
        out.width = w; out.height = Math.round(canvas.height * w / canvas.width)
        out.getContext('2d')?.drawImage(canvas, 0, 0, out.width, out.height)
        if (alive) latestScreenshot.current = out.toDataURL('image/jpeg', 0.62)
      } catch { /* máy không chụp được thì vẫn ghi đèn đỏ và nhật ký */ }
    }
    const first = window.setTimeout(capture, 1200)
    const timer = window.setInterval(capture, 10000)
    return () => { alive = false; window.clearTimeout(first); window.clearInterval(timer) }
  }, [screen, accountId, currentCode])

  // Kiểm soát gian lận: ghi rời trang/chuyển tab/chuyển ứng dụng/mất tập trung/toàn màn hình.
  // Trình duyệt chỉ biết học sinh rời trang, không biết em sang trang hay ứng dụng nào.
  useEffect(() => {
    if (screen !== 'take' || !current?.trackFocus || accountId === teacherId) return
    const startAway = (type: IntegrityType, detail: string) => {
      if (awayKind.current) return
      awayKind.current = type
      leftAt.current = Date.now()
      logIntegrity(type, detail)
    }
    const endAway = (type: IntegrityType) => {
      if (!awayKind.current || !leftAt.current) return
      const durationSec = Math.max(0, Math.round((Date.now() - leftAt.current) / 1000))
      awayKind.current = null
      leftAt.current = null
      logIntegrity(type, undefined, durationSec)
      setIntegrityWarning(`Em vừa rời trang làm bài ${durationSec} giây. Thầy đã ghi nhận lần rời trang này. Em ở lại trang để làm bài nhé.`)
    }
    const onVis = () => {
      if (document.hidden) startAway('leave', 'Trang làm bài bị ẩn: chuyển tab, thu nhỏ hoặc chuyển ứng dụng')
      else endAway('return')
    }
    const onBlur = () => startAway('blur', 'Cửa sổ làm bài mất tập trung')
    const onFocus = () => endAway('focus')
    const onFullscreen = () => {
      const fs = Boolean(document.fullscreenElement)
      setIsFullscreen(fs)
      if (!fs && current.mode === 'test' && current.requireFullscreen) {
        logIntegrity('fullscreen-exit', 'Thoát toàn màn hình khi đang kiểm tra')
        setIntegrityWarning('Em vừa thoát toàn màn hình. Thầy đã ghi nhận. Em bấm vào toàn màn hình để làm bài tiếp nhé.')
      } else if (fs) logIntegrity('fullscreen-enter')
    }
    const block = (type: IntegrityType, detail: string) => (e: Event) => {
      if (current.mode !== 'test') return
      e.preventDefault()
      logIntegrity(type, detail)
      setIntegrityWarning('Bài kiểm tra không cho sao chép, dán, chuột phải, in hay mở công cụ phát triển. Thầy đã ghi nhận.')
    }
    const onCopy = block('copy', 'Thử sao chép nội dung')
    const onCut = block('cut', 'Thử cắt nội dung')
    const onPaste = block('paste', 'Thử dán nội dung')
    const onContext = block('contextmenu', 'Thử mở menu chuột phải')
    const onBeforePrint = block('print', 'Thử in trang')
    const onKey = (e: KeyboardEvent) => {
      if (current.mode !== 'test') return
      const k = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey
      const blocked = e.key === 'F12'
        || (mod && ['c', 'v', 'x', 'p', 's', 'u'].includes(k))
        || (mod && e.shiftKey && ['i', 'j', 'c'].includes(k))
      if (!blocked) return
      e.preventDefault()
      logIntegrity(k === 'p' ? 'print' : 'shortcut', `Phím tắt ${e.key}`)
      setIntegrityWarning('Bài kiểm tra không cho dùng phím tắt này. Thầy đã ghi nhận.')
    }
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('blur', onBlur)
    window.addEventListener('focus', onFocus)
    document.addEventListener('fullscreenchange', onFullscreen)
    document.addEventListener('copy', onCopy)
    document.addEventListener('cut', onCut)
    document.addEventListener('paste', onPaste)
    document.addEventListener('contextmenu', onContext)
    window.addEventListener('beforeprint', onBeforePrint)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('blur', onBlur)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('fullscreenchange', onFullscreen)
      document.removeEventListener('copy', onCopy)
      document.removeEventListener('cut', onCut)
      document.removeEventListener('paste', onPaste)
      document.removeEventListener('contextmenu', onContext)
      window.removeEventListener('beforeprint', onBeforePrint)
      document.removeEventListener('keydown', onKey, true)
    }
    // logIntegrity dùng progressKey/current của lượt làm bài hiện tại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, current?.code, current?.mode, current?.trackFocus, current?.requireFullscreen, progressKey, accountId])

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
    const nextAccountId = role === 'teacher' ? teacherId : loginId.trim().toLowerCase()
    setAccountId(nextAccountId)
    setUser(role === 'teacher'
      ? teacherId
      : nextAccountId === 'demo123'
        ? 'Học sinh demo'
        : loginId.trim())
    setLoginPass('')
    setLoginCode('')
    if (role === 'teacher') {
      setScreen('teacher')
    } else {
      const prefix = `${nextAccountId.toLowerCase()}::`
      const latest = Object.entries(progressStore)
        .filter(([key]) => key.startsWith(prefix))
        .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))[0]
      const latestCode = latest?.[0].slice(prefix.length) ?? ''
      if (latest && exams.some((exam) => exam.code === latestCode)) {
        restoredProgressKey.current = ''
        setCurrentCode(latestCode)
        setScreen(latest[1].result ? 'result' : 'take')
      } else {
        setCurrentCode('')
        setScreen('exams')
      }
    }
  }
  const logout = () => {
    // Chỉ thoát tài khoản. Tiến độ theo học sinh/bài vẫn giữ trên máy.
    localStorage.removeItem('ltvl-session-v1')
    restoredProgressKey.current = ''
    setAccountId('')
    setUser('')
    setLoginPass('')
    setLoginCode('')
    setCurrentCode('')
    setScreen('home')
  }
  const startExam = (exam: Exam) => {
    const key = accountId ? `${accountId.toLowerCase()}::${exam.code}` : ''
    const existing = key ? progressStore[key] : undefined
    if (accountId !== teacherId && !exam.sessionOpen && !existing?.enteredAt) {
      alert('Thầy chưa mở phiên làm bài này. Em chờ thầy mở phiên rồi vào nhé.')
      return
    }
    if (accountId !== teacherId && (existing?.manualLocked || existing?.locked)) {
      alert('Bài của em đang tạm khóa. Em báo thầy mở khóa, tiến độ của em vẫn còn nguyên nhé.')
      return
    }
    if (key && accountId !== teacherId) {
      const nowIso = new Date().toISOString()
      setProgressStore((store) => {
        const old: ProgressState = { ...emptyProgress(), ...store[key] }
        const retake = Boolean(old.result)
        return { ...store, [key]: { ...old,
          enteredAt: old.enteredAt || nowIso,
          startedAt: retake || !old.startedAt ? nowIso : old.startedAt,
          submittedAt: retake ? '' : old.submittedAt,
          submitReason: retake ? '' : old.submitReason,
          warned5: retake ? false : old.warned5,
          warned1: retake ? false : old.warned1,
          updatedAt: Date.now() } }
      })
      logAction(existing?.startedAt && !existing.result ? 'Vào lại bài, giữ nguyên giờ' : 'Vào bài, bắt đầu tính giờ',
        `Thời gian làm bài ${exam.durationMinutes ?? 60} phút`, exam.code, accountId)
    }
    if (key && !progressStore[key]) {
      // Chuyển đáp án của bản cũ (chưa tách theo học sinh) vào đúng lượt đầu tiên mở bài.
      const legacy = readJson<Record<string, string>>('ltvl-answers', {})
      if (Object.keys(legacy).length) {
        setProgressStore((store) => store[key] ? store : {
          ...store, [key]: { ...emptyProgress(), answers: legacy },
        })
        localStorage.removeItem('ltvl-answers')
      }
    }
    if (key && progressStore[key]?.result) {
      setProgressStore((store) => store[key]
        ? { ...store, [key]: { ...store[key], result: null, updatedAt: Date.now() } }
        : store)
    }
    restoredProgressKey.current = ''
    setCurrentCode(exam.code)
    setScreen('take')
  }
  const gradeAndSubmit = (reason: 'manual' | 'timeout') => {
    if (progress.result) return
    let score = 0
    for (const q of questions) for (const item of q.items) {
      if (item.kind === 'text') continue
      if (isCorrect(answers[item.id] ?? '', item.answer, item.accept)) score++
    }
    patchProgress({ result: { score, total: totalGraded }, submittedAt: new Date().toISOString(), submitReason: reason })
    logAction(reason === 'timeout' ? 'Hết giờ, tự nộp bài' : 'Nộp bài', `${score}/${totalGraded} ý`)
    setScreen('result')
  }
  const submit = () => {
    const missing = totalItems - answered
    if (missing > 0 && !confirm(`Còn ${missing} ý chưa làm. Vẫn nộp bài?`)) return
    gradeAndSubmit('manual')
  }
  const durationMinutes = current?.durationMinutes ?? 60
  const startedMs = progress.startedAt ? new Date(progress.startedAt).getTime() : 0
  const remainingSec = startedMs ? durationMinutes * 60 - (nowMs - startedMs) / 1000 : durationMinutes * 60
  useEffect(() => {
    if (screen === 'take' && current && accountId && accountId !== teacherId && !progress.startedAt && !progress.result) {
      patchProgress({ startedAt: progress.enteredAt || new Date().toISOString(), enteredAt: progress.enteredAt || new Date().toISOString() })
    }
    // Khởi tạo giờ cho lượt bài cũ chưa có mốc bắt đầu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, current?.code, progressKey, progress.startedAt, progress.result])
  useEffect(() => {
    if (screen !== 'take' || !current || accountId === teacherId || !progress.startedAt || progress.result) return
    if (remainingSec <= 300 && remainingSec > 60 && !progress.warned5) {
      patchProgress({ warned5: true })
      setIntegrityWarning('Còn 5 phút nữa là hết giờ. Em kiểm tra lại bài và chuẩn bị nộp nhé.')
      logAction('Cảnh báo còn 5 phút')
    }
    if (remainingSec <= 60 && remainingSec > 0 && !progress.warned1) {
      patchProgress({ warned1: true })
      setIntegrityWarning('Còn 1 phút nữa là hết giờ. Hết giờ bài sẽ tự nộp.')
      logAction('Cảnh báo còn 1 phút')
    }
    if (remainingSec <= 0) gradeAndSubmit('timeout')
    // Chỉ chạy theo đồng hồ đếm ngược của lượt bài hiện tại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMs, screen, current?.code, progress.startedAt, progress.result, remainingSec])
  const patchExam = (code: string, patch: Partial<Exam>) =>
    setExams((list) => list.map((e) => (e.code === code ? { ...e, ...patch } : e)))
  const setSessionOpen = (exam: Exam, open: boolean) => {
    patchExam(exam.code, { sessionOpen: open })
    logAction(open ? 'Mở phiên bài tập' : 'Tắt phiên bài tập', exam.name, exam.code, undefined, teacherId)
  }
  const saveDuration = (exam: Exam) => {
    const minutes = Math.max(1, Math.min(180, Math.round(Number(durationDrafts[exam.code] ?? exam.durationMinutes ?? 60) || 60)))
    patchExam(exam.code, { durationMinutes: minutes })
    setDurationDrafts((old) => ({ ...old, [exam.code]: String(minutes) }))
    logAction('Đổi thời gian làm bài', `${exam.durationMinutes ?? 60} phút → ${minutes} phút`, exam.code, undefined, teacherId)
    setSecurityMsg(`Đã lưu thời gian làm bài ${minutes} phút cho bài này. Học sinh đang làm sẽ thấy giờ còn lại đổi theo, không bị tính lại từ đầu.`)
  }
  const enterFullscreen = async () => {
    try {
      if (!document.documentElement.requestFullscreen) throw new Error('unsupported')
      await document.documentElement.requestFullscreen()
      setIsFullscreen(true)
    } catch {
      setFullscreenUnsupported(true)
      setIntegrityWarning('Máy này không mở được toàn màn hình. Em vẫn ở lại trang này để làm bài, thầy vẫn ghi nhận khi em rời trang.')
    }
  }
  const unlockProgress = (key: string) => {
    setProgressStore((store) => {
      const old: ProgressState = { ...emptyProgress(), ...store[key] }
      return {
        ...store,
        [key]: {
          ...old, locked: false, manualLocked: false, unlockedAtLeaveCount: countLeaves(old.integrityEvents),
          integrityEvents: [...old.integrityEvents, {
            id: `${Date.now()}-unlock`, type: 'unlocked' as IntegrityType,
            at: new Date().toISOString(), detail: 'Thầy mở khóa để học sinh làm tiếp, tiến độ giữ nguyên',
          }],
          updatedAt: Date.now(),
        },
      }
    })
    logAction('Mở khóa học sinh', undefined, key.split('::')[1], key.split('::')[0], teacherId)
    setSecurityMsg('Đã mở khóa. Học sinh đăng nhập lại sẽ làm tiếp đúng tiến độ cũ.')
  }

  const setStudentAccess = (studentId: string, examCode: string, locked: boolean) => {
    const key = `${studentId.toLowerCase()}::${examCode}`
    setProgressStore((store) => {
      const old: ProgressState = { ...emptyProgress(), ...store[key] }
      return { ...store, [key]: { ...old, manualLocked: locked, locked: locked ? old.locked : false,
        unlockedAtLeaveCount: locked ? old.unlockedAtLeaveCount : countLeaves(old.integrityEvents),
        integrityEvents: [...old.integrityEvents, { id: `${Date.now()}-${locked ? 'lock' : 'unlock'}`,
          type: locked ? 'locked' as IntegrityType : 'unlocked' as IntegrityType,
          at: new Date().toISOString(), detail: locked ? 'Thầy khóa học sinh này, tiến độ giữ nguyên' : 'Thầy cho phép học sinh làm tiếp, tiến độ giữ nguyên' }],
        updatedAt: Date.now() } }
    })
    logAction(locked ? 'Khóa học sinh' : 'Cho phép học sinh làm tiếp', undefined, examCode, studentId, teacherId)
    setSecurityMsg(locked ? 'Đã khóa học sinh này. Tiến độ vẫn còn nguyên.' : 'Đã cho phép học sinh làm tiếp đúng tiến độ cũ.')
  }
  const acknowledgeAlert = (key: string) => {
    logAction('Xác nhận cảnh báo, tắt đèn đỏ', undefined, key.split('::')[1], key.split('::')[0], teacherId)
    setProgressStore((store) => {
      const old: ProgressState = { ...emptyProgress(), ...store[key] }
      return { ...store, [key]: { ...old, alertActive: false, alertScreenshot: '', alertQuestionId: 0,
        integrityEvents: [...old.integrityEvents, { id: `${Date.now()}-ack`, type: 'acknowledged' as IntegrityType,
          at: new Date().toISOString(), detail: 'Thầy đã xem và xác nhận cảnh báo rời trang' }],
        updatedAt: Date.now() } }
    })
  }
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
          <button className={role === 'student' ? 'active' : ''} onClick={() => {
            if (!user) { setRole('student'); setScreen('home') }
            else if (accountId === teacherId) { setRole('student'); setScreen(currentCode ? 'take' : 'exams') }
            else { setRole('student'); setScreen(currentCode ? 'take' : 'exams') }
          }}>Học sinh</button>
          <button className={role === 'teacher' ? 'active' : ''} onClick={() => {
            if (!user) { setRole('teacher'); setScreen('home') }
            else if (accountId === teacherId) { setRole('teacher'); setScreen('teacher') }
            else alert('Em đang đăng nhập học sinh. Em đăng xuất trước nếu thầy cần vào khu vực giáo viên nhé.')
          }}>Giáo viên</button>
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
          <button onClick={logout}>Đăng xuất</button>
          {exams.filter((e) => e.visible).map((exam) => (
            <article key={exam.code} className="exam-row">
              <div>
                <strong>{exam.name}</strong>
                <p className="muted">{exam.code} · Lớp {exam.className} · {exam.mode === 'practice' ? 'Luyện tập (mở gợi ý)' : 'Kiểm tra (khóa gợi ý)'}
                  {' · '}{exam.sessionOpen ? 'Phiên đang mở' : 'Phiên chưa mở, em chờ thầy nhé'} · Thời gian làm bài {exam.durationMinutes ?? 60} phút</p>
              </div>
              <button className="primary" onClick={() => startExam(exam)}
                disabled={!exam.sessionOpen && !progressStore[`${accountId.toLowerCase()}::${exam.code}`]?.enteredAt}>
                {exam.sessionOpen || progressStore[`${accountId.toLowerCase()}::${exam.code}`]?.enteredAt ? 'Làm bài' : 'Chờ thầy mở phiên'}</button>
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
              <button onClick={logout}>Đăng xuất</button>
            </div>
            <div className={`timer ${remainingSec <= 60 ? 'danger' : remainingSec <= 300 ? 'warning' : ''}`} role="timer" aria-live="polite">
              <span>Thời gian còn lại</span><strong>{fmtClock(remainingSec)}</strong>
              <span>{durationMinutes} phút cho bài này</span>
            </div>
            <div className="progress-wrap">
              <div className="progress"><span style={{ width: `${(answered / totalItems) * 100}%` }} /></div>
              <p className="muted">{answered}/{totalItems} ý ({totalGraded} ý có điểm + 1 câu kết luận thầy đọc riêng)
                {savedAt && ` · Bài đã được lưu lúc ${savedAt}`}</p>
              {current.trackFocus && (
                <p className="integrity-count">Rời trang: {countLeaves(progress.integrityEvents)} lần
                  {current.mode === 'test' && current.maxLeave > 0
                    && ` · Rời trang đến ${current.maxLeave} lần bài sẽ tạm khóa`}</p>
              )}
              {integrityWarning && (
                <div className="integrity-warning" role="alert">
                  <strong>Nhắc em:</strong> {integrityWarning}
                  <button onClick={() => setIntegrityWarning('')}>Em đã hiểu</button>
                </div>
              )}
              <nav className="qmap" aria-label="Danh sách câu">
                {questions.map((q) => (
                  <a key={q.id} href={`#cau-${q.id}`} onClick={() => patchProgress({ currentQuestionId: q.id })}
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
            <button className="primary big" onClick={submit} disabled={progress.locked || progress.manualLocked}>Nộp bài</button>
            {(progress.locked || progress.manualLocked) && accountId !== teacherId && (
              <div className="overlay" role="alertdialog" aria-modal="true" aria-label="Bài tạm khóa">
                <div className="dialog">
                  <h3>Bài của em đang tạm khóa</h3>
                  <p>{progress.manualLocked ? "Thầy đang tạm khóa bài của em." : "Em đã rời trang đến số lần thầy đặt."} Bài làm và tiến độ của em vẫn được giữ nguyên.</p>
                  <p className="muted">Em báo thầy mở khóa rồi đăng nhập lại để làm tiếp đúng chỗ cũ nhé.</p>
                  <button onClick={logout}>Đăng xuất</button>
                </div>
              </div>
            )}
            {!progress.locked && !progress.manualLocked && current.mode === 'test' && current.requireFullscreen
              && !isFullscreen && !fullscreenUnsupported && accountId !== teacherId && (
              <div className="overlay" role="dialog" aria-modal="true" aria-label="Vào toàn màn hình">
                <div className="dialog">
                  <h3>Em vào toàn màn hình để làm bài kiểm tra nhé</h3>
                  <p className="muted">Khi làm bài kiểm tra, em ở lại trang này. Rời trang, chuyển tab, chuyển ứng dụng hay thoát toàn màn hình đều được ghi lại cho thầy.</p>
                  <button className="primary big" onClick={enterFullscreen}>Vào toàn màn hình và làm bài</button>
                </div>
              </div>
            )}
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
          <button onClick={logout}>Đăng xuất</button>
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
                <label><input type="checkbox" checked={exam.sessionOpen}
                  onChange={(e) => setSessionOpen(exam, e.target.checked)} /> Mở phiên cho học sinh vào làm</label>
                <label>Thời gian làm bài (phút)
                  <span className="pass-row">
                    <input type="number" min={1} max={180} value={durationDrafts[exam.code] ?? String(exam.durationMinutes ?? 60)}
                      onChange={(e) => setDurationDrafts((old) => ({ ...old, [exam.code]: e.target.value }))} />
                    <button onClick={() => saveDuration(exam)}>Lưu thời gian</button>
                  </span>
                </label>
                <label><input type="checkbox" checked={exam.visible}
                  onChange={(e) => patchExam(exam.code, { visible: e.target.checked })} /> Hiện cho học sinh</label>
                <label><input type="checkbox" checked={exam.mode === 'practice'}
                  onChange={(e) => patchExam(exam.code, { mode: e.target.checked ? 'practice' : 'test' })} /> Luyện tập (mở gợi ý)</label>
                <label><input type="checkbox" checked={exam.allowBook}
                  onChange={(e) => patchExam(exam.code, { allowBook: e.target.checked })} /> Cho xem sách</label>
                <label><input type="checkbox" checked={exam.trackFocus}
                  onChange={(e) => patchExam(exam.code, { trackFocus: e.target.checked })} /> Ghi nhận rời trang, chuyển tab, chuyển ứng dụng</label>
                <label><input type="checkbox" checked={exam.requireFullscreen}
                  onChange={(e) => patchExam(exam.code, { requireFullscreen: e.target.checked })} /> Bài kiểm tra yêu cầu toàn màn hình</label>
                <label>Rời trang đến số lần này thì tạm khóa (0 là không khóa)
                  <input type="number" min={0} max={20} value={exam.maxLeave}
                    onChange={(e) => patchExam(exam.code, {
                      maxLeave: Math.max(0, Math.min(20, Number(e.target.value) || 0)),
                    })} />
                </label>
                <button onClick={() => { setRole('student'); startExam(exam) }}>Xem như học sinh</button>
              </div>
            </article>
          ))}
          <section className="panel">
            <h3>Bảng quản lý trực tiếp</h3>
            <p className="muted">Đèn xanh là đang làm, đèn xám là chưa vào, dấu ✓ là đã nộp. Học sinh mở tab khác hoặc rời trang thì dòng của em sáng đèn đỏ kèm số lần và thời gian; em quay lại đèn đỏ vẫn giữ, thầy bấm xác nhận mới tắt. Ảnh kèm theo là màn hình bài làm lúc rời trang; trình duyệt không chụp được nội dung tab khác.</p>
            <label>Bài đang theo dõi
              <select value={boardExamCode || exams[0]?.code || ''} onChange={(e) => setBoardExamCode(e.target.value)}>
                {exams.map((e) => <option key={e.code} value={e.code}>{e.name} — {e.sessionOpen ? 'phiên đang mở' : 'phiên đang đóng'}</option>)}
              </select>
            </label>
            {(() => {
              const exam = exams.find((e) => e.code === (boardExamCode || exams[0]?.code)) ?? exams[0]
              if (!exam) return null
              const ids = new Map<string, string>()
              students.forEach((st) => ids.set(st.id.toLowerCase(), st.name))
              Object.keys(progressStore).forEach((key) => {
                const [sid, code] = key.split('::')
                if (code === exam.code && sid !== teacherId && !ids.has(sid)) ids.set(sid, sid)
              })
              const rows = [...ids.entries()].map(([sid, name]) => {
                const key = `${sid}::${exam.code}`
                const p: ProgressState = { ...emptyProgress(), ...progressStore[key] }
                const done = Object.values(p.answers).filter((v) => v.trim()).length
                const status = p.result ? 'submitted' : p.enteredAt || done > 0 ? 'doing' : 'not-entered'
                return { sid, name, key, p, done, status }
              })
              const counts = {
                notEntered: rows.filter((r) => r.status === 'not-entered').length,
                doing: rows.filter((r) => r.status === 'doing').length,
                submitted: rows.filter((r) => r.status === 'submitted').length,
                alerts: rows.filter((r) => r.p.alertActive).length,
              }
              return (
                <>
                  <div className="stats">
                    <div><strong>{counts.notEntered}</strong><span>chưa vào</span></div>
                    <div><strong>{counts.doing}</strong><span>đang làm</span></div>
                    <div><strong>{counts.submitted}</strong><span>đã nộp</span></div>
                    <div><strong>{counts.alerts}</strong><span>đèn đỏ chờ thầy xác nhận</span></div>
                  </div>
                  <div className="dialog-actions">
                    <button className="primary" onClick={() => setSessionOpen(exam, true)}>Mở phiên bài này</button>
                    <button onClick={() => {
                      setSessionOpen(exam, false)
                      setSecurityMsg('Đã đóng phiên cả lớp cho bài này. Học sinh chưa vào sẽ không vào mới được; tiến độ đã làm vẫn giữ nguyên.')
                    }}>Đóng phiên cả lớp</button>
                  </div>
                  <div className="board-wrap">
                    <table className="board-table">
                      <thead><tr><th>Trạng thái</th><th>Học sinh</th><th>Tiến độ</th><th>Giờ còn lại</th><th>Điểm</th><th>Rời trang</th><th>Cảnh báo</th><th>Thầy xử lý</th></tr></thead>
                      <tbody>
                        {rows.map(({ sid, name, key, p, done, status }) => {
                          const leaves = countLeaves(p.integrityEvents)
                          const warnings = p.integrityEvents.filter((e) => !['return', 'focus', 'fullscreen-enter', 'acknowledged'].includes(e.type)).length
                          const lastLeave = [...p.integrityEvents].reverse().find((e) => leaveTypes.includes(e.type))
                          const light = p.alertActive ? 'red' : status === 'doing' ? 'green' : status === 'submitted' ? 'done' : 'gray'
                          return (
                            <tr key={key} className={p.alertActive ? 'alert-row' : ''}>
                              <td><span className={`status-light ${light}`}>{status === 'submitted' && !p.alertActive ? '✓' : ''}</span>
                                {p.alertActive ? 'Cảnh báo rời trang' : status === 'submitted' ? 'Đã nộp' : status === 'doing' ? 'Đang làm' : 'Chưa vào'}
                                {(p.locked || p.manualLocked) && ' · Đang khóa'}</td>
                              <td><strong>{name}</strong><br /><span className="muted">{sid}</span></td>
                              <td>{done}/{totalItems} ý</td>
                              <td>{p.startedAt && !p.result ? fmtClock((exam.durationMinutes ?? 60) * 60 - (nowMs - new Date(p.startedAt).getTime()) / 1000) : p.result ? (p.submitReason === 'timeout' ? 'Hết giờ tự nộp' : 'Đã nộp') : 'Chưa tính giờ'}</td>
                              <td>{p.result ? `${p.result.score}/${p.result.total} · ${(p.result.score * 10 / p.result.total).toFixed(1).replace('.', ',')}` : '—'}</td>
                              <td>{leaves} lần{lastLeave && <><br /><span className="muted">{fmtTime(lastLeave.at)}</span></>}</td>
                              <td>{warnings} cảnh báo{p.alertActive && p.lastAlertAt && <><br /><strong className="bad">Đèn đỏ từ {fmtTime(p.lastAlertAt)}</strong>
                                <br /><span className="muted">{name} · Câu {p.alertQuestionId || '—'} · Ảnh bài làm lúc rời trang, không phải nội dung tab khác</span>
                                {p.alertScreenshot
                                  ? <button className="shot-thumb" onClick={() => setZoomShot({ src: p.alertScreenshot, title: `${name} · Câu ${p.alertQuestionId || '—'} · ${fmtTime(p.lastAlertAt)}` })}>
                                      <img src={p.alertScreenshot} alt={`Màn hình bài làm của ${name} lúc rời trang`} />
                                      <span>Bấm xem phóng to</span>
                                    </button>
                                  : <><br /><span className="muted">Máy chưa chụp được ảnh, vẫn có đèn đỏ và nhật ký.</span></>}
                              </>}</td>
                              <td><div className="board-actions">
                                {p.alertActive && <button className="primary" onClick={() => acknowledgeAlert(key)}>Thầy xác nhận, tắt đèn đỏ</button>}
                                {(p.locked || p.manualLocked)
                                  ? <button onClick={() => setStudentAccess(sid, exam.code, false)}>Mở khóa / cho phép</button>
                                  : <button onClick={() => setStudentAccess(sid, exam.code, true)}>Khóa học sinh này</button>}
                              </div></td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            })()}
          </section>
          <section className="panel">
            <h3>Nhật ký hành động</h3>
            <p className="muted">Lưu mở/tắt phiên, đổi thời gian, học sinh vào bài, rời/quay lại trang, khóa/mở khóa, nộp bài và hết giờ tự nộp.</p>
            {actionLog.length === 0 ? <p>Chưa có hành động nào được ghi.</p> : (
              <ul className="action-log">
                {actionLog.slice(0, 100).map((e) => (
                  <li key={e.id}>{fmtTime(e.at)} — <strong>{e.action}</strong>
                    {e.studentId && ` · Học sinh ${e.studentId}`}
                    {e.examCode && ` · ${e.examCode}`}
                    {e.detail && ` · ${e.detail}`}
                    {` · Người thực hiện: ${e.actor}`}</li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel">
            <h3>Nhật ký rời trang của học sinh</h3>
            <p className="muted">Ghi thời điểm, thời lượng và số lần rời trang, chuyển tab, chuyển ứng dụng, mất tập trung, thoát toàn màn hình, sao chép, dán, chuột phải, phím tắt và in. Trình duyệt không biết học sinh sang trang nào và không chặn được điện thoại hay máy khác.</p>
            {Object.entries(progressStore)
              .filter(([, p]) => (p.integrityEvents?.length ?? 0) > 0 || p.locked)
              .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))
              .map(([key, p]) => {
                const [studentId, examCode] = key.split('::')
                const events = p.integrityEvents ?? []
                return (
                  <article key={key} className="exam-row integrity-log">
                    <div>
                      <strong>{studentId}</strong>
                      <p className="muted">{examCode} · Rời trang {countLeaves(events)} lần
                        {p.locked ? ' · Đang tạm khóa, chờ thầy mở' : ''}</p>
                      <ul>
                        {events.slice().reverse().map((e) => (
                          <li key={e.id}>{fmtTime(e.at)} — {integrityLabels[e.type]}
                            {e.durationSec !== undefined && ` · ${e.durationSec} giây`}
                            {e.detail && ` · ${e.detail}`}</li>
                        ))}
                      </ul>
                    </div>
                    {p.locked && <button className="primary" onClick={() => unlockProgress(key)}>Mở khóa cho học sinh làm tiếp</button>}
                  </article>
                )
              })}
            {Object.values(progressStore).every((p) => !(p.integrityEvents?.length) && !p.locked)
              && <p>Chưa có học sinh nào rời trang trong các lượt làm bài trên máy này.</p>}
          </section>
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
          <button onClick={logout}>Đăng xuất giáo viên</button>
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
      {zoomShot && (
        <div className="dialog-backdrop" onClick={() => setZoomShot(null)}>
          <div className="dialog shot-dialog" onClick={(e) => e.stopPropagation()}>
            <h3>Ảnh bài làm lúc rời trang</h3>
            <p className="muted">{zoomShot.title}. Đây là màn hình trang làm bài, trình duyệt không chụp được nội dung tab khác.</p>
            <img className="shot-large" src={zoomShot.src} alt="Ảnh bài làm lúc rời trang phóng to" />
            <div className="dialog-actions"><button className="primary" onClick={() => setZoomShot(null)}>Đóng ảnh</button></div>
          </div>
        </div>
      )}
    </div>
  )
}
