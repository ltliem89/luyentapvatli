import { useEffect, useMemo, useRef, useState } from 'react'
import { Exam, SampleStudent, classRoster, demoStudentIds, initialExams, questions, sampleStudents, teacherId, teacherSamplePassword, totalGraded, conclusionItemId } from './data'
import QuestionIllustration from './illustrations'
import { isCorrectAnswer, matchChoiceOption } from './answerRecognition.js'

type Role = 'student' | 'teacher'
type Screen = 'home' | 'exams' | 'take' | 'result' | 'teacher'
interface SessionState { role: Role; accountId: string; user: string; loginId: string; screen: Screen; currentCode: string; sessionId?: string; expiresAt?: number }
interface ActiveSession { sessionId: string; accountId: string; user: string; startedAt: number; lastSeenAt: number; expiresAt: number; examCode: string; screen: Screen; status: 'active' | 'revoked' | 'expired'; deviceLabel: string }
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
  revision?: number
  syncStatus?: 'saved' | 'queued' | 'syncing' | 'synced' | 'server' | 'offline' | 'error'
  lastSyncedAt?: string
  teacherReceivedAt?: string
  receiptId?: string
  serverReceivedAt?: string
  syncDetail?: string
  flaggedQuestionIds?: number[]
  scratchNotes?: string
  submissionId?: string
  submittedRevision?: number
}
const emptyProgress = (): ProgressState => ({
  answers: {}, currentQuestionId: 1, scrollY: 0, showBook: false,
  focusEvents: [], integrityEvents: [], locked: false, manualLocked: false, alertActive: false, lastAlertAt: '', alertScreenshot: '', alertQuestionId: 0, enteredAt: '', unlockedAtLeaveCount: 0,
  result: null, startedAt: '', submittedAt: '', submitReason: '', warned5: false, warned1: false,
  savedAt: '', updatedAt: 0, revision: 0, syncStatus: 'saved', lastSyncedAt: '', teacherReceivedAt: '', receiptId: '', serverReceivedAt: '',
  syncDetail: '', flaggedQuestionIds: [], scratchNotes: '', submissionId: '', submittedRevision: 0,
})
interface SyncItemStat {
  itemId: string
  questionId: number
  part: string
  chosen: string
  correct: boolean
  graded: boolean
}
interface SyncEntry {
  id: string
  key: string
  revision: number
  type: 'progress' | 'submit'
  studentId: string
  studentName: string
  className: string
  examCode: string
  examName: string
  mode: 'practice' | 'test'
  source: 'WEB'
  submissionId: string
  submittedAt: string
  score: number | null
  total: number
  itemStats: SyncItemStat[]
  leaveCount: number
  payload: ProgressState
  createdAt: number
  attempts: number
  nextRetryAt: number
  lastError?: string
}
const integrityLabels: Record<IntegrityType, string> = {
  leave: 'Rời trang / chuyển tab', return: 'Quay lại trang làm bài',
  blur: 'Mất tập trung / chuyển ứng dụng', focus: 'Quay lại cửa sổ làm bài',
  'fullscreen-exit': 'Thoát toàn màn hình', 'fullscreen-enter': 'Vào toàn màn hình',
  copy: 'Sao chép', cut: 'Cắt nội dung', paste: 'Dán nội dung',
  contextmenu: 'Mở menu chuột phải', shortcut: 'Phím tắt bị chặn', print: 'In trang',
  locked: 'Tạm khóa bài', unlocked: 'Thầy mở khóa', acknowledged: 'Thầy đã xác nhận cảnh báo',
}
const leaveTypes: IntegrityType[] = ['leave', 'blur', 'fullscreen-exit']
const countLeaves = (events: IntegrityEvent[] = []) => {
  // Gộp rời trang/chuyển tab/thoát toàn màn hình xảy ra cùng lúc thành một lần.
  let count = 0; let last = -Infinity
  for (const e of events.filter((x) => leaveTypes.includes(x.type))) {
    const at = new Date(e.at).getTime()
    if (at - last > 2000) count++
    last = Math.max(last, at)
  }
  return count
}
type SessionStatus = 'closed' | 'open' | 'expired'
const examSessionStatus = (exam: Exam, now = Date.now()): SessionStatus => {
  if (!exam.sessionOpen) return 'closed'
  if (exam.sessionEndsAt && new Date(exam.sessionEndsAt).getTime() <= now) return 'expired'
  return 'open'
}
const sessionStatusText = (exam: Exam, now = Date.now()) =>
  examSessionStatus(exam, now) === 'open' ? 'Phiên đang mở'
    : examSessionStatus(exam, now) === 'expired' ? 'Phiên đã hết giờ, chờ thầy mở phiên mới'
      : 'Phiên chưa mở, em chờ thầy nhé'
const fmtClock = (totalSec: number) => {
  const sec = Math.max(0, Math.ceil(totalSec))
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
}
const fmtTime = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('vi-VN')
}
const fmtHour = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
// Một hạn chót duy nhất cho học sinh và bảng giáo viên: vào muộn vẫn kết thúc cùng giờ với cả lớp.
const deadlineFor = (exam: Exam, startedAt?: string) => {
  const startedMs = startedAt ? new Date(startedAt).getTime() : 0
  const own = startedMs ? startedMs + (exam.durationMinutes ?? 45) * 60000 : 0
  const session = exam.sessionEndsAt ? new Date(exam.sessionEndsAt).getTime() : 0
  return own && session ? Math.min(own, session) : own || session
}
class FetchTimeoutError extends Error {}
async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (error) {
    if (controller.signal.aborted) throw new FetchTimeoutError('timeout')
    throw error
  } finally {
    window.clearTimeout(timer)
  }
}
// Máy tính trong trang: tự phân tích biểu thức, không dùng eval.
function evaluateExpression(raw: string): number {
  const text = raw.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s+/g, '')
  if (!text) throw new Error('empty')
  let pos = 0
  const peek = () => text[pos] ?? ''
  const parseNumber = (): number => {
    if (peek() === '√') { pos++; return Math.sqrt(parsePrimary()) }
    const match = text.slice(pos).match(/^(?:\d+(?:\.\d*)?|\.\d+)/)
    if (!match) throw new Error('number')
    pos += match[0].length
    return Number(match[0])
  }
  const parsePrimary = (): number => {
    if (peek() === '(') {
      pos++
      const value = parseExpr()
      if (peek() !== ')') throw new Error('paren')
      pos++
      return value
    }
    if (peek() === '-') { pos++; return -parsePrimary() }
    if (peek() === '+') { pos++; return parsePrimary() }
    return parseNumber()
  }
  const parsePower = (): number => {
    let value = parsePrimary()
    while (peek() === '^') { pos++; value = value ** parsePrimary() }
    return value
  }
  const parseTerm = (): number => {
    let value = parsePower()
    while (peek() === '*' || peek() === '/') {
      const op = text[pos++]
      const rhs = parsePower()
      if (op === '/' && rhs === 0) throw new Error('div0')
      value = op === '*' ? value * rhs : value / rhs
    }
    return value
  }
  const parseExpr = (): number => {
    let value = parseTerm()
    while (peek() === '+' || peek() === '-') {
      const op = text[pos++]
      const rhs = parseTerm()
      value = op === '+' ? value + rhs : value - rhs
    }
    return value
  }
  const result = parseExpr()
  if (pos !== text.length || !Number.isFinite(result)) throw new Error('invalid')
  return result
}
// Làm tròn kết quả máy tính: 10 chữ số có nghĩa, bỏ số 0 thừa ở cuối, dấu phẩy thập phân.
// 0,1 + 0,2 hiện 0,3 (không hiện 0,30000000000000004); 1/3 hiện ≈ 0,3333333333.
function formatCalcResult(value: number): string {
  if (value === 0) return '= 0'
  const rounded = Number(value.toPrecision(10))
  const text = String(rounded).replace('.', ',')
  const approx = Math.abs(rounded - value) > 1e-12 * Math.max(1, Math.abs(value))
  return `${approx ? '≈' : '='} ${text}`
}
function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback }
  catch { return fallback }
}
const restoredSession = readJson<SessionState | null>('ltvl-session-v1', null)
// Phiên giáo viên KHÔNG khôi phục chỉ từ localStorage (sửa tay là vào được khu giáo viên).
// Chỉ khôi phục khi tab này còn bằng chứng đăng nhập giáo viên trong sessionStorage:
// tài khoản mẫu/demo còn hạn, hoặc mã máy chủ sẽ được kiểm tra lại với máy chủ ở dưới.
const TEACHER_PROOF_KEY = 'ltvl-teacher-proof-v1'
const TEACHER_SAMPLE_HASH_KEY = 'ltvl-teacher-sample-hash-v1'
interface TeacherProof { accountId: string; method: 'server' | 'sample'; expiresAt: number }
function readTeacherProof(): TeacherProof | null {
  try {
    const proof = JSON.parse(sessionStorage.getItem(TEACHER_PROOF_KEY) ?? '') as TeacherProof
    return proof.accountId?.toLowerCase() === teacherId
      && (proof.method === 'server' || proof.method === 'sample')
      && proof.expiresAt > Date.now() ? proof : null
  } catch { return null }
}
const restoredTeacherProof = readTeacherProof()
const restoredIsTeacher = restoredSession?.accountId?.toLowerCase() === teacherId
const validSession = restoredSession?.accountId && restoredSession.user
  && (!restoredIsTeacher || restoredTeacherProof) ? restoredSession : null
const teacherSessionDropped = Boolean(restoredIsTeacher && restoredSession?.accountId && !restoredTeacherProof)
const teacherRestorePendingInitial = Boolean(validSession && restoredIsTeacher
  && restoredTeacherProof?.method === 'server')
// Mật khẩu giáo viên mẫu/demo: mặc định trong data.ts, thầy đổi trên máy này thì lưu bản băm.
async function sha256Hex(text: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('no-subtle-crypto')
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
async function teacherSamplePasswordOk(password: string): Promise<boolean> {
  const savedHash = localStorage.getItem(TEACHER_SAMPLE_HASH_KEY)
  if (!savedHash) return password === teacherSamplePassword
  try { return await sha256Hex(password) === savedHash } catch { return false }
}

const PROGRESS_KEYS = ['ltvl-progress-v1', 'ltvl-progress-v2']
function mergeProgressStores(...stores: Record<string, ProgressState>[]) {
  const merged: Record<string, ProgressState> = {}
  for (const store of stores) {
    for (const [key, value] of Object.entries(store ?? {})) {
      const old = merged[key]
      const oldScore = (old?.revision ?? 0) * 1e15 + (old?.updatedAt ?? 0)
      const nextScore = (value?.revision ?? 0) * 1e15 + (value?.updatedAt ?? 0)
      const oldSubmitted = Boolean(old?.result)
      const nextSubmitted = Boolean(value?.result)
      // Bài đã nộp không bị bản sao cũ chưa nộp ghi đè khi đồng bộ/tải lại trang.
      if (!old || (nextSubmitted && !oldSubmitted) || (nextSubmitted === oldSubmitted && nextScore >= oldScore)) {
        merged[key] = { ...emptyProgress(), ...value }
      }
    }
  }
  return merged
}
function loadProgressStore() {
  const v1 = readJson<Record<string, ProgressState>>('ltvl-progress-v1', {})
  const v2 = readJson<Record<string, ProgressState>>('ltvl-progress-v2', {})
  const backup = readJson<Record<string, ProgressState>>('ltvl-progress-backup-v1', {})
  const merged = mergeProgressStores(backup, v1, v2)
  try {
    // Giữ bản sao trước khi bản mới ghi đè, để tải phiên bản mới không mất tiến độ.
    if (Object.keys(merged).length && !localStorage.getItem('ltvl-progress-backup-v1')) {
      localStorage.setItem('ltvl-progress-backup-v1', JSON.stringify(merged))
    }
    localStorage.setItem('ltvl-progress-v1', JSON.stringify(merged))
    localStorage.setItem('ltvl-progress-v2', JSON.stringify(merged))
  } catch { /* vẫn dùng tiến độ trong bộ nhớ */ }
  for (const value of Object.values(merged)) value.locked = false
  return merged
}
const SESSION_TTL_MS = 3 * 60 * 60 * 1000
const SESSION_STALE_MS = 20 * 1000
const ACTIVE_SESSIONS_KEY = 'ltvl-active-sessions-v1'
const SESSION_TOKEN_KEY = 'ltvl-session-token-v1'
function readActiveSessions(): Record<string, ActiveSession> {
  return readJson<Record<string, ActiveSession>>(ACTIVE_SESSIONS_KEY, {})
}
function writeActiveSessions(next: Record<string, ActiveSession>) {
  localStorage.setItem(ACTIVE_SESSIONS_KEY, JSON.stringify(next))
}
function newSessionId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}
function deviceLabel() {
  return /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'Điện thoại/máy tính bảng' : 'Máy tính'
}
const textbookUrl = import.meta.env.VITE_TEXTBOOK_URL as string | undefined

const isCorrect = isCorrectAnswer
export default function App() {
  const [role, setRole] = useState<Role>(validSession?.role ?? 'student')
  const [screen, setScreen] = useState<Screen>(teacherRestorePendingInitial ? 'home' : validSession?.screen ?? 'home')
  const [user, setUser] = useState(validSession?.user ?? '')
  const [accountId, setAccountId] = useState(validSession?.accountId ?? '')
  const [loginId, setLoginId] = useState(validSession?.loginId ?? '')
  const [sessionId, setSessionId] = useState(() => sessionStorage.getItem(SESSION_TOKEN_KEY) ?? validSession?.sessionId ?? '')
  const [sessionExpiresAt, setSessionExpiresAt] = useState(validSession?.expiresAt ?? 0)
  const [activeSessions, setActiveSessions] = useState<Record<string, ActiveSession>>(() => readActiveSessions())
  const [sessionMsg, setSessionMsg] = useState(teacherSessionDropped
    ? 'Phiên giáo viên trước không được khôi phục từ dữ liệu lưu trên máy. Thầy đăng nhập lại nhé.'
    : teacherRestorePendingInitial ? 'Đang kiểm tra lại phiên giáo viên với máy chủ…' : '')
  const [authMethod, setAuthMethod] = useState<'server' | 'sample' | ''>(
    restoredTeacherProof?.method ?? (sessionStorage.getItem('ltvl-api-token') ? 'server' : ''))
  const [teacherRestorePending, setTeacherRestorePending] = useState(teacherRestorePendingInitial)
  const [loginPass, setLoginPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [exams, setExams] = useState<Exam[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('ltvl-exams') ?? '') as Exam[]
      const migrated = localStorage.getItem('ltvl-exam-defaults-45-no-lock') === '1'
      if (!migrated) localStorage.setItem('ltvl-exam-defaults-45-no-lock', '1')
      return saved.map((e) => ({
        ...e,
        maxLeave: 0,
        requireFullscreen: e.requireFullscreen ?? true,
        sessionOpen: e.sessionOpen ?? e.visible,
        durationMinutes: migrated ? (e.durationMinutes ?? 45) : 45,
        showAnswers: e.showAnswers ?? false,
      }))
    } catch { return initialExams }
  })
  const [currentCode, setCurrentCode] = useState(validSession?.currentCode ?? '')
  const current = exams.find((exam) => exam.code === currentCode) ?? null
  // Tiến độ tách riêng theo tài khoản + bài. Đăng xuất không xóa phần này.
  const [progressStore, setProgressStore] = useState<Record<string, ProgressState>>(
    () => loadProgressStore())
  const [syncOutbox, setSyncOutbox] = useState<SyncEntry[]>(() => readJson('ltvl-sync-outbox-v1', []))
  const [isOnline, setIsOnline] = useState(() => navigator.onLine)
  const [syncMessage, setSyncMessage] = useState('')
  const [sendingSyncIds, setSendingSyncIds] = useState<string[]>([])
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loginNotice, setLoginNotice] = useState('')
  const [toolsOpen, setToolsOpen] = useState(false)
  const [calcExpr, setCalcExpr] = useState('')
  const [calcResult, setCalcResult] = useState('')
  const [lateNoteClosed, setLateNoteClosed] = useState(false)
  const instanceId = useRef(newSessionId())
  const lastProgressBroadcast = useRef('')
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
  const enqueueSync = (key: string, nextProgress: ProgressState, type: SyncEntry['type']) => {
    const revision = nextProgress.revision ?? 0
    const id = type === 'submit' && nextProgress.submissionId
      ? `submit:${nextProgress.submissionId}`
      : `progress:${key}:${revision}`
    const [keyStudentId = accountId, keyExamCode = currentCode] = key.split('::')
    const exam = exams.find((item) => item.code === keyExamCode) ?? current
    const itemStats: SyncItemStat[] = questions.flatMap((question) => question.items.map((item) => {
      const raw = nextProgress.answers[item.id] ?? ''
      const chosen = item.kind === 'text'
        ? raw
        : matchChoiceOption(raw, item.options, item.answer, item.accept) || raw
      return {
        itemId: item.id,
        questionId: question.id,
        part: question.part,
        chosen,
        correct: item.kind !== 'text' && isCorrect(raw, item.answer, item.accept),
        graded: item.kind !== 'text',
      }
    }))
    const entry: SyncEntry = {
      id, key, revision, type,
      studentId: keyStudentId,
      studentName: user,
      className: exam?.className ?? '10A',
      examCode: keyExamCode,
      examName: exam?.name ?? keyExamCode,
      mode: exam?.mode ?? 'practice',
      source: 'WEB',
      submissionId: nextProgress.submissionId ?? '',
      submittedAt: nextProgress.submittedAt ?? '',
      score: nextProgress.result?.score ?? null,
      total: nextProgress.result?.total ?? totalGraded,
      itemStats,
      leaveCount: countLeaves(nextProgress.integrityEvents),
      payload: { ...nextProgress, alertScreenshot: '', scratchNotes: '' },
      createdAt: Date.now(), attempts: 0, nextRetryAt: 0,
    }
    setSyncOutbox((old) => {
      // Cùng một lần nộp/chỉnh sửa chỉ giữ một mục trong hàng đợi.
      const without = old.filter((item) => item.id !== id && !(item.key === key && item.type === 'progress' && item.revision < revision))
      const next = [...without, entry]
      // Không bao giờ đẩy mất bài nộp khỏi hàng đợi: chỉ cắt tiến độ cũ khi quá dài.
      if (next.length <= 200) return next
      const submits = next.filter((item) => item.type === 'submit')
      const progresses = next.filter((item) => item.type === 'progress').slice(-Math.max(0, 200 - submits.length))
      return [...progresses, ...submits]
    })
    setSyncMessage(navigator.onLine
      ? 'Đã lưu trên máy này, đang chờ gửi cho thầy…'
      : 'Mất mạng: bài đã lưu trên máy này, chưa gửi được cho thầy. Có mạng lại hệ thống sẽ tự gửi.')
  }
  const patchProgress = (patch: Partial<ProgressState> | ((old: ProgressState) => Partial<ProgressState>)) => {
    if (!progressKey) return
    setProgressStore((store) => {
      const old = store[progressKey] ?? emptyProgress()
      const nextPatch = typeof patch === 'function' ? patch(old) : patch
      return { ...store, [progressKey]: { ...old, ...nextPatch, updatedAt: Date.now() } }
    })
  }
  const setAnswers = (next: Record<string, string>) => {
    if (!progressKey || progress.result || progress.manualLocked) return
    const d = new Date()
    const nextProgress: ProgressState = {
      ...progress, answers: next,
      savedAt: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`,
      revision: (progress.revision ?? 0) + 1,
      syncStatus: navigator.onLine ? 'queued' : 'offline',
      updatedAt: Date.now(),
    }
    setProgressStore((store) => ({ ...store, [progressKey]: nextProgress }))
    enqueueSync(progressKey, nextProgress, 'progress')
  }
  const setShowBook = (next: boolean) => patchProgress({ showBook: next })
  const setFocusEvents = (next: { left: string; back?: string }[] |
    ((old: { left: string; back?: string }[]) => { left: string; back?: string }[])) =>
    patchProgress((old) => ({ focusEvents: typeof next === 'function' ? next(old.focusEvents) : next }))
  const setResult = (next: { score: number; total: number } | null) => patchProgress({ result: next })
  const logIntegrity = (type: IntegrityType, detail?: string, durationSec?: number) => {
    if (!progressKey) return
    if (leaveTypes.includes(type)) {
      const oldEvents = progressStore[progressKey]?.integrityEvents ?? []
      const lastLeave = [...oldEvents].reverse().find((e) => leaveTypes.includes(e.type))
      if (lastLeave && Date.now() - new Date(lastLeave.at).getTime() <= 2000) return
    }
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
      // Chuyển màn hình/tab chỉ cảnh báo và báo đèn đỏ, không khóa bài học sinh.
      return {
        ...store,
        [progressKey]: {
          ...old, integrityEvents: events, locked: false,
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
    // Gửi đèn đỏ lên máy chủ ngay, không chờ lần chọn đáp án/nộp kế tiếp.
    const base: ProgressState = { ...emptyProgress(), ...(progressStore[progressKey] ?? progress) }
    enqueueSync(progressKey, {
      ...base,
      integrityEvents: [...base.integrityEvents, event],
      alertActive: leaveTypes.includes(type) ? true : base.alertActive,
      lastAlertAt: leaveTypes.includes(type) ? event.at : base.lastAlertAt,
      alertQuestionId: leaveTypes.includes(type) ? (base.currentQuestionId || 1) : base.alertQuestionId,
      revision: (base.revision ?? 0) + 1,
      updatedAt: Date.now(),
    }, 'progress')
  }

  const clearLocalSession = (message: string) => {
    localStorage.removeItem('ltvl-session-v1')
    sessionStorage.removeItem(SESSION_TOKEN_KEY)
    sessionStorage.removeItem(TEACHER_PROOF_KEY)
    sessionStorage.removeItem('ltvl-api-token')
    setAuthMethod('')
    setTeacherRestorePending(false)
    restoredProgressKey.current = ''
    setSessionId('')
    setSessionExpiresAt(0)
    setAccountId('')
    setUser('')
    setLoginPass('')
    setLoginCode('')
    setCurrentCode('')
    setRole('student')
    setScreen('home')
    setLoginError('')
    setSessionMsg(message)
  }
  // Khôi phục phiên giáo viên máy chủ: máy chủ xác nhận mã còn đúng quyền giáo viên mới vào.
  useEffect(() => {
    if (!teacherRestorePendingInitial) return
    let cancelled = false
    void (async () => {
      const token = sessionStorage.getItem('ltvl-api-token') ?? ''
      if (!token) {
        if (!cancelled) clearLocalSession('Phiên giáo viên không còn mã máy chủ. Thầy đăng nhập lại nhé.')
        return
      }
      try {
        const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
        const response = await fetchWithTimeout(`${apiBase}/auth`, {
          method: 'GET', headers: { Authorization: `Bearer ${token}` },
        }, 8000)
        const data = await response.json().catch(() => null) as { id?: string; role?: string } | null
        if (cancelled) return
        if (response.ok && data?.role === 'teacher' && String(data.id).toLowerCase() === teacherId) {
          setTeacherRestorePending(false)
          setSessionMsg('')
          setScreen(validSession?.screen ?? 'teacher')
        } else {
          clearLocalSession('Phiên giáo viên không còn hiệu lực với máy chủ. Thầy đăng nhập lại nhé.')
        }
      } catch {
        if (!cancelled) clearLocalSession('Chưa kiểm tra được phiên giáo viên với máy chủ nên chưa khôi phục phiên. Thầy đăng nhập lại nhé.')
      }
    })()
    return () => { cancelled = true }
    // Chỉ chạy một lần lúc mở trang để kiểm tra phiên đã khôi phục.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Mỗi học sinh chỉ một phiên hoạt động trên trình duyệt/máy dùng chung dữ liệu này.
  // Tải lại trang giữ nguyên phiên và tiến độ; đăng xuất/ngắt/hết hạn chỉ hủy phiên, không xóa tiến độ.
  useEffect(() => {
    if (!accountId || accountId === teacherId) return
    let stopped = false
    const validate = () => {
      if (stopped) return
      const now = Date.now()
      const registry = readActiveSessions()
      const entry = registry[accountId]
      const tabToken = sessionStorage.getItem(SESSION_TOKEN_KEY) ?? sessionId
      if (!entry) {
        // Phiên cũ trước khi có bảo vệ phiên: nhận phiên nếu chưa ai giữ tài khoản.
        const nextId = tabToken || newSessionId()
        const expiresAt = sessionExpiresAt > now ? sessionExpiresAt : now + SESSION_TTL_MS
        const next: ActiveSession = {
          sessionId: nextId, accountId, user, startedAt: now, lastSeenAt: now,
          expiresAt, examCode: currentCode, screen, status: 'active', deviceLabel: deviceLabel(),
        }
        registry[accountId] = next
        writeActiveSessions(registry)
        sessionStorage.setItem(SESSION_TOKEN_KEY, nextId)
        setSessionId(nextId)
        setSessionExpiresAt(expiresAt)
        setActiveSessions(registry)
        return
      }
      if (entry.status === 'revoked' && entry.sessionId === tabToken) {
        logAction('Phiên bị thầy ngắt', 'Tiến độ vẫn được giữ nguyên', entry.examCode || undefined, accountId)
        clearLocalSession('Thầy đã ngắt phiên đăng nhập của em. Bài làm và tiến độ vẫn còn nguyên, em đăng nhập lại khi thầy cho phép nhé.')
        return
      }
      if (entry.expiresAt <= now) {
        if (entry.sessionId === tabToken) {
          registry[accountId] = { ...entry, status: 'expired', lastSeenAt: now }
          writeActiveSessions(registry)
          setActiveSessions(registry)
          logAction('Phiên đăng nhập hết hạn', 'Tiến độ vẫn được giữ nguyên', entry.examCode || undefined, accountId)
          clearLocalSession('Phiên đăng nhập của em đã hết hạn. Bài làm và tiến độ vẫn còn nguyên, em đăng nhập lại để làm tiếp nhé.')
        }
        return
      }
      if (entry.status !== 'active' || entry.sessionId !== tabToken) {
        if (entry.lastSeenAt > now - SESSION_STALE_MS) {
          logAction('Phiên trùng bị chặn', 'Tài khoản đang có một phiên hoạt động khác', entry.examCode || undefined, accountId)
          clearLocalSession('Tài khoản của em đang đăng nhập ở một phiên khác. Em dùng phiên đó hoặc báo thầy ngắt phiên cũ nhé. Tiến độ vẫn còn nguyên.')
          return
        }
        // Phiên cũ đã ngừng gửi tín hiệu: cho phiên hiện tại nhận lại tài khoản.
        const nextId = tabToken || newSessionId()
        const expiresAt = now + SESSION_TTL_MS
        registry[accountId] = {
          sessionId: nextId, accountId, user, startedAt: now, lastSeenAt: now,
          expiresAt, examCode: currentCode, screen, status: 'active', deviceLabel: deviceLabel(),
        }
        writeActiveSessions(registry)
        sessionStorage.setItem(SESSION_TOKEN_KEY, nextId)
        setSessionId(nextId)
        setSessionExpiresAt(expiresAt)
        setActiveSessions(registry)
        return
      }
      const next = { ...entry, user, lastSeenAt: now, examCode: currentCode, screen }
      registry[accountId] = next
      writeActiveSessions(registry)
      setActiveSessions(registry)
      if (!sessionId) setSessionId(entry.sessionId)
      if (sessionExpiresAt !== entry.expiresAt) setSessionExpiresAt(entry.expiresAt)
    }
    validate()
    const timer = window.setInterval(validate, 5000)
    const onStorage = (e: StorageEvent) => { if (e.key === ACTIVE_SESSIONS_KEY) validate() }
    window.addEventListener('storage', onStorage)
    return () => {
      stopped = true
      window.clearInterval(timer)
      window.removeEventListener('storage', onStorage)
    }
    // screen/currentCode được ghi vào nhịp phiên để thầy biết học sinh đang ở đâu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId, sessionId, screen, currentCode, user])

  // Bảng giáo viên luôn đọc phiên mới nhất, kể cả phiên từ tab khác trên cùng máy.
  useEffect(() => {
    const refresh = () => {
      const now = Date.now()
      const registry = readActiveSessions()
      let changed = false
      for (const [id, entry] of Object.entries(registry)) {
        if (entry.status === 'active' && entry.expiresAt <= now) {
          registry[id] = { ...entry, status: 'expired' }
          changed = true
        }
        if (entry.status !== 'active' && now - entry.lastSeenAt > 30 * 60 * 1000) {
          delete registry[id]
          changed = true
        }
      }
      if (changed) writeActiveSessions(registry)
      setActiveSessions(registry)
    }
    refresh()
    const timer = window.setInterval(refresh, 3000)
    const onStorage = (e: StorageEvent) => { if (e.key === ACTIVE_SESSIONS_KEY) refresh() }
    window.addEventListener('storage', onStorage)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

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
  const [lastBoardUpdatedAt, setLastBoardUpdatedAt] = useState(() => new Date().toISOString())
  const [durationDrafts, setDurationDrafts] = useState<Record<string, string>>({})
  const [resultImportText, setResultImportText] = useState('')
  const [resultImportMsg, setResultImportMsg] = useState('')
  const [nowMs, setNowMs] = useState(Date.now())
  const [statsScope, setStatsScope] = useState<'submitted' | 'doing'>('submitted')
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)
  const [pickedChip, setPickedChip] = useState<{ itemId: string; option: string } | null>(null)
  const [studentSort, setStudentSort] = useState<'roster' | 'score-desc' | 'score-asc' | 'submitted' | 'progress' | 'leaves'>('roster')
  const [itemSort, setItemSort] = useState<'order' | 'correct-desc' | 'correct-asc' | 'wrong-desc' | 'distractor-desc'>('order')
  const [boardSyncMsg, setBoardSyncMsg] = useState('')
  const [showStudentPassword, setShowStudentPassword] = useState(false)

  useEffect(() => { localStorage.setItem('ltvl-exams', JSON.stringify(exams)) }, [exams])
  useEffect(() => { localStorage.setItem('ltvl-teacher-security', JSON.stringify(teacherSecurity)) }, [teacherSecurity])
  useEffect(() => { localStorage.setItem('ltvl-students', JSON.stringify(students)) }, [students])
  useEffect(() => {
    const text = JSON.stringify(progressStore)
    try {
      // Ghi cả khóa cũ và khóa mới để bản cũ/mới đều đọc được tiến độ.
      for (const key of PROGRESS_KEYS) localStorage.setItem(key, text)
      localStorage.setItem('ltvl-progress-backup-v1', text)
    } catch { /* bộ nhớ đầy: vẫn giữ tiến độ trong trang và hàng đợi */ }
    if (lastProgressBroadcast.current !== text) {
      lastProgressBroadcast.current = text
      try {
        const channel = new BroadcastChannel('ltvl-progress-sync')
        channel.postMessage({ origin: instanceId.current, store: progressStore })
        channel.close()
      } catch { /* trình duyệt cũ dùng sự kiện storage ở dưới */ }
    }
  }, [progressStore])
  useEffect(() => {
    localStorage.setItem('ltvl-sync-outbox-v1', JSON.stringify(syncOutbox))
  }, [syncOutbox])
  // Bảng giáo viên ở tab khác cập nhật ngay khi học sinh chọn đáp án.
  useEffect(() => {
    const receive = (incoming: Record<string, ProgressState>) => {
      setProgressStore((old) => {
        const merged = mergeProgressStores(old, incoming)
        lastProgressBroadcast.current = JSON.stringify(merged)
        return merged
      })
    }
    let channel: BroadcastChannel | null = null
    try {
      channel = new BroadcastChannel('ltvl-progress-sync')
      channel.onmessage = (event) => {
        if (event.data?.origin !== instanceId.current && event.data?.store) receive(event.data.store)
      }
    } catch { channel = null }
    const onStorage = (e: StorageEvent) => {
      if ((e.key === 'ltvl-progress-v1' || e.key === 'ltvl-progress-v2') && e.newValue) {
        try { receive(JSON.parse(e.newValue)) } catch { /* bỏ dữ liệu hỏng */ }
      }
      if (e.key === 'ltvl-action-log-v1' && e.newValue) {
        try { setActionLog(JSON.parse(e.newValue)) } catch { /* bỏ dữ liệu hỏng */ }
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      channel?.close()
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  // Gửi lại tự động, báo đúng trạng thái: lưu trên máy / đang gửi / thầy đã nhận.
  // Máy chủ chưa nối nơi nhận (503) hoặc chưa nối Sheets thì không bao giờ báo "đã đồng bộ".
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true)
      setSyncMessage('Mạng đã có lại. Hệ thống đang gửi phần bài còn chờ…')
      setSyncOutbox((old) => old.map((entry) => ({ ...entry, nextRetryAt: 0 })))
    }
    const onOffline = () => { setIsOnline(false); setSyncMessage('Mất mạng: bài đã lưu trên máy này, chưa gửi được cho thầy. Có mạng lại hệ thống sẽ tự gửi.') }
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])
  useEffect(() => {
    if (!syncOutbox.length) return
    if (!isOnline) {
      setSyncMessage('Mất mạng: bài đã lưu trên máy này, chưa gửi được cho thầy. Có mạng lại hệ thống sẽ tự gửi.')
      return
    }
    let cancelled = false
    // Có mục đến hạn thì gửi ngay; chưa đến hạn thì đặt hẹn giờ thức dậy đúng
    // nextRetryAt gần nhất để tự gửi lại, không chờ học sinh bấm hay có mạng lại.
    const now0 = Date.now()
    const wakeDelay = syncOutbox.some((entry) => entry.nextRetryAt <= now0)
      ? 350
      : Math.max(0, Math.min(...syncOutbox.map((entry) => entry.nextRetryAt)) - now0)
    const timer = window.setTimeout(async () => {
      const now = Date.now()
      const due = syncOutbox.filter((entry) => entry.nextRetryAt <= now)
      if (!due.length) return
      const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
      const done = new Map<string, { entry: SyncEntry; sheetsConnected: boolean; receiptId: string; teacherReceivedAt: string }>()
      const failed = new Map<string, SyncEntry>()
      setSendingSyncIds(due.map((entry) => entry.id))
      setSyncMessage('Đang gửi bài cho thầy…')
      for (const entry of due) {
        try {
          const token = sessionStorage.getItem('ltvl-api-token') ?? ''
          const response = await fetchWithTimeout(`${apiBase}/progress-sync`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Idempotency-Key': entry.id, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify(entry),
          }, 10000)
          const data = await response.json().catch(() => ({})) as { error?: string; sheetsConnected?: boolean; receiptId?: string; teacherReceivedAt?: string }
          if (!response.ok) {
            const reason = response.status === 503
              ? 'Máy chủ của thầy chưa nối nơi nhận bài (chưa nối Sheets), nên thầy chưa nhận được. Bài vẫn lưu trên máy này.'
              : response.status === 401 || response.status === 403
                ? 'Phiên đăng nhập với máy chủ đã hết hạn hoặc chưa được phép gửi, nên thầy chưa nhận được. Bài vẫn lưu trên máy này, em báo thầy nhé.'
                : response.status === 404
                  ? 'Chưa tìm thấy máy chủ nhận bài của thầy, nên thầy chưa nhận được. Bài vẫn lưu trên máy này.'
                  : `Máy chủ của thầy đang lỗi (${response.status}), nên thầy chưa nhận được. Bài vẫn lưu trên máy này, hệ thống sẽ tự gửi lại.`
            const attempts = entry.attempts + 1
            failed.set(entry.id, {
              ...entry, attempts, lastError: reason,
              // Chưa cấu hình máy chủ thì chờ lâu hơn, tránh gửi dồn dập vô ích.
              nextRetryAt: Date.now() + (response.status === 503 || response.status === 404
                ? 5 * 60000
                : Math.min(60000, 2000 * 2 ** Math.min(attempts, 5))),
            })
            continue
          }
          done.set(entry.id, { entry, sheetsConnected: data.sheetsConnected === true && Boolean(data.receiptId), receiptId: String(data.receiptId || ''), teacherReceivedAt: String(data.teacherReceivedAt || '') })
        } catch (error) {
          const attempts = entry.attempts + 1
          failed.set(entry.id, {
            ...entry, attempts,
            lastError: error instanceof FetchTimeoutError
              ? 'Máy chủ trả lời quá lâu (quá 10 giây), chưa rõ thầy đã nhận hay chưa. Bài vẫn lưu trên máy này, hệ thống sẽ gửi lại cùng mã chống trùng.'
              : 'Không nối được mạng tới máy chủ của thầy, nên thầy chưa nhận được. Bài vẫn lưu trên máy này, hệ thống sẽ tự gửi lại.',
            nextRetryAt: Date.now() + Math.min(60000, 2000 * 2 ** Math.min(attempts, 5)),
          })
        }
      }
      if (cancelled) return
      setSendingSyncIds([])
      setSyncOutbox((old) => old
        .filter((entry) => {
          const result = done.get(entry.id)
          return !result || (entry.type === 'submit' && !result.sheetsConnected)
        })
        .map((entry) => {
          const result = done.get(entry.id)
          if (result && entry.type === 'submit' && !result.sheetsConnected) {
            return { ...entry, attempts: entry.attempts + 1, nextRetryAt: Date.now() + 5 * 60000,
              lastError: 'Máy chủ đã lưu nhưng chưa nối Google Sheets, hệ thống sẽ tự gửi tiếp.' }
          }
          return failed.get(entry.id) ?? entry
        }))
      if (done.size) {
        const at = new Date().toISOString()
        setProgressStore((store) => {
          const next = { ...store }
          for (const { entry, sheetsConnected, receiptId, teacherReceivedAt } of done.values()) {
            const currentProgress = next[entry.key]
            if (!currentProgress) continue
            const stillQueued = syncOutbox.some((item) => item.key === entry.key && !done.has(item.id) && item.revision > entry.revision)
            if (entry.type === 'submit' && sheetsConnected) {
              next[entry.key] = { ...currentProgress, syncStatus: 'synced', lastSyncedAt: at, teacherReceivedAt: teacherReceivedAt || at, receiptId, syncDetail: '' }
            } else if (entry.type === 'submit') {
              // Máy chủ đã lưu nhưng chưa vào Sheets của thầy: chưa gọi là thầy đã nhận.
              next[entry.key] = { ...currentProgress, syncStatus: 'server', serverReceivedAt: at,
                syncDetail: 'Máy chủ đã nhận bài nhưng chưa nối Google Sheets, thầy chưa thấy trên bảng điểm. Em gửi thêm mã kết quả cho thầy nhé.' }
            } else if (!stillQueued && !currentProgress.result) {
              next[entry.key] = { ...currentProgress, syncStatus: sheetsConnected ? 'synced' : 'server', lastSyncedAt: at,
                syncDetail: sheetsConnected ? '' : 'Tiến độ đã tới máy chủ nhưng chưa nối Google Sheets của thầy.' }
            }
          }
          return next
        })
        const submitDone = [...done.values()].find(({ entry }) => entry.type === 'submit')
        setSyncMessage(submitDone
          ? (submitDone.sheetsConnected
            ? 'Thầy đã nhận bài của em.'
            : 'Máy chủ đã nhận bài nhưng chưa nối Google Sheets, thầy chưa thấy trên bảng điểm. Em gửi thêm mã kết quả cho thầy nhé.')
          : 'Tiến độ đã gửi tới máy chủ của thầy.')
      }
      if (failed.size) {
        const first = [...failed.values()][0]
        setSyncMessage(first.lastError || 'Chưa gửi được cho thầy. Bài vẫn lưu trên máy này.')
        setProgressStore((store) => {
          const next = { ...store }
          for (const entry of failed.values()) {
            if (next[entry.key] && !next[entry.key].teacherReceivedAt) {
              next[entry.key] = { ...next[entry.key], syncStatus: navigator.onLine ? 'error' : 'offline', syncDetail: entry.lastError || '' }
            }
          }
          return next
        })
      }
    }, Math.min(wakeDelay, 2147483647))
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [syncOutbox, isOnline])
  useEffect(() => { localStorage.setItem('ltvl-action-log-v1', JSON.stringify(actionLog)) }, [actionLog])
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!accountId || !user || teacherRestorePending) return
    const session: SessionState = { role, accountId, user, loginId, screen, currentCode, sessionId, expiresAt: sessionExpiresAt }
    localStorage.setItem('ltvl-session-v1', JSON.stringify(session))
  }, [role, accountId, user, loginId, screen, currentCode, sessionId, sessionExpiresAt, teacherRestorePending])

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
  // Tắt hẳn ở Luyện tập (đỡ nặng máy/điện thoại); Kiểm tra chỉ chụp 30 giây/lần.
  // Chỉ chụp trang bài làm này; trình duyệt không chụp được nội dung tab khác.
  useEffect(() => {
    if (screen !== 'take' || accountId === teacherId || current?.mode !== 'test' || !current?.trackFocus) {
      latestScreenshot.current = ''
      return
    }
    let alive = true
    const capture = async () => {
      try {
        const el = document.querySelector('.take-layout') as HTMLElement | null
        if (!el || document.hidden) return
        const { default: html2canvas } = await import('html2canvas')
        const canvas = await html2canvas(el, { scale: 0.35, logging: false, useCORS: true,
          windowWidth: document.documentElement.clientWidth,
          height: Math.min(el.scrollHeight, window.innerHeight * 1.6) })
        const out = document.createElement('canvas')
        const w = Math.min(900, canvas.width)
        out.width = w; out.height = Math.round(canvas.height * w / canvas.width)
        out.getContext('2d')?.drawImage(canvas, 0, 0, out.width, out.height)
        if (alive) latestScreenshot.current = out.toDataURL('image/jpeg', 0.62)
      } catch { /* máy không chụp được thì vẫn ghi đèn đỏ và nhật ký */ }
    }
    const first = window.setTimeout(capture, 3000)
    const timer = window.setInterval(capture, 30000)
    return () => { alive = false; window.clearTimeout(first); window.clearInterval(timer) }
  }, [screen, accountId, currentCode, current?.mode, current?.trackFocus])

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
    const onBlur = () => window.setTimeout(() => { if (document.activeElement?.tagName !== 'IFRAME') startAway('blur', 'Cửa sổ làm bài mất tập trung') }, 0)
    const onFocus = () => endAway('focus')
    const onFullscreen = () => {
      const fs = Boolean(document.fullscreenElement)
      setIsFullscreen(fs)
      if (!fs && current.mode === 'test' && current.requireFullscreen) {
        startAway('fullscreen-exit', 'Thoát toàn màn hình khi đang kiểm tra')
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

  const login = async () => {
    if (loginBusy) return
    setLoginError('')
    setLoginNotice('')
    if (!loginId.trim() || !loginPass.trim()) {
      setLoginError(role === 'teacher' ? 'Thầy nhập ID và mật khẩu giáo viên nhé.' : 'Em nhập ID và mật khẩu thầy đã cấp nhé.')
      return
    }
    if (role === 'teacher' && loginId.replace(/\s+/g, '').toLowerCase() !== teacherId) {
      setLoginError('ID giáo viên chưa đúng. Thầy kiểm tra lại ID đăng nhập nhé.')
      return
    }
    if (role === 'teacher' && teacherSecurity.twoFactor && loginCode.trim() !== teacherSecurity.code) {
      setLoginError('Mã 6 số chưa đúng. Thầy nhập lại mã bảo mật của giáo viên nhé.')
      return
    }
    const nextAccountId = role === 'teacher' ? teacherId : loginId.replace(/\s+/g, '').toLowerCase()
    // Giáo viên và học sinh cùng một cách kiểm tra mật khẩu thật:
    // máy chủ kiểm tra trước; máy chủ chưa nối thì chỉ tài khoản mẫu/demo đúng mật khẩu
    // mới vào được. Mật khẩu bất kỳ không bao giờ vào được, kể cả khu giáo viên.
    let displayName = role === 'teacher' ? teacherId : ''
    let method: 'server' | 'sample' | '' = ''
    {
      const sampleStudent = role === 'student'
        ? students.find((st) => st.id.toLowerCase() === nextAccountId) : undefined
      const sampleOk = role === 'teacher'
        ? await teacherSamplePasswordOk(loginPass)
        : Boolean(sampleStudent && sampleStudent.password === loginPass)
      let backendOk = false
      let serverProblem = ''
      setLoginBusy(true)
      try {
        if (!navigator.onLine) {
          serverProblem = role === 'teacher'
            ? 'Máy đang mất mạng nên chưa kiểm tra đăng nhập giáo viên với máy chủ được.'
            : 'Máy đang mất mạng nên chưa kiểm tra đăng nhập với máy chủ của thầy được. Em kiểm tra mạng rồi thử lại nhé.'
        } else {
          const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
          const response = await fetchWithTimeout(`${apiBase}/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: nextAccountId, password: loginPass }) }, 8000)
          const data = await response.json().catch(() => null) as { token?: string; name?: string; id?: string; role?: string; error?: string } | null
          if (response.ok && data && (data.token || data.name)) {
            if (data.role && data.role !== role) {
              setLoginError(role === 'teacher'
                ? 'Tài khoản này không có quyền giáo viên trên máy chủ. Thầy kiểm tra lại ID đăng nhập nhé.'
                : 'Tài khoản này là tài khoản giáo viên. Em chọn mục Giáo viên ở trên để đăng nhập nhé.')
              setLoginBusy(false); return
            }
            if (role === 'teacher' && data.role !== 'teacher') {
              setLoginError('Máy chủ chưa cấp quyền giáo viên cho tài khoản này nên chưa vào khu giáo viên được. Thầy kiểm tra cấu hình máy chủ nhé.')
              setLoginBusy(false); return
            }
            if (data.token) sessionStorage.setItem('ltvl-api-token', data.token)
            displayName = data.name || sampleStudent?.name || (role === 'teacher' ? teacherId : nextAccountId)
            backendOk = true; method = 'server'
          } else if (response.status === 401) {
            setLoginError(role === 'teacher'
              ? 'ID hoặc mật khẩu giáo viên chưa đúng. Thầy kiểm tra lại nhé.'
              : 'ID hoặc mật khẩu chưa đúng. Em kiểm tra lại hoặc báo thầy cấp lại nhé.')
            setLoginBusy(false); return
          } else if (response.status === 403) {
            setLoginError(role === 'teacher'
              ? 'Tài khoản giáo viên chưa được phép đăng nhập. Thầy kiểm tra cấu hình máy chủ nhé.'
              : 'Tài khoản này chưa được phép đăng nhập. Em báo thầy kiểm tra lại nhé.')
            setLoginBusy(false); return
          } else if (response.status === 503 || response.status === 404) {
            serverProblem = role === 'teacher'
              ? 'Máy chủ đăng nhập giáo viên chưa được nối (chưa đặt mật khẩu giáo viên phía máy chủ), đây không phải lỗi sai mật khẩu.'
              : 'Máy chủ đăng nhập của thầy chưa sẵn sàng/chưa được nối, đây không phải lỗi sai mật khẩu. Em báo thầy hoặc thử lại sau nhé.'
          } else if (response.ok) {
            serverProblem = role === 'teacher'
              ? 'Máy chủ đăng nhập trả về dữ liệu chưa đúng nên chưa vào được.'
              : 'Máy chủ đăng nhập trả về dữ liệu chưa đúng nên chưa vào được. Em báo thầy kiểm tra máy chủ nhé.'
          } else {
            serverProblem = role === 'teacher'
              ? `Máy chủ đăng nhập đang lỗi (${response.status}), đây không phải lỗi sai mật khẩu.`
              : `Máy chủ đăng nhập của thầy đang lỗi (${response.status}), đây không phải lỗi sai mật khẩu. Em thử lại sau hoặc báo thầy nhé.`
          }
        }
      } catch (error) {
        serverProblem = error instanceof FetchTimeoutError
          ? (role === 'teacher'
            ? 'Máy chủ đăng nhập trả lời quá lâu (quá 8 giây) nên chưa kiểm tra được mật khẩu giáo viên.'
            : 'Máy chủ đăng nhập trả lời quá lâu (quá 8 giây) nên chưa kiểm tra được ID/mật khẩu. Em kiểm tra mạng rồi bấm đăng nhập lại nhé.')
          : (role === 'teacher'
            ? 'Không nối được mạng tới máy chủ đăng nhập nên chưa kiểm tra được mật khẩu giáo viên.'
            : 'Không nối được mạng tới máy chủ đăng nhập của thầy nên chưa kiểm tra được ID/mật khẩu. Em kiểm tra mạng rồi thử lại nhé.')
      } finally {
        setLoginBusy(false)
      }
      if (!backendOk) {
        if (sampleOk) {
          // Chỉ tài khoản mẫu/demo đúng mật khẩu mới vào được khi máy chủ chưa nối, và phải nói rõ.
          method = 'sample'
          displayName = role === 'teacher' ? teacherId : sampleStudent!.name
          setLoginNotice(role === 'teacher'
            ? `${serverProblem} Thầy đang vào bằng tài khoản giáo viên mẫu/demo trên máy này, chưa phải bảo mật máy chủ.`
            : `${serverProblem} Em đang vào bằng tài khoản mẫu/demo trên máy này.`)
        } else {
          setLoginError(serverProblem
            ? `${serverProblem} ${role === 'teacher' ? 'Mật khẩu vừa nhập cũng không đúng mật khẩu giáo viên mẫu/demo nên chưa vào được.' : ''}`.trim()
            : role === 'teacher' ? 'Mật khẩu giáo viên chưa đúng. Thầy kiểm tra lại nhé.'
              : 'ID hoặc mật khẩu chưa đúng. Em kiểm tra lại hoặc báo thầy cấp lại nhé.')
          return
        }
      }
    }
    setAuthMethod(method)
    if (role === 'teacher') {
      const expiresAt = Date.now() + SESSION_TTL_MS
      const proof: TeacherProof = { accountId: teacherId, method: method === 'server' ? 'server' : 'sample', expiresAt }
      sessionStorage.setItem(TEACHER_PROOF_KEY, JSON.stringify(proof))
      setSessionExpiresAt(expiresAt)
    }
    if (role === 'student') {
      const now = Date.now()
      const registry = readActiveSessions()
      const existing = registry[nextAccountId]
      const tabToken = sessionStorage.getItem(SESSION_TOKEN_KEY) ?? ''
      const activeElsewhere = existing?.status === 'active'
        && existing.expiresAt > now
        && existing.lastSeenAt > now - SESSION_STALE_MS
        && existing.sessionId !== tabToken
      if (activeElsewhere) {
        logAction('Đăng nhập trùng bị chặn',
          `Tài khoản đang hoạt động từ ${fmtTime(new Date(existing.startedAt).toISOString())}, thấy lần cuối ${fmtTime(new Date(existing.lastSeenAt).toISOString())}`,
          existing.examCode || undefined, nextAccountId, nextAccountId)
        setLoginError('Tài khoản này đang đăng nhập ở một phiên khác nên chưa vào thêm được. Em dùng phiên đang mở hoặc báo thầy ngắt phiên cũ nhé.')
        return
      }
      const nextSessionId = existing?.sessionId === tabToken && tabToken ? tabToken : newSessionId()
      const expiresAt = existing?.sessionId === tabToken && existing.expiresAt > now
        ? existing.expiresAt : now + SESSION_TTL_MS
      registry[nextAccountId] = {
        sessionId: nextSessionId, accountId: nextAccountId,
        user: displayName,
        startedAt: existing?.sessionId === tabToken ? existing.startedAt : now,
        lastSeenAt: now, expiresAt, examCode: '', screen: 'exams',
        status: 'active', deviceLabel: deviceLabel(),
      }
      writeActiveSessions(registry)
      sessionStorage.setItem(SESSION_TOKEN_KEY, nextSessionId)
      setSessionId(nextSessionId)
      setSessionExpiresAt(expiresAt)
      setActiveSessions(registry)
      setSessionMsg('')
      logAction('Đăng nhập, tạo phiên hoạt động', `Phiên hết hạn ${fmtTime(new Date(expiresAt).toISOString())}`,
        undefined, nextAccountId, nextAccountId)
    }
    setAccountId(nextAccountId)
    setUser(displayName)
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
      // Không bắt buộc đổi mật khẩu lần đầu: sau đăng nhập học sinh tự chọn
      // “Vào làm bài” hoặc “Đổi mật khẩu”. Chưa đổi mật khẩu vẫn vào bài bình thường.
      if (latest && exams.some((exam) => exam.code === latestCode)) {
        restoredProgressKey.current = ''
        setCurrentCode(latestCode)
      } else {
        setCurrentCode('')
      }
      setShowStudentPassword(false)
      setScreen('exams')
    }
  }
  const logout = () => {
    // Chỉ hủy phiên đăng nhập. Tiến độ theo học sinh/bài vẫn giữ nguyên.
    if (accountId && accountId !== teacherId) {
      const registry = readActiveSessions()
      const entry = registry[accountId]
      if (entry?.sessionId === sessionId) {
        delete registry[accountId]
        writeActiveSessions(registry)
        setActiveSessions(registry)
      }
      logAction('Đăng xuất, hủy phiên', 'Tiến độ vẫn được giữ nguyên', currentCode || undefined, accountId, accountId)
    }
    clearLocalSession('')
  }
  const terminateStudentSession = (studentId: string) => {
    const registry = readActiveSessions()
    const entry = registry[studentId]
    if (!entry || entry.status !== 'active') return
    if (!confirm(`Ngắt phiên đăng nhập của ${entry.user} (${studentId})? Tiến độ của học sinh vẫn được giữ nguyên.`)) return
    registry[studentId] = { ...entry, status: 'revoked', lastSeenAt: Date.now() }
    writeActiveSessions(registry)
    setActiveSessions(registry)
    logAction('Thầy ngắt phiên học sinh', 'Tiến độ vẫn được giữ nguyên', entry.examCode || undefined, studentId, teacherId)
    setSecurityMsg(`Đã ngắt phiên của ${entry.user}. Học sinh đăng nhập lại sẽ làm tiếp đúng tiến độ cũ.`)
  }
  const startExam = (exam: Exam) => {
    const key = accountId ? `${accountId.toLowerCase()}::${exam.code}` : ''
    const existing = key ? progressStore[key] : undefined
    if (accountId !== teacherId && !existing?.result && examSessionStatus(exam) !== 'open' && !existing?.enteredAt) {
      alert(examSessionStatus(exam) === 'expired'
        ? 'Phiên làm bài đã hết giờ. Em chờ thầy mở phiên mới nhé.'
        : 'Thầy chưa mở phiên làm bài này. Em chờ thầy mở phiên rồi vào nhé.')
      return
    }
    if (accountId !== teacherId && !existing?.result && examSessionStatus(exam) === 'expired') {
      alert('Phiên làm bài đã hết giờ. Em chờ thầy mở phiên mới nhé.'); return
    }
    if (accountId !== teacherId && existing?.manualLocked) {
      alert('Bài của em đang tạm khóa. Em báo thầy mở khóa, tiến độ của em vẫn còn nguyên nhé.')
      return
    }
    if (key && accountId !== teacherId) {
      const nowIso = new Date().toISOString()
      setProgressStore((store) => {
        const old: ProgressState = { ...emptyProgress(), ...store[key] }
        const retake = false
        return { ...store, [key]: { ...old,
          enteredAt: old.enteredAt || nowIso,
          startedAt: retake || !old.startedAt ? nowIso : old.startedAt,
          submittedAt: retake ? '' : old.submittedAt,
          submitReason: retake ? '' : old.submitReason,
          submissionId: retake ? '' : old.submissionId,
          submittedRevision: retake ? 0 : old.submittedRevision,
          syncStatus: retake ? 'saved' : old.syncStatus,
          warned5: retake ? false : old.warned5,
          warned1: retake ? false : old.warned1,
          updatedAt: Date.now() } }
      })
      logAction(existing?.startedAt && !existing.result ? 'Vào lại bài, giữ nguyên giờ' : 'Vào bài, bắt đầu tính giờ',
        `Thời gian làm bài ${exam.durationMinutes ?? 45} phút`, exam.code, accountId)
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
    restoredProgressKey.current = ''
    setCurrentCode(exam.code)
    // Đã nộp thì mở thẳng màn kết quả, không xóa kết quả để làm lại.
    setScreen(key && progressStore[key]?.result ? 'result' : 'take')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
  const gradeAndSubmit = (reason: 'manual' | 'timeout') => {
    // Một lượt làm bài chỉ có một mã nộp. Bấm nhiều lần/mạng gửi lại vẫn là cùng một bài nộp.
    if (progress.result || !progressKey) { if (progress.result) setScreen('result'); return }
    let score = 0
    for (const q of questions) for (const item of q.items) {
      if (item.kind === 'text') continue
      if (isCorrect(answers[item.id] ?? '', item.answer, item.accept)) score++
    }
    const revision = (progress.revision ?? 0) + 1
    const nextProgress: ProgressState = {
      ...progress,
      result: { score, total: totalGraded },
      submittedAt: progress.submittedAt || new Date().toISOString(),
      submitReason: reason,
      submissionId: progress.submissionId || newSessionId(),
      submittedRevision: revision,
      revision,
      syncStatus: navigator.onLine ? 'queued' : 'offline',
      updatedAt: Date.now(),
    }
    setProgressStore((store) => ({ ...store, [progressKey]: nextProgress }))
    enqueueSync(progressKey, nextProgress, 'submit')
    logAction(reason === 'timeout' ? 'Hết giờ, tự nộp bài' : 'Nộp bài', `${score}/${totalGraded} ý`)
    setScreen('result')
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
  const missingItems = questions.flatMap((q) => q.items.filter((i) => !(answers[i.id] ?? '').trim())
    .map((i) => ({ questionId: q.id, item: i })))
  const submit = () => {
    if (progress.result) { setScreen('result'); return }
    if (!(answers[conclusionItemId] ?? '').trim()) {
      document.getElementById('cau-14')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      alert('Em chọn câu kết luận ở Câu 14 trước khi nộp nhé. Câu kết luận bắt buộc chọn.')
      return
    }
    setShowSubmitConfirm(true)
  }
  const jumpToQuestion = (questionId: number) => {
    setShowSubmitConfirm(false); patchProgress({ currentQuestionId: questionId })
    document.getElementById(`cau-${questionId}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const flaggedQuestionIds = progress.flaggedQuestionIds ?? []
  const toggleFlag = (questionId: number) => patchProgress((old) => {
    const flagged = old.flaggedQuestionIds ?? []
    return { flaggedQuestionIds: flagged.includes(questionId)
      ? flagged.filter((id) => id !== questionId)
      : [...flagged, questionId].sort((a, b) => a - b) }
  })
  const retrySyncNow = () => {
    if (!progressKey) return
    const hasSubmitEntry = syncOutbox.some((entry) => entry.key === progressKey && entry.type === 'submit')
    if (progress.result && !progress.teacherReceivedAt && !hasSubmitEntry) {
      enqueueSync(progressKey, progress, 'submit')
    }
    setSyncOutbox((old) => old.map((entry) => entry.key === progressKey ? { ...entry, nextRetryAt: 0 } : entry))
    setSyncMessage(navigator.onLine ? 'Đang gửi lại bài cho thầy…' : 'Mất mạng: bài vẫn lưu trên máy này, có mạng lại hệ thống sẽ tự gửi.')
  }
  const durationMinutes = current?.durationMinutes ?? 45
  const deadlineMs = current ? deadlineFor(current, progress.startedAt) : 0
  const remainingSec = deadlineMs ? Math.max(0, (deadlineMs - nowMs) / 1000) : durationMinutes * 60
  const sessionStartedMs = current?.sessionStartedAt ? new Date(current.sessionStartedAt).getTime() : 0
  const enteredMs = progress.enteredAt ? new Date(progress.enteredAt).getTime() : 0
  const lateBySec = sessionStartedMs && enteredMs > sessionStartedMs + 60000
    ? Math.round((enteredMs - sessionStartedMs) / 1000) : 0
  const submitEntry = syncOutbox.find((entry) => entry.key === progressKey && entry.type === 'submit')
  const syncStateText = progress.teacherReceivedAt
    ? `Thầy đã nhận bài lúc ${fmtTime(progress.teacherReceivedAt)}.${progress.receiptId ? ` Mã biên nhận: ${progress.receiptId}.` : ''}`
    : submitEntry && sendingSyncIds.includes(submitEntry.id)
      ? 'Đang gửi bài cho thầy…'
      : progress.serverReceivedAt
        ? (progress.syncDetail || 'Máy chủ đã nhận bài nhưng chưa vào bảng điểm của thầy.')
        : !isOnline
          ? 'Đã lưu trên máy này, chưa gửi được cho thầy vì mất mạng. Có mạng lại hệ thống sẽ tự gửi.'
          : submitEntry?.lastError
            ? `Đã lưu trên máy này, chưa gửi được cho thầy. ${submitEntry.lastError}`
            : progress.result
              ? 'Đã lưu trên máy này, đang chờ gửi cho thầy. Chưa có xác nhận thầy đã nhận.'
              : syncOutbox.some((entry) => entry.key === progressKey)
                ? (sendingSyncIds.length ? 'Đang gửi tiến độ cho thầy…' : 'Đã lưu trên máy này, đang chờ gửi tiến độ cho thầy.')
                : progress.lastSyncedAt
                  ? `Tiến độ đã gửi tới máy chủ lúc ${fmtTime(progress.lastSyncedAt)}.`
                  : 'Tiến độ tự lưu trên máy này sau mỗi lựa chọn.'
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
  const refreshTeacherBoard = async () => {
    const incomingProgress = loadProgressStore()
    setProgressStore((old) => mergeProgressStores(old, incomingProgress))
    // Lấy thêm bài từ máy chủ/Sheets khi đã cấu hình. Chưa cấu hình thì báo rõ,
    // bảng chỉ có dữ liệu trên máy này và mã kết quả thầy đã nhận tay.
    try {
      const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
      const token = sessionStorage.getItem('ltvl-api-token') ?? ''
      const response = await fetchWithTimeout(`${apiBase}/teacher-progress`, {
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      }, 10000)
      const data = await response.json().catch(() => ({})) as {
        ok?: boolean; error?: string;
        progress?: Array<{ key: string; payload: ProgressState }>;
        submissions?: Array<{ studentId: string; examCode: string; submittedAt: string; score: number; total: number; answers: Record<string,string> }>;
      }
      if (response.ok && data.ok) {
        const serverStore: Record<string, ProgressState> = {}
        for (const row of data.progress ?? []) {
          if (row.key && row.payload) serverStore[row.key] = { ...emptyProgress(), ...row.payload }
        }
        for (const sub of data.submissions ?? []) {
          const key = `${String(sub.studentId).toLowerCase()}::${sub.examCode}`
          const old = serverStore[key] ?? emptyProgress()
          serverStore[key] = {
            ...old,
            answers: { ...old.answers, ...(sub.answers ?? {}) },
            result: { score: Number(sub.score), total: Number(sub.total) || totalGraded },
            submittedAt: sub.submittedAt || old.submittedAt,
            teacherReceivedAt: sub.submittedAt || old.teacherReceivedAt,
            syncStatus: 'synced',
            revision: Math.max(old.revision ?? 0, 1000000),
            updatedAt: Date.now(),
          }
        }
        setProgressStore((old) => mergeProgressStores(old, serverStore))
        setBoardSyncMsg(`Đã lấy dữ liệu từ máy chủ/Sheets lúc ${fmtTime(new Date().toISOString())}.`)
      } else {
        setBoardSyncMsg(response.status === 503
          ? 'Máy chủ nhận bài/Sheets chưa cấu hình xong: bảng dưới chỉ có dữ liệu trên máy này. Bài học sinh nộp từ máy khác chưa tự về đây.'
          : 'Chưa lấy được dữ liệu từ máy chủ/Sheets. Bảng dưới đang hiện dữ liệu trên máy này.')
      }
    } catch {
      setBoardSyncMsg('Chưa nối được máy chủ nhận bài/Sheets. Bảng dưới đang hiện dữ liệu trên máy này.')
    }
    setActionLog(readJson<ActionLogEntry[]>('ltvl-action-log-v1', []))
    setActiveSessions(readActiveSessions())
    try {
      const savedExams = JSON.parse(localStorage.getItem('ltvl-exams') ?? '') as Exam[]
      if (Array.isArray(savedExams) && savedExams.length) {
        setExams(savedExams.map((e) => ({ ...e, maxLeave: 0, durationMinutes: e.durationMinutes ?? 45, showAnswers: e.showAnswers ?? false })))
      }
    } catch { /* giữ danh mục bài hiện tại */ }
    setLastBoardUpdatedAt(new Date().toISOString())
  }
  useEffect(() => {
    if (screen !== 'teacher') return
    refreshTeacherBoard()
    const timer = window.setInterval(refreshTeacherBoard, 3 * 60 * 1000)
    return () => window.clearInterval(timer)
    // Chỉ tự cập nhật khi thầy đang xem bảng giáo viên.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen])
  const resultPayload = () => JSON.stringify({
    kind: 'ltvl-result-v1', studentId: accountId, studentName: user,
    examCode: currentCode, progress: { ...progress, alertScreenshot: '', scratchNotes: '' },
  })
  const copyResultForTeacher = async () => {
    try {
      await navigator.clipboard.writeText(resultPayload())
      setSyncMessage('Đã sao chép mã kết quả (chưa phải đã gửi). Em dán mã này gửi cho thầy để thầy đưa vào bảng điểm nhé.')
    } catch {
      setSyncMessage('Máy chưa sao chép được. Em bấm “Tải mã kết quả” rồi gửi file cho thầy nhé.')
    }
  }
  const downloadResultForTeacher = () => {
    const blob = new Blob([resultPayload()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `ket-qua-${accountId || 'hoc-sinh'}-${currentCode || 'bai'}.json`
    link.click()
    URL.revokeObjectURL(url)
    setSyncMessage('Đã tải mã kết quả. Em gửi file này cho thầy để thầy đưa vào bảng điểm.')
  }
  const importResultForTeacher = () => {
    try {
      const parsed = JSON.parse(resultImportText) as {
        kind?: string; studentId?: string; examCode?: string; progress?: ProgressState
      }
      if (parsed.kind !== 'ltvl-result-v1' || !parsed.studentId || !parsed.examCode || !parsed.progress?.result) {
        throw new Error('invalid')
      }
      const key = `${parsed.studentId.toLowerCase()}::${parsed.examCode}`
      setProgressStore((old) => mergeProgressStores(old, { [key]: { ...emptyProgress(), ...parsed.progress } }))
      setResultImportText('')
      setResultImportMsg(`Đã nhận kết quả của ${parsed.studentId}: ${parsed.progress.result.score}/${parsed.progress.result.total} ý. Bấm “Cập nhật tiến độ” để xem trên bảng.`)
      logAction('Nhận mã kết quả học sinh gửi', `${parsed.progress.result.score}/${parsed.progress.result.total} ý`, parsed.examCode, parsed.studentId, teacherId)
    } catch {
      setResultImportMsg('Mã kết quả chưa đúng. Thầy dán nguyên mã học sinh gửi rồi bấm nhận lại nhé.')
    }
  }
  const patchExam = (code: string, patch: Partial<Exam>) =>
    setExams((list) => list.map((e) => (e.code === code ? { ...e, ...patch } : e)))
  const setSessionOpen = (exam: Exam, open: boolean) => {
    const now = new Date()
    patchExam(exam.code, open
      ? { sessionOpen: true, sessionStartedAt: now.toISOString(), sessionEndsAt: new Date(now.getTime() + (exam.durationMinutes ?? 45) * 60000).toISOString() }
      : { sessionOpen: false, sessionEndsAt: undefined })
    logAction(open ? 'Mở phiên bài tập' : 'Tắt phiên bài tập', exam.name, exam.code, undefined, teacherId)
  }
  const setShowAnswers = (exam: Exam, open: boolean) => {
    patchExam(exam.code, { showAnswers: open })
    logAction(open ? 'Mở xem đáp án' : 'Khóa xem đáp án', exam.name, exam.code, undefined, teacherId)
    setSecurityMsg(open
      ? 'Đã mở xem đáp án cho bài này. Học sinh nộp xong sẽ xem được đáp án đúng và gợi ý chữa bài.'
      : 'Đã khóa xem đáp án cho bài này. Học sinh nộp xong chỉ xem điểm.')
  }
  const saveDuration = (exam: Exam) => {
    const minutes = Math.max(1, Math.min(180, Math.round(Number(durationDrafts[exam.code] ?? exam.durationMinutes ?? 45) || 45)))
    patchExam(exam.code, {
      durationMinutes: minutes,
      ...(exam.sessionOpen && exam.sessionStartedAt
        ? { sessionEndsAt: new Date(new Date(exam.sessionStartedAt).getTime() + minutes * 60000).toISOString() }
        : {}),
    })
    setDurationDrafts((old) => ({ ...old, [exam.code]: String(minutes) }))
    logAction('Đổi thời gian làm bài', `${exam.durationMinutes ?? 45} phút → ${minutes} phút`, exam.code, undefined, teacherId)
    setSecurityMsg(`Đã lưu thời gian làm bài ${minutes} phút cho bài này. Cả lớp dùng chung một hạn chót tính từ lúc mở phiên; học sinh vào muộn còn ít thời gian hơn và đồng hồ của em khớp bảng của thầy.`)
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
  const changeTeacherPassword = async () => {
    if (!teacherOldPass || teacherNewPass.length < 8) {
      setSecurityMsg('Thầy nhập mật khẩu hiện tại và mật khẩu mới từ 8 ký tự trở lên nhé. Chưa có gì thay đổi.')
      return
    }
    if (authMethod === 'server') {
      // Chưa có đường đổi mật khẩu máy chủ trong web: nói rõ, không báo thành công giả.
      setSecurityMsg('Chưa hỗ trợ đổi mật khẩu giáo viên máy chủ ngay trong web này. Mật khẩu hiện tại vẫn giữ nguyên, chưa có gì thay đổi. Thầy đổi mật khẩu bằng cách đặt lại bản băm mật khẩu giáo viên phía máy chủ (TEACHER_PASSWORD_HASH trên Vercel).')
      return
    }
    if (authMethod !== 'sample') {
      setSecurityMsg('Chưa xác định được thầy đang đăng nhập bằng cách nào nên chưa đổi mật khẩu được. Thầy đăng nhập lại rồi thử nhé.')
      return
    }
    if (!(await teacherSamplePasswordOk(teacherOldPass))) {
      setSecurityMsg('Mật khẩu giáo viên hiện tại chưa đúng nên chưa đổi được. Mật khẩu vẫn giữ nguyên.')
      return
    }
    try {
      localStorage.setItem(TEACHER_SAMPLE_HASH_KEY, await sha256Hex(teacherNewPass))
    } catch {
      setSecurityMsg('Trình duyệt này chưa hỗ trợ lưu mật khẩu mới an toàn nên chưa đổi được. Mật khẩu vẫn giữ nguyên.')
      return
    }
    setTeacherOldPass(''); setTeacherNewPass('')
    setSecurityMsg('Đã đổi mật khẩu giáo viên mẫu/demo trên máy này. Lần sau thầy đăng nhập trên máy này bằng mật khẩu mới. Đây chưa phải mật khẩu máy chủ: máy khác vẫn dùng mật khẩu mẫu ban đầu cho tới khi nối xác thực máy chủ.')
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
    if (!studentOldPass || studentNewPass.length < 6) {
      setStudentPassMsg('Em nhập mật khẩu cũ và mật khẩu mới từ 6 ký tự trở lên nhé. Chưa có gì thay đổi.')
      return
    }
    if (authMethod === 'server') {
      setStudentPassMsg('Chưa hỗ trợ đổi mật khẩu tài khoản máy chủ ngay trong web này. Mật khẩu của em vẫn giữ nguyên, em báo thầy cấp lại nếu cần nhé.')
      return
    }
    const sample = students.find((st) => st.id.toLowerCase() === accountId.toLowerCase())
    if (!sample) {
      setStudentPassMsg('Tài khoản của em không phải tài khoản mẫu/demo trên máy này nên web chưa đổi mật khẩu được. Mật khẩu vẫn giữ nguyên, em báo thầy nhé.')
      return
    }
    if (sample.password !== studentOldPass) {
      setStudentPassMsg('Mật khẩu cũ chưa đúng nên chưa đổi được. Mật khẩu của em vẫn giữ nguyên.')
      return
    }
    setStudents((list) => list.map((st) => (st.id === sample.id ? { ...st, password: studentNewPass } : st)))
    setStudentOldPass(''); setStudentNewPass('')
    setStudentPassMsg('Đã đổi mật khẩu tài khoản mẫu/demo trên máy này. Lần sau em đăng nhập trên máy này bằng mật khẩu mới nhé.')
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
            if (!user) { setRole('student'); setScreen('home'); setLoginError('') }
            else if (accountId === teacherId) { setRole('student'); setScreen(currentCode ? 'take' : 'exams') }
            else { setRole('student'); setScreen(currentCode ? 'take' : 'exams') }
          }}>Học sinh</button>
          <button className={role === 'teacher' ? 'active' : ''} onClick={() => {
            if (!user) { setRole('teacher'); setScreen('home'); setLoginError('') }
            else if (accountId === teacherId) { setRole('teacher'); setScreen('teacher') }
            else alert('Em đang đăng nhập học sinh. Em đăng xuất trước nếu thầy cần vào khu vực giáo viên nhé.')
          }}>Giáo viên</button>
        </div>
      </header>

      {screen === 'home' && (
        <main className="card narrow">
          <h2>{role === 'teacher' ? 'Đăng nhập giáo viên' : 'Đăng nhập học sinh'}</h2>
          <form onSubmit={(e) => { e.preventDefault(); void login() }}>
          <label>ID đăng nhập
            <input value={loginId} disabled={loginBusy} onChange={(e) => { setLoginId(e.target.value); setLoginError('') }}
              placeholder={role === 'teacher' ? 'Nhập ID của thầy' : 'Nhập ID của em'} autoComplete="username" />
          </label>
          <label>Mật khẩu
            <span className="pass-row">
              <input type={showPass ? 'text' : 'password'} value={loginPass} disabled={loginBusy}
                onChange={(e) => { setLoginPass(e.target.value); setLoginError('') }} autoComplete="current-password" />
              <button type="button" onClick={() => setShowPass(!showPass)}>{showPass ? 'Ẩn' : 'Hiện'}</button>
            </span>
          </label>
          {role === 'teacher' && teacherSecurity.twoFactor && (
            <label>Mã 6 số của giáo viên
              <input inputMode="numeric" maxLength={6} value={loginCode} disabled={loginBusy}
                onChange={(e) => setLoginCode(e.target.value.replace(/\D/g, ''))}
                placeholder="Nhập mã 6 số" autoComplete="one-time-code" />
            </label>
          )}
          {sessionMsg && <p className="session-alert" role="alert">{sessionMsg}</p>}
          {loginError && <p className="login-error" role="alert">{loginError}</p>}
          {loginBusy && <p className="login-busy" role="status" aria-live="polite">{role === 'teacher' ? 'Đang kiểm tra mật khẩu giáo viên, thầy chờ ít giây nhé…' : 'Đang kiểm tra đăng nhập với máy chủ của thầy, em chờ ít giây nhé…'}</p>}
          <button type="submit" className="primary big" disabled={loginBusy}>
            {loginBusy ? 'Đang kiểm tra đăng nhập…' : 'Đăng nhập'}</button>
          </form>
          {role === 'teacher'
            ? <p className="muted">Khu vực này chỉ dành cho giáo viên. Mật khẩu giáo viên được kiểm tra với máy chủ; khi máy chủ chưa nối, chỉ tài khoản giáo viên mẫu/demo đúng mật khẩu mới vào được.</p>
            : <>
                <ol className="three-rules">
                  <li>Kéo thả thẻ đáp án vào ô đích; trên điện thoại chạm thẻ rồi chạm ô đích.</li>
                  <li>Bài tự lưu sau mỗi lựa chọn.</li>
                  <li>Ở lại trang làm bài; rời trang thầy thấy đèn đỏ nhưng bài không bị khóa.</li>
                </ol>
                <p className="muted">Đăng nhập bằng ID và mật khẩu thầy cấp. Quên mật khẩu thì báo thầy để được cấp lại.</p>
              </>}
        </main>
      )}

      {screen === 'exams' && (
        <main className="card">
          <h2>Bài kiểm tra của lớp 10A</h2>
          <p className="muted">Xin chào {user}. Em chọn bài thầy đã mở để làm nhé.{sessionExpiresAt > 0 && ` Phiên đăng nhập còn hiệu lực đến ${fmtTime(new Date(sessionExpiresAt).toISOString())}.`}</p>
          {loginNotice && <p className="session-alert" role="status">{loginNotice}</p>}
          <section className="panel student-choice" aria-label="Em chọn việc muốn làm">
            <h3>Em muốn làm gì?</h3>
            <p className="muted">Em không bắt buộc đổi mật khẩu. Chưa đổi mật khẩu vẫn vào làm bài bình thường.</p>
            <div className="dialog-actions">
              <button className="primary big" onClick={() => {
                const latestExam = exams.find((exam) => exam.code === currentCode && exam.visible)
                const openExam = exams.find((exam) => exam.visible && examSessionStatus(exam, nowMs) === 'open')
                const doneExam = exams.find((exam) => exam.visible && progressStore[`${accountId.toLowerCase()}::${exam.code}`]?.result)
                const target = latestExam ?? openExam ?? doneExam
                if (target) startExam(target)
                else setLoginNotice('Thầy chưa mở phiên làm bài. Em chờ thầy mở rồi bấm “Vào làm bài” nhé.')
              }}>Vào làm bài</button>
              <button className="big" aria-expanded={showStudentPassword}
                onClick={() => setShowStudentPassword((old) => !old)}>Đổi mật khẩu</button>
              <button onClick={logout}>Đăng xuất</button>
            </div>
          </section>
          {exams.filter((e) => e.visible).map((exam) => (
            <article key={exam.code} className="exam-row">
              <div>
                <strong>{exam.name}</strong>
                <p className="muted">{exam.code} · Lớp {exam.className} · {exam.mode === 'practice' ? 'Luyện tập (mở gợi ý)' : 'Kiểm tra (khóa gợi ý)'}
                  {' · '}{sessionStatusText(exam, nowMs)} · Thời gian làm bài {exam.durationMinutes ?? 45} phút
                  {exam.sessionOpen && exam.sessionEndsAt && examSessionStatus(exam, nowMs) === 'open' && (
                    <> · <strong>Hạn chót chung {fmtHour(new Date(exam.sessionEndsAt).getTime())}</strong>
                    {' · Vào bây giờ em còn '}<strong>{fmtClock((new Date(exam.sessionEndsAt).getTime() - nowMs) / 1000)}</strong>
                    {' (vào muộn thì ít thời gian hơn, cả lớp cùng giờ kết thúc)'}</>
                  )}</p>
              </div>
              {(() => { const p = progressStore[`${accountId.toLowerCase()}::${exam.code}`]; return p?.result ? (
                <p className="ok">Đã nộp bài{p.submittedAt ? ` lúc ${fmtTime(p.submittedAt)}` : ''}: {p.result.score}/{p.result.total} ý = {(p.result.score * 10 / p.result.total).toFixed(1).replace('.', ',')} điểm</p>
              ) : null })()}
              <button className="primary" onClick={() => startExam(exam)}
                disabled={!progressStore[`${accountId.toLowerCase()}::${exam.code}`]?.result && examSessionStatus(exam, nowMs) !== 'open'}>
                {progressStore[`${accountId.toLowerCase()}::${exam.code}`]?.result ? 'Xem kết quả' : examSessionStatus(exam, nowMs) === 'open' ? 'Làm bài' : examSessionStatus(exam, nowMs) === 'expired' ? 'Phiên đã hết giờ' : 'Chờ thầy mở phiên'}</button>
            </article>
          ))}
          {exams.every((e) => !e.visible) && <p>Thầy chưa mở bài nào. Em chờ thầy mở bài rồi quay lại nhé.</p>}
          {showStudentPassword && (
          <section className="panel">
            <h3>Đổi mật khẩu của em</h3>
            <p className="muted">Đổi hay không là tùy em. Không đổi mật khẩu vẫn làm bài được.</p>
            <p className="muted">Tài khoản mẫu/demo trên máy này đổi được ngay tại đây. Tài khoản máy chủ chưa hỗ trợ đổi trong web, em báo thầy cấp lại.</p>
            <label>Mật khẩu cũ
              <input type="password" value={studentOldPass} autoComplete="current-password"
                onChange={(e) => setStudentOldPass(e.target.value)} placeholder="Nhập mật khẩu cũ" />
            </label>
            <label>Mật khẩu mới
              <input type="password" value={studentNewPass} autoComplete="new-password"
                onChange={(e) => setStudentNewPass(e.target.value)} placeholder="Nhập mật khẩu mới" />
            </label>
            <button className="primary" onClick={changeStudentPassword}>Đổi mật khẩu</button>
            {studentPassMsg && <p className="sync-note" role="status">{studentPassMsg}</p>}
          </section>
          )}
        </main>
      )}

      {screen === 'take' && current && (
        <main className={showBook && current.allowBook && textbookUrl ? 'take-layout with-book' : 'take-layout'}>
          {showBook && current.allowBook && textbookUrl && (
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
              {current.allowBook && textbookUrl && <button onClick={() => setShowBook(!showBook)}>{showBook ? 'Ẩn sách' : 'Xem sách'}</button>}
              <button onClick={logout}>Đăng xuất</button>
            </div>
            <div className="progress-wrap">
              <div className="sticky-bar">
                <div className={`timer-chip ${remainingSec <= 60 ? 'danger' : remainingSec <= 300 ? 'warning' : ''}`}
                  role="timer" aria-label={`Thời gian còn lại ${fmtClock(remainingSec)}`}>
                  <span className="timer-icon" aria-hidden="true">⏱</span><strong>{fmtClock(remainingSec)}</strong>
                  {deadlineMs > 0 && <span className="timer-deadline">hạn {fmtHour(deadlineMs)}</span>}
                </div>
                <span className="sticky-count">{answered}/{totalItems} ý</span>
                {flaggedQuestionIds.length > 0 && (
                  <button type="button" className="sticky-tool flagged-count" onClick={() => jumpToQuestion(flaggedQuestionIds[0])}>
                    ⚑ {flaggedQuestionIds.length}</button>
                )}
                <button type="button" className="sticky-tool" aria-expanded={toolsOpen} aria-label="Mở máy tính và ô nháp"
                  onClick={() => setToolsOpen(!toolsOpen)}>
                  <span className="label-full">Máy tính · Nháp</span><span className="label-short">Tính·Nháp</span>
                </button>
                <button type="button" className="primary sticky-submit" onClick={submit} aria-label="Nộp bài"
                  disabled={progress.manualLocked || Boolean(progress.result)}>
                  <span className="label-full">Nộp bài</span><span className="label-short">Nộp</span>
                </button>
              </div>
              <div className="progress" aria-hidden="true"><span style={{ width: `${(answered / totalItems) * 100}%` }} /></div>
              <nav className="qmap" aria-label="Danh sách câu, bấm để nhảy tới câu">
                {questions.map((q) => {
                  const done = q.items.every((i) => (answers[i.id] ?? '').trim())
                  const flagged = flaggedQuestionIds.includes(q.id)
                  return (
                    <a key={q.id} href={`#cau-${q.id}`}
                      aria-label={`Câu ${q.id}${done ? ', đã làm đủ' : ', chưa làm đủ'}${flagged ? ', đang phân vân' : ''}`}
                      onClick={(e) => { e.preventDefault(); jumpToQuestion(q.id) }}
                      className={`${done ? 'done' : ''}${flagged ? ' flagged' : ''}`}>
                      {q.id}{flagged && <span className="qmap-flag" aria-hidden="true">⚑</span>}
                    </a>
                  )
                })}
              </nav>
            </div>
            <div className="take-subbar">
              {lateBySec > 0 && deadlineMs > 0 && !lateNoteClosed && (
                <p className="late-note" role="status">
                  Em vào muộn {Math.floor(lateBySec / 60)} phút {lateBySec % 60} giây so với lúc thầy mở phiên,
                  nên em còn <strong>{fmtClock(remainingSec)}</strong> đến hạn chót chung {fmtHour(deadlineMs)} (cả lớp cùng giờ kết thúc).
                  <button type="button" className="late-close" aria-label="Đóng ghi chú vào muộn"
                    onClick={() => setLateNoteClosed(true)}>Đã hiểu</button>
                </p>
              )}
              <p className={`sync-status compact-sync ${progress.teacherReceivedAt ? 'done' : 'waiting'}`} role="status" aria-live="polite">
                {syncStateText}{savedAt && ` · Lưu trên máy lúc ${savedAt}.`}
              </p>
              {integrityWarning && (
                <div className="integrity-warning" role="alert">
                  <strong>Nhắc em:</strong> {integrityWarning}
                  <button onClick={() => setIntegrityWarning('')}>Em đã hiểu</button>
                </div>
              )}
              <details className="take-more">
                <summary>Nhắc làm bài · Đã làm {answered}/{totalItems} ý{current.trackFocus ? ` · Rời trang ${countLeaves(progress.integrityEvents)} lần` : ''}</summary>
                <ol className="three-rules compact">
                  <li>Chọn một đáp án mỗi ý.</li><li>Bài tự lưu trên máy sau mỗi lựa chọn.</li>
                  <li>Rời trang chỉ bị cảnh báo đèn đỏ, bài không bị khóa.</li>
                  <li>Câu nào phân vân, bấm ⚑ Phân vân để quay lại sau.</li>
                </ol>
                {missingItems.length > 0 && <button onClick={() => jumpToQuestion(missingItems[0].questionId)}>
                  Tới ý chưa làm đầu tiên ({missingItems.length} ý)</button>}
                {flaggedQuestionIds.length > 0 && (
                  <p className="flagged-list">Câu đang phân vân:{' '}
                    {flaggedQuestionIds.map((id) => (
                      <button key={id} type="button" onClick={() => jumpToQuestion(id)}>Câu {id}</button>
                    ))}
                  </p>
                )}
              </details>
            </div>
            {toolsOpen && (
              <section className="tools-panel" aria-label="Máy tính và ô nháp trong trang">
                <div className="tools-head">
                  <strong>Máy tính · Ô nháp</strong>
                  <button type="button" onClick={() => setToolsOpen(false)}>Đóng</button>
                </div>
                <label className="calc-label">Biểu thức (dùng dấu phẩy cho số thập phân)
                  <span className="calc-row">
                    <input value={calcExpr} inputMode="decimal" placeholder="Ví dụ: 0,5×1,5×8^2"
                      onChange={(e) => { setCalcExpr(e.target.value); setCalcResult('') }}
                      onKeyDown={(e) => {
                        if (e.key !== 'Enter') return
                        e.preventDefault()
                        try { setCalcResult(formatCalcResult(evaluateExpression(calcExpr))) }
                        catch { setCalcResult('Biểu thức chưa đúng, em kiểm tra lại nhé.') }
                      }} />
                    <button type="button" className="primary" onClick={() => {
                      try { setCalcResult(formatCalcResult(evaluateExpression(calcExpr))) }
                      catch { setCalcResult('Biểu thức chưa đúng, em kiểm tra lại nhé.') }
                    }}>=</button>
                  </span>
                </label>
                <div className="calc-keys" aria-label="Phím máy tính">
                  {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', ',', '(', ')', '+', '^2', '√(', '⌫'].map((key) => (
                    <button key={key} type="button" onClick={() => {
                      setCalcResult('')
                      setCalcExpr((old) => key === '⌫' ? old.slice(0, -1) : old + key)
                    }}>{key}</button>
                  ))}
                  <button type="button" onClick={() => { setCalcExpr(''); setCalcResult('') }}>Xóa</button>
                </div>
                {calcResult && <p className="calc-result" role="status">{calcResult}</p>}
                <p className="muted">Kết quả làm tròn 10 chữ số có nghĩa; dấu ≈ nghĩa là kết quả đã làm tròn.</p>
                <label>Ô nháp (chỉ lưu trên máy này, không nộp, không gửi cho thầy)
                  <textarea rows={4} value={progress.scratchNotes ?? ''}
                    placeholder="Em nháp tóm tắt, công thức, thay số ở đây…"
                    onChange={(e) => patchProgress({ scratchNotes: e.target.value })} />
                </label>
              </section>
            )}
            {questions.map((q) => (
              <article key={q.id} id={`cau-${q.id}`} className={`question part-${q.part.charAt(0).toLowerCase()}${flaggedQuestionIds.includes(q.id) ? ' question-flagged' : ''}`}>
                <div className="question-head">
                  <div>
                    <p className="part">{q.part}</p>
                    <h3>Câu {q.id}. {q.title}</h3>
                  </div>
                  <button type="button" aria-pressed={flaggedQuestionIds.includes(q.id)}
                    className={`flag-button${flaggedQuestionIds.includes(q.id) ? ' active' : ''}`}
                    onClick={() => toggleFlag(q.id)}>
                    {flaggedQuestionIds.includes(q.id) ? '⚑ Đang phân vân' : '⚑ Phân vân'}
                  </button>
                </div>
                <QuestionIllustration id={q.id} practice={current.mode === 'practice'} />
                <p>{q.stem}</p>
                {q.items.map((item) => (
                  <div key={item.id} className="item">
                    <p>{item.label}</p>
                    {item.numeric ? (
                      <div className="step-chips" aria-label="Các bước làm ý này">
                        <span><strong>1. Công thức · thay số</strong>{item.stepText?.split(':').slice(1).join(':').trim() || item.label}</span>
                        <span><strong>2. Tính ra đáp số</strong>Em tự tính, rồi tìm đáp số trong các thẻ dưới</span>
                        <span><strong>3. Kéo thả đáp số</strong>Kéo thẻ vào ô đích, hoặc chạm thẻ rồi chạm ô đích{item.unit ? ` · Đơn vị: ${item.unit}` : ''}</span>
                      </div>
                    ) : (
                      <p className="drag-help">Kéo thả thẻ đáp án vào ô đích. Trên điện thoại: chạm thẻ đáp án trước, rồi chạm ô đích.</p>
                    )}
                    <button type="button"
                      className={`answer-slot${answers[item.id] ? ' filled' : ''}${pickedChip?.itemId === item.id ? ' ready' : ''}`}
                      aria-label={`Ô đích ý ${item.id}${answers[item.id] ? `, đang có đáp án ${answers[item.id]}` : ', chưa có đáp án'}`}
                      onClick={() => {
                        if (pickedChip?.itemId === item.id) {
                          setAnswers({ ...answers, [item.id]: pickedChip.option })
                          setPickedChip(null)
                        }
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault()
                        let dropped = ''
                        try {
                          const parsed = JSON.parse(e.dataTransfer.getData('application/x-ltvl-option') || '{}') as { itemId?: string; option?: string }
                          if (parsed.itemId === item.id) dropped = parsed.option ?? ''
                        } catch { dropped = '' }
                        if (dropped && item.options?.includes(dropped)) {
                          setAnswers({ ...answers, [item.id]: dropped })
                          setPickedChip(null)
                        }
                      }}>
                      <span>Ô đích · Đáp án của em:</span>
                      <strong>{matchChoiceOption(answers[item.id] ?? '', item.options, item.answer, item.accept) || answers[item.id]
                        || (pickedChip?.itemId === item.id ? `Chạm vào đây để đặt: ${pickedChip.option}` : 'chưa đặt đáp án')}</strong>
                    </button>
                    <div className={item.kind === 'truefalse' ? 'answer-chips tf-chips' : 'answer-chips'}
                      role="group" aria-label={`Các thẻ đáp án ý ${item.id}`}>
                      {item.options?.map((opt, optionIndex) => {
                        const placed = answers[item.id] === opt
                          || Boolean(answers[item.id] && item.kind !== 'text' && isCorrect(answers[item.id], opt, opt === item.answer ? item.accept : undefined))
                        const picked = pickedChip?.itemId === item.id && pickedChip.option === opt
                        return (
                          <button key={opt} type="button" draggable
                            className={`answer-chip${placed ? ' placed' : ''}${picked ? ' picked' : ''}`}
                            aria-pressed={picked || placed}
                            title="Kéo thả vào ô đích, hoặc chạm thẻ này rồi chạm ô đích"
                            onClick={() => setPickedChip(picked ? null : { itemId: item.id, option: opt })}
                            onDoubleClick={() => { setAnswers({ ...answers, [item.id]: opt }); setPickedChip(null) }}
                            onDragStart={(e) => {
                              e.dataTransfer.setData('application/x-ltvl-option', JSON.stringify({ itemId: item.id, option: opt })); e.dataTransfer.setData('text/plain', opt)
                              e.dataTransfer.effectAllowed = 'copy'
                              setPickedChip({ itemId: item.id, option: opt })
                            }}>
                            {item.kind !== 'truefalse' && !/^[a-h]\.\s/.test(opt) && <strong>{String.fromCharCode(65 + optionIndex)}.</strong>} {opt}
                            {picked && <span className="chip-state">Đang cầm — chạm ô đích</span>}
                            {placed && !picked && <span className="chip-state">Đã đặt vào ô</span>}
                          </button>
                        )
                      })}
                    </div>
                    {(answers[item.id] ?? '') && (
                      <button type="button" className="clear-choice"
                        onClick={() => { setAnswers({ ...answers, [item.id]: '' }); setPickedChip(null) }}>
                        Bỏ đáp án khỏi ô
                      </button>
                    )}
                    {current.mode === 'practice' && <details><summary>Gợi ý cách làm</summary><p>{item.hint}</p></details>}
                  </div>
                ))}
              </article>
            ))}
            <button className="primary big" onClick={submit} disabled={progress.manualLocked || Boolean(progress.result)}>{progress.result ? 'Đã nộp bài' : 'Nộp bài'}</button>
            {showSubmitConfirm && (
              <div className="overlay" role="dialog" aria-modal="true" aria-label="Xác nhận nộp bài">
                <div className="dialog">
                  <h3>Em chắc chắn nộp bài chứ?</h3>
                  <p>Em đã làm <strong>{answered}/{totalItems} ý</strong>
                    {missingItems.length > 0
                      ? <> · còn <strong>{missingItems.length} ý chưa làm</strong></>
                      : ' · đã làm đủ tất cả các ý'}
                    {flaggedQuestionIds.length > 0 && <> · <strong>{flaggedQuestionIds.length} câu đang phân vân</strong></>}
                    {' · còn '}<strong>{fmtClock(remainingSec)}</strong>.</p>
                  <p className="muted">Bài chỉ nộp một lần, nộp xong không sửa để dò điểm được. Em kiểm tra lại rồi hãy nộp nhé.</p>
                  {missingItems.length > 0 && (
                    <>
                      <p><strong>Ý chưa làm</strong> (bấm để tới làm tiếp):</p>
                      <div className="missing-list">
                        {missingItems.slice(0, 30).map(({ questionId, item }) => (
                          <button key={item.id} onClick={() => jumpToQuestion(questionId)}>Câu {questionId} · {item.id}</button>
                        ))}
                      </div>
                    </>
                  )}
                  {flaggedQuestionIds.length > 0 && (
                    <p className="flagged-list"><strong>Câu phân vân:</strong>{' '}
                      {flaggedQuestionIds.map((id) => (
                        <button key={id} type="button" onClick={() => jumpToQuestion(id)}>Câu {id}</button>
                      ))}
                    </p>
                  )}
                  <div className="dialog-actions">
                    <button onClick={() => setShowSubmitConfirm(false)}>Làm tiếp, chưa nộp</button>
                    <button className="primary" onClick={() => { setShowSubmitConfirm(false); gradeAndSubmit('manual') }}>
                      {missingItems.length > 0 ? 'Vẫn nộp bài' : 'Nộp bài ngay'}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {progress.manualLocked && accountId !== teacherId && (
              <div className="overlay" role="alertdialog" aria-modal="true" aria-label="Bài tạm khóa">
                <div className="dialog">
                  <h3>Bài của em đang tạm khóa</h3>
                  <p>{"Thầy đang tạm khóa bài của em."} Bài làm và tiến độ của em vẫn được giữ nguyên.</p>
                  <p className="muted">Em báo thầy mở khóa rồi đăng nhập lại để làm tiếp đúng chỗ cũ nhé.</p>
                  <button onClick={logout}>Đăng xuất</button>
                </div>
              </div>
            )}
            {!progress.manualLocked && current.mode === 'test' && current.requireFullscreen
              && !isFullscreen && !fullscreenUnsupported && accountId !== teacherId && (
              <div className="integrity-warning" role="status">
                <strong>Em nên vào toàn màn hình để làm bài kiểm tra.</strong>
                <span> Chuyển màn hình chỉ bị ghi nhận và báo thầy bằng đèn đỏ, bài không bị khóa.</span>
                <button className="primary" onClick={enterFullscreen}>Vào toàn màn hình</button>
              </div>
            )}
          </section>
        </main>
      )}

      {screen === 'result' && result && current && (
        <main className="card">
          <p className="ok" role="status">Em đã bấm nộp bài{progress.submitReason === 'timeout' ? ' (hết giờ, hệ thống tự nộp)' : ''}. Trạng thái gửi cho thầy ở khung dưới đây.</p>
          <section className={`sync-state-box ${progress.teacherReceivedAt ? 'received' : submitEntry && sendingSyncIds.includes(submitEntry.id) ? 'sending' : 'local'}`}
            role="status" aria-live="polite">
            <strong>{progress.teacherReceivedAt
              ? '✓ Thầy đã nhận bài'
              : submitEntry && sendingSyncIds.includes(submitEntry.id)
                ? 'Đang gửi bài cho thầy…'
                : progress.serverReceivedAt
                  ? 'Máy chủ đã nhận, thầy chưa thấy trên bảng điểm'
                  : 'Bài đã lưu trên máy này, thầy chưa nhận'}</strong>
            <p>{syncStateText}</p>
            {!progress.teacherReceivedAt && (
              <button type="button" className="primary" onClick={retrySyncNow}
                disabled={Boolean(submitEntry && sendingSyncIds.includes(submitEntry.id))}>
                {submitEntry && sendingSyncIds.includes(submitEntry.id) ? 'Đang gửi…' : 'Gửi lại cho thầy ngay'}
              </button>
            )}
          </section>
          <h2>Kết quả: {result.score}/{result.total} ý = {(result.score * 10 / result.total).toFixed(1).replace('.', ',')} điểm</h2>
          <p className="muted">{user} · {current.name}{progress.submittedAt ? ` · Thời gian nộp: ${fmtTime(progress.submittedAt)}` : ''} · Rời trang làm bài: {focusEvents.length} lần</p>
          <section className="panel"><h3>Điểm theo phần</h3>
            <div className="stats">
              {[...new Set(questions.map((q) => q.part))].map((part) => {
                const items = questions.filter((q) => q.part === part).flatMap((q) => q.items).filter((i) => i.kind !== 'text')
                const got = items.filter((i) => isCorrect(answers[i.id] ?? '', i.answer, i.accept)).length
                return <div key={part}><strong>{got}/{items.length}</strong><span>{part}</span></div>
              })}
            </div>
            {(current.mode === 'test' || !current.showAnswers) && <p className="muted">Bài đã nộp một lần và đã khóa sửa để chống dò đáp án.</p>}
          </section>
          {current.showAnswers ? questions.map((q) => (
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
          )) : <p>Đáp án đang được khóa nên em chỉ xem điểm. Thầy sẽ chữa bài và mở đáp án sau.</p>}
          <p className="muted">Nếu khung trên chưa ghi “Thầy đã nhận bài”, em sao chép mã kết quả rồi gửi mã đó cho thầy (bấm sao chép chưa phải đã gửi). Bài vẫn được giữ trên máy này, em đừng xóa dữ liệu trình duyệt.</p>
          <div className="dialog-actions">
            <button className="primary" onClick={copyResultForTeacher}>Sao chép mã kết quả gửi thầy</button>
            <button onClick={downloadResultForTeacher}>Tải mã kết quả</button>
          </div>
          {syncMessage && <p className="sync-note" role="status">{syncMessage}</p>}
          <button className="primary" onClick={() => setScreen('exams')}>Về danh sách bài</button>
          <button onClick={logout}>Đăng xuất</button>
        </main>
      )}

      {screen === 'teacher' && (
        <main className="card">
          <h2>Khu vực của giáo viên</h2>
          <p className="muted">ID giáo viên: {teacherId} · Lớp 10A · Bài rút gọn 14 câu/44 ý · {totalGraded} ý có điểm. Thầy mở hoặc tắt từng bài, chọn luyện tập hay kiểm tra ở dưới.</p>
          <div className="stats">
            <div><strong>32</strong><span>học sinh lớp 10A</span></div>
            <div><strong>{exams.filter((e) => e.visible).length}/{exams.length}</strong><span>bài đang bật</span></div>
            <div><strong>{focusEvents.length}</strong><span>lần rời trang trong lượt xem này</span></div>
          </div>
          <section className="panel">
            <h3>Bảng quản lý trực tiếp</h3>
            <div className="board-refresh-row">
              <button className="primary" onClick={refreshTeacherBoard}>Cập nhật tiến độ</button>
              <span className="muted">Cập nhật lần cuối: {fmtTime(lastBoardUpdatedAt)} · Tự cập nhật mỗi 3 phút</span>
            </div>
            {boardSyncMsg && <p className="sync-note" role="status">{boardSyncMsg}</p>}
            <label>Nhận mã kết quả học sinh gửi
              <textarea value={resultImportText} onChange={(e) => setResultImportText(e.target.value)}
                placeholder="Dán mã kết quả học sinh gửi vào đây" rows={3} />
            </label>
            <button className="primary" onClick={importResultForTeacher}>Nhận kết quả vào bảng</button>
            {resultImportMsg && <p className="ok" role="status">{resultImportMsg}</p>}
            <p className="muted">Đèn xanh là đang làm, đèn xám là chưa vào, dấu ✓ là đã nộp. Học sinh mở tab khác hoặc rời trang thì dòng của em sáng đèn đỏ kèm số lần và thời gian; em quay lại đèn đỏ vẫn giữ, thầy bấm xác nhận mới tắt. Ảnh kèm theo (chỉ ở bài Kiểm tra, chụp thưa 30 giây/lần; Luyện tập không chụp) là màn hình bài làm lúc rời trang; trình duyệt không chụp được nội dung tab khác.</p>
            <label>Bài đang theo dõi
              <select value={boardExamCode || exams[0]?.code || ''} onChange={(e) => setBoardExamCode(e.target.value)}>
                {exams.map((e) => <option key={e.code} value={e.code}>{e.name} — {sessionStatusText(e, nowMs)}</option>)}
              </select>
            </label>
            {(() => {
              const exam = exams.find((e) => e.code === (boardExamCode || exams[0]?.code)) ?? exams[0]
              if (!exam) return null
              const ids = new Map<string, { name: string; order: number; demo: boolean }>()
              classRoster.forEach((st) => ids.set(st.id.toLowerCase(), { name: st.name, order: st.order, demo: false }))
              students.forEach((st, index) => {
                if (!ids.has(st.id.toLowerCase())) {
                  ids.set(st.id.toLowerCase(), { name: st.name, order: 100 + index, demo: demoStudentIds.includes(st.id.toLowerCase()) })
                }
              })
              Object.keys(progressStore).forEach((key) => {
                const [sid, code] = key.split('::')
                if (code === exam.code && sid !== teacherId && !ids.has(sid)) {
                  ids.set(sid, { name: sid, order: 200, demo: demoStudentIds.includes(sid) })
                }
              })
              const rows = [...ids.entries()].map(([sid, meta]) => {
                const key = `${sid}::${exam.code}`
                const p: ProgressState = { ...emptyProgress(), ...progressStore[key] }
                const done = questions.flatMap((q) => q.items).filter((item) => item.kind !== 'text' && (p.answers[item.id] ?? '').trim()).length
                const status = p.result ? 'submitted' : p.enteredAt || done > 0 ? 'doing' : 'not-entered'
                const leaves = countLeaves(p.integrityEvents)
                return { sid, name: meta.name, order: meta.order, demo: meta.demo, key, p, done, status, leaves }
              })
              const realRows = rows.filter((r) => !r.demo && r.order <= 32)
              const submittedReal = realRows.filter((r) => r.status === 'submitted' && r.p.result)
              const sortedRows = [...rows].sort((a, b) => {
                const byOrder = a.order - b.order || a.name.localeCompare(b.name, 'vi')
                if (studentSort === 'score-desc') return (b.p.result?.score ?? -1) - (a.p.result?.score ?? -1) || byOrder
                if (studentSort === 'score-asc') return (a.p.result?.score ?? 999) - (b.p.result?.score ?? 999) || byOrder
                if (studentSort === 'submitted') return String(b.p.submittedAt || '').localeCompare(String(a.p.submittedAt || '')) || byOrder
                if (studentSort === 'progress') return b.done - a.done || byOrder
                if (studentSort === 'leaves') return b.leaves - a.leaves || byOrder
                return byOrder
              })
              const counts = {
                notEntered: realRows.filter((r) => r.status === 'not-entered').length,
                doing: realRows.filter((r) => r.status === 'doing').length,
                submitted: submittedReal.length,
                alerts: rows.filter((r) => r.p.alertActive).length,
              }
              const bestStudent = [...submittedReal].sort((a, b) => (b.p.result?.score ?? 0) - (a.p.result?.score ?? 0) || a.order - b.order)[0]
              const weakestStudent = [...submittedReal].sort((a, b) => (a.p.result?.score ?? 0) - (b.p.result?.score ?? 0) || a.order - b.order)[0]
              const partStats = ['A', 'B', 'C', 'D', 'E'].map((part) => {
                const partQuestions = questions.filter((q) => q.part.startsWith(`${part}.`))
                const gradedItems = partQuestions.flatMap((q) => q.items.filter((item) => item.kind !== 'text'))
                const correct = submittedReal.reduce((sum, row) => sum + gradedItems.filter((item) =>
                  isCorrect(row.p.answers[item.id] ?? '', item.answer, item.accept)).length, 0)
                const total = submittedReal.length * gradedItems.length
                return { part, label: partQuestions[0]?.part ?? `Phần ${part}`, correct, total, rate: total ? correct * 100 / total : 0 }
              })
              return (
                <>
                  <div className="stats">
                    <div><strong>{counts.notEntered}/32</strong><span>chưa vào</span></div>
                    <div><strong>{counts.doing}/32</strong><span>đang làm</span></div>
                    <div><strong>{counts.submitted}/32</strong><span>đã nộp</span></div>
                    <div><strong>{counts.alerts}</strong><span>đèn đỏ chờ thầy xác nhận</span></div>
                  </div>
                  <p className="muted">
                    {exam.sessionOpen && exam.sessionStartedAt && exam.sessionEndsAt
                      ? <>Phiên mở lúc <strong>{fmtTime(exam.sessionStartedAt)}</strong>, hạn chót chung của cả lớp{' '}
                          <strong>{fmtHour(new Date(exam.sessionEndsAt).getTime())}</strong>
                          {' '}({fmtTime(exam.sessionEndsAt)}), còn <strong>{fmtClock((new Date(exam.sessionEndsAt).getTime() - nowMs) / 1000)}</strong>.
                          Học sinh vào muộn còn ít thời gian hơn; cột “Hạn chót / còn lại” dưới đây dùng đúng hạn chót trên đồng hồ của học sinh.</>
                      : 'Phiên chưa mở. Khi thầy mở phiên, cả lớp dùng chung một hạn chót; học sinh vào muộn còn ít thời gian hơn.'}
                  </p>
                  <div className="dialog-actions">
                    <button className="primary" onClick={() => setSessionOpen(exam, true)}>Mở phiên bài này</button>
                    <button onClick={() => {
                      setSessionOpen(exam, false)
                      setSecurityMsg('Đã đóng phiên cả lớp cho bài này. Học sinh chưa vào sẽ không vào mới được; tiến độ đã làm vẫn giữ nguyên.')
                    }}>Đóng phiên cả lớp</button>
                  </div>
                  <div className="analysis-grid">
                    <section className="analysis-card">
                      <h4>Bạn làm đúng nhiều nhất</h4>
                      {bestStudent?.p.result
                        ? <p><strong>{bestStudent.name}</strong><br />{bestStudent.p.result.score}/{bestStudent.p.result.total} ý · {(bestStudent.p.result.score * 10 / bestStudent.p.result.total).toFixed(1).replace('.', ',')} điểm</p>
                        : <p>Chưa có học sinh thật nộp bài.</p>}
                    </section>
                    <section className="analysis-card">
                      <h4>Bạn yếu nhất trong bài đã nộp</h4>
                      {weakestStudent?.p.result
                        ? <p><strong>{weakestStudent.name}</strong><br />{weakestStudent.p.result.score}/{weakestStudent.p.result.total} ý · {(weakestStudent.p.result.score * 10 / weakestStudent.p.result.total).toFixed(1).replace('.', ',')} điểm</p>
                        : <p>Chưa có học sinh thật nộp bài.</p>}
                    </section>
                    <section className="analysis-card">
                      <h4>Đúng theo phần A–E</h4>
                      <div className="part-bars">
                        {partStats.map((part) => (
                          <div key={part.part} className="part-bar-row" title={part.label}>
                            <span>Phần {part.part}</span>
                            <span className="part-bar"><span style={{ width: `${Math.min(100, part.rate)}%` }} /></span>
                            <strong>{part.total ? `${Math.round(part.rate)}%` : '—'}</strong>
                          </div>
                        ))}
                      </div>
                      <p className="muted">Chỉ tính {submittedReal.length} bài thật đã nộp; demo không tính vào lớp.</p>
                    </section>
                  </div>
                  <div className="sort-row">
                    <label>Sắp xếp danh sách học sinh
                      <select value={studentSort} onChange={(e) => setStudentSort(e.target.value as typeof studentSort)}>
                        <option value="roster">Thứ tự bảng điểm / sổ điểm</option>
                        <option value="score-desc">Điểm cao → thấp</option>
                        <option value="score-asc">Điểm thấp → cao</option>
                        <option value="submitted">Thời gian nộp mới nhất trước</option>
                        <option value="progress">Tiến độ nhiều → ít</option>
                        <option value="leaves">Số lần chuyển màn hình nhiều → ít</option>
                      </select>
                    </label>
                  </div>
                  <div className="board-wrap">
                    <table className="board-table">
                      <thead><tr><th>STT</th><th>Trạng thái</th><th>Học sinh</th><th>Tiến độ</th><th>Điểm /{totalGraded}</th><th>Điểm /10</th><th>Thời gian nộp</th><th>Hạn chót / còn lại</th><th>Chuyển màn hình</th><th>Cảnh báo</th><th>Thầy xử lý</th></tr></thead>
                      <tbody>
                        {sortedRows.map(({ sid, name, order, demo, key, p, done, status }) => {
                          const leaves = countLeaves(p.integrityEvents)
                          const warnings = p.integrityEvents.filter((e) => !['return', 'focus', 'fullscreen-enter', 'acknowledged'].includes(e.type)).length
                          const lastLeave = [...p.integrityEvents].reverse().find((e) => leaveTypes.includes(e.type))
                          const light = p.alertActive ? 'red' : status === 'doing' ? 'green' : status === 'submitted' ? 'done' : 'gray'
                          return (
                            <tr key={key} className={p.alertActive ? 'alert-row' : ''}>
                              <td>{order <= 32 ? order : 'Demo'}</td>
                              <td><span className={`status-light ${light}`}>{status === 'submitted' && !p.alertActive ? '✓' : ''}</span>
                                {p.alertActive ? 'Cảnh báo rời trang' : status === 'submitted' ? 'Đã nộp' : status === 'doing' ? 'Đang làm' : 'Chưa vào'}
                                {p.manualLocked && ' · Thầy đang khóa'}</td>
                              <td><strong>{name}</strong>{demo && <> <span className="muted">(demo, không tính lớp)</span></>}<br /><span className="muted">{sid}</span></td>
                              <td>{done}/{totalGraded} ý có điểm{(p.answers[conclusionItemId] ?? '').trim() ? <><br /><span className="muted">Đã chọn kết luận</span></> : <><br /><span className="muted">Chưa chọn kết luận</span></>}</td>
                              <td>{p.result ? <strong>{p.result.score}/{p.result.total}</strong> : 'Chưa nộp'}</td>
                              <td>{p.result ? <strong>{(p.result.score * 10 / p.result.total).toFixed(1).replace('.', ',')}</strong> : '—'}</td>
                              <td>{p.submittedAt ? fmtTime(p.submittedAt) : '—'}</td>
                              <td>{(() => {
                                const studentDeadline = deadlineFor(exam, p.startedAt)
                                if (p.result) return p.submitReason === 'timeout' ? 'Hết giờ tự nộp' : 'Đã nộp'
                                if (!p.startedAt || !studentDeadline) return 'Chưa tính giờ'
                                const lateSec = exam.sessionStartedAt && p.enteredAt
                                  ? Math.round((new Date(p.enteredAt).getTime() - new Date(exam.sessionStartedAt).getTime()) / 1000) : 0
                                return <><strong>{fmtClock((studentDeadline - nowMs) / 1000)}</strong>
                                  <br /><span className="muted">Hạn chót {fmtHour(studentDeadline)}
                                  {p.enteredAt && <> · Vào lúc {fmtHour(new Date(p.enteredAt).getTime())}</>}
                                  {lateSec > 60 && <> · Vào muộn {Math.floor(lateSec / 60)} phút {lateSec % 60} giây</>}</span></>
                              })()}</td>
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
                                {p.manualLocked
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
            <h3>Thống kê từng câu/ý và đáp án nhiễu bị kéo nhầm</h3>
            <p className="muted">Mặc định chỉ tính bài thật đã nộp, không tính demo. Thầy có thể xem riêng nhóm đang làm; hai nhóm không trộn vào nhau.</p>
            <div className="dialog-actions" role="tablist" aria-label="Phạm vi thống kê">
              <button className={statsScope === 'submitted' ? 'primary' : ''} onClick={() => setStatsScope('submitted')}>Chỉ bài đã nộp</button>
              <button className={statsScope === 'doing' ? 'primary' : ''} onClick={() => setStatsScope('doing')}>Đang làm (chưa nộp)</button>
            </div>
            <div className="sort-row">
              <label>Sắp xếp câu/ý
                <select value={itemSort} onChange={(e) => setItemSort(e.target.value as typeof itemSort)}>
                  <option value="order">Thứ tự câu/ý</option>
                  <option value="correct-desc">Tỉ lệ đúng cao → thấp (thường đúng)</option>
                  <option value="correct-asc">Tỉ lệ đúng thấp → cao (thường sai)</option>
                  <option value="wrong-desc">Số lượt sai nhiều → ít</option>
                  <option value="distractor-desc">Đáp án nhiễu bị kéo nhầm nhiều nhất trước</option>
                </select>
              </label>
            </div>
            {(() => {
              const exam = exams.find((e) => e.code === (boardExamCode || exams[0]?.code)) ?? exams[0]
              if (!exam) return null
              const progresses = Object.entries(progressStore)
                .filter(([key]) => key.endsWith(`::${exam.code}`) && !key.startsWith(`${teacherId}::`)
                  && !demoStudentIds.includes(key.split('::')[0]))
                .map(([, value]) => ({ ...emptyProgress(), ...value }))
                .filter((pr) => statsScope === 'submitted' ? Boolean(pr.result) : !pr.result && (pr.enteredAt || Object.values(pr.answers).some((v) => v.trim())))
              const itemRows = questions.flatMap((q) => q.items.map((item) => {
                const options = item.options ?? []
                const counts = options.map((opt) => progresses.filter((pr) => {
                  const given = pr.answers[item.id] ?? ''
                  return given === opt || Boolean(given && item.kind !== 'text' && isCorrect(given, opt, opt === item.answer ? item.accept : undefined))
                }).length)
                const answeredCount = counts.reduce((sum, count) => sum + count, 0)
                const correctIndex = options.indexOf(item.answer)
                const correctCount = correctIndex >= 0 ? counts[correctIndex] : 0
                const wrongCount = item.kind === 'text' ? 0 : Math.max(0, answeredCount - correctCount)
                const commonDistractor = options
                  .map((opt, index) => ({ opt, index, count: counts[index] }))
                  .filter((row) => row.index !== correctIndex)
                  .sort((a, b) => b.count - a.count || a.index - b.index)[0]
                return {
                  q, item, options, counts, answeredCount, correctIndex, correctCount, wrongCount,
                  commonDistractor: item.kind === 'text' ? undefined : commonDistractor,
                  correctRate: progresses.length && item.kind !== 'text' ? correctCount * 100 / progresses.length : -1,
                  wrongRate: progresses.length && item.kind !== 'text' ? wrongCount * 100 / progresses.length : -1,
                }
              }))
              const sortedItemRows = [...itemRows].sort((a, b) => {
                if (itemSort === 'correct-desc') return b.correctRate - a.correctRate || a.q.id - b.q.id
                if (itemSort === 'correct-asc') return a.correctRate - b.correctRate || a.q.id - b.q.id
                if (itemSort === 'wrong-desc') return b.wrongCount - a.wrongCount || b.wrongRate - a.wrongRate
                if (itemSort === 'distractor-desc') return (b.commonDistractor?.count ?? 0) - (a.commonDistractor?.count ?? 0)
                return a.q.id - b.q.id || a.item.id.localeCompare(b.item.id, 'vi', { numeric: true })
              })
              const gradedRows = itemRows.filter((row) => row.item.kind !== 'text')
              const oftenCorrect = [...gradedRows].sort((a, b) => b.correctRate - a.correctRate)[0]
              const oftenWrong = [...gradedRows].sort((a, b) => b.wrongRate - a.wrongRate || b.wrongCount - a.wrongCount)[0]
              const questionRows = questions.map((q) => {
                const rows = gradedRows.filter((row) => row.q.id === q.id)
                const correct = rows.reduce((sum, row) => sum + row.correctCount, 0)
                const total = progresses.length * rows.length
                const wrong = rows.reduce((sum, row) => sum + row.wrongCount, 0)
                const distractor = rows
                  .map((row) => row.commonDistractor ? { ...row.commonDistractor, itemId: row.item.id } : null)
                  .filter(Boolean)
                  .sort((a, b) => (b?.count ?? 0) - (a?.count ?? 0))[0]
                return { q, correct, total, wrong, rate: total ? correct * 100 / total : 0, distractor }
              }).sort((a, b) => {
                if (itemSort === 'correct-desc') return b.rate - a.rate
                if (itemSort === 'correct-asc') return a.rate - b.rate
                if (itemSort === 'wrong-desc') return b.wrong - a.wrong
                if (itemSort === 'distractor-desc') return (b.distractor?.count ?? 0) - (a.distractor?.count ?? 0)
                return a.q.id - b.q.id
              })
              return (
                <>
                  <div className="analysis-grid">
                    <section className="analysis-card">
                      <h4>Ý thường đúng nhất</h4>
                      {progresses.length && oftenCorrect
                        ? <p><strong>Câu {oftenCorrect.q.id} · {oftenCorrect.item.id}</strong><br />Đúng {oftenCorrect.correctCount}/{progresses.length} bài ({Math.round(oftenCorrect.correctRate)}%)</p>
                        : <p>Chưa có bài thật trong nhóm này.</p>}
                    </section>
                    <section className="analysis-card">
                      <h4>Ý thường sai nhất</h4>
                      {progresses.length && oftenWrong
                        ? <p><strong>Câu {oftenWrong.q.id} · {oftenWrong.item.id}</strong><br />Sai {oftenWrong.wrongCount}/{progresses.length} bài ({Math.round(oftenWrong.wrongRate)}%){oftenWrong.commonDistractor && oftenWrong.commonDistractor.count > 0 && <><br />Nhiễu bị kéo nhầm nhiều nhất: <strong>{oftenWrong.commonDistractor.opt}</strong> ({oftenWrong.commonDistractor.count} lượt)</>}</p>
                        : <p>Chưa có bài thật trong nhóm này.</p>}
                    </section>
                    <section className="analysis-card">
                      <h4>Số bài đang thống kê</h4>
                      <p><strong>{progresses.length}</strong> bài thật {statsScope === 'submitted' ? 'đã nộp' : 'đang làm'}<br />
                      <span className="muted">Demo bị loại khỏi thống kê lớp.</span></p>
                    </section>
                  </div>
                  <h4>Thống kê theo câu</h4>
                  <div className="board-wrap">
                    <table className="board-table">
                      <thead><tr><th>Câu</th><th>Phần</th><th>Đúng</th><th>Tỉ lệ đúng</th><th>Sai</th><th>Nhiễu bị kéo nhầm nhiều nhất</th></tr></thead>
                      <tbody>
                        {questionRows.map(({ q, correct, total, wrong, rate, distractor }) => (
                          <tr key={q.id}>
                            <td><strong>Câu {q.id}</strong><br /><span className="muted">{q.title}</span></td>
                            <td>{q.part}</td>
                            <td>{correct}/{total}</td>
                            <td><strong>{total ? `${Math.round(rate)}%` : '—'}</strong></td>
                            <td>{wrong}</td>
                            <td>{distractor && distractor.count > 0
                              ? <><strong>{distractor.opt}</strong><br /><span className="muted">Ý {distractor.itemId} · {distractor.count} lượt</span></>
                              : 'Chưa có'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <h4>Thống kê từng ý và từng đáp án nhiễu</h4>
                  <div className="board-wrap">
                    <table className="board-table item-stats-table">
                      <thead><tr><th>Câu/ý</th><th>Số lượt kéo từng phương án</th><th>Đúng</th><th>Tỉ lệ đúng</th><th>Sai</th><th>Nhiễu bị kéo nhầm nhiều nhất</th><th>Chưa làm</th></tr></thead>
                      <tbody>
                        {sortedItemRows.map(({ q, item, options, counts, answeredCount, correctIndex, correctCount, wrongCount, commonDistractor, correctRate }) => (
                          <tr key={item.id}>
                            <td><strong>Câu {q.id} · {item.id}</strong><br /><span className="muted">{q.part} · {item.label}</span></td>
                            <td>
                              {options.map((opt, index) => (
                                <div key={opt} className={index === correctIndex ? 'option-count correct-option' : 'option-count'}>
                                  {!/^[a-h]\.\s/.test(opt) && <strong>{String.fromCharCode(65 + index)}.</strong>} {opt}: <strong>{counts[index]}</strong>
                                  {index === correctIndex ? (item.kind === 'text' ? ' · kết luận đúng' : ' · đáp án đúng') : item.kind === 'text' ? ' · kết luận chưa đúng' : ' · đáp án nhiễu'}
                                </div>
                              ))}
                            </td>
                            <td>{item.kind === 'text' ? 'Thầy đọc riêng' : <strong>{correctCount}/{progresses.length}</strong>}</td>
                            <td>{item.kind === 'text' || !progresses.length ? '—' : <strong>{Math.round(correctRate)}%</strong>}</td>
                            <td>{item.kind === 'text' ? '—' : wrongCount}</td>
                            <td>{commonDistractor && commonDistractor.count > 0
                              ? <><strong>{String.fromCharCode(65 + commonDistractor.index)}. {commonDistractor.opt}</strong><br /><span className="muted">{commonDistractor.count} lượt kéo nhầm</span></>
                              : 'Chưa có'}</td>
                            <td>{Math.max(0, progresses.length - answeredCount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )
            })()}
          </section>
          <section className="panel">
            <h3>Cài đặt bài kiểm tra</h3>
            <p className="muted">Mở/tắt phiên, thời gian 45 phút mặc định, sách, đèn đỏ không khóa và khóa đáp án mặc định.</p>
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
                    <input type="number" min={1} max={180} value={durationDrafts[exam.code] ?? String(exam.durationMinutes ?? 45)}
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
                <p className="muted">Chuyển màn hình/tab chỉ cảnh báo học sinh và báo đèn đỏ cho thầy, không khóa bài.</p>
                <p className="muted">Xem đáp án sau khi nộp: <strong>{exam.showAnswers ? 'Đang mở' : 'Đang khóa (mặc định)'}</strong>. Khi khóa, học sinh nộp xong chỉ thấy điểm.</p>
                <button className={exam.showAnswers ? '' : 'primary'} onClick={() => setShowAnswers(exam, !exam.showAnswers)}>
                  {exam.showAnswers ? 'Khóa xem đáp án bài này' : 'Mở xem đáp án bài này'}
                </button>
                <button onClick={() => { setRole('student'); startExam(exam) }}>Xem như học sinh</button>
              </div>
            </article>
          ))}
          </section>
          <section className="panel">
            <h3>Phiên đăng nhập của học sinh</h3>
            <p className="muted">Mỗi học sinh chỉ có một phiên hoạt động. Đăng nhập trùng bị chặn và ghi nhật ký. Thầy ngắt phiên thì học sinh phải đăng nhập lại, tiến độ vẫn còn nguyên. Phiên tự hết hạn sau 3 giờ.</p>
            {Object.values(activeSessions).length === 0
              ? <p>Chưa có học sinh nào đang đăng nhập trên máy/trình duyệt này.</p>
              : (
                <div className="board-wrap">
                  <table className="board-table session-table">
                    <thead><tr><th>Học sinh</th><th>Trạng thái</th><th>Bắt đầu</th><th>Thấy lần cuối</th><th>Hết hạn</th><th>Đang ở</th><th>Thầy xử lý</th></tr></thead>
                    <tbody>
                      {Object.values(activeSessions)
                        .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
                        .map((entry) => {
                          const stale = entry.status === 'active' && nowMs - entry.lastSeenAt > SESSION_STALE_MS
                          const statusText = entry.status === 'revoked' ? 'Thầy đã ngắt'
                            : entry.status === 'expired' || entry.expiresAt <= nowMs ? 'Đã hết hạn'
                              : stale ? 'Mất tín hiệu' : 'Đang hoạt động'
                          return (
                            <tr key={`${entry.accountId}-${entry.sessionId}`} className={statusText === 'Đang hoạt động' ? '' : 'session-inactive'}>
                              <td><strong>{entry.user}</strong><br /><span className="muted">{entry.accountId} · {entry.deviceLabel}</span></td>
                              <td><span className={`status-light ${statusText === 'Đang hoạt động' ? 'green' : 'gray'}`} />{statusText}</td>
                              <td>{fmtTime(new Date(entry.startedAt).toISOString())}</td>
                              <td>{fmtTime(new Date(entry.lastSeenAt).toISOString())}</td>
                              <td>{fmtTime(new Date(entry.expiresAt).toISOString())}</td>
                              <td>{entry.examCode || 'Danh sách bài'}<br /><span className="muted">{entry.screen === 'take' ? 'Đang làm bài' : entry.screen === 'result' ? 'Xem kết quả' : 'Ngoài bài'}</span></td>
                              <td>{entry.status === 'active' && entry.expiresAt > nowMs
                                ? <button onClick={() => terminateStudentSession(entry.accountId)}>Ngắt phiên</button>
                                : <span className="muted">—</span>}</td>
                            </tr>
                          )
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            <h4>Nhật ký đăng nhập trùng</h4>
            {actionLog.filter((e) => e.action.includes('Đăng nhập trùng') || e.action.includes('Phiên trùng')).length === 0
              ? <p>Chưa có lần đăng nhập trùng nào bị chặn.</p>
              : (
                <ul className="action-log">
                  {actionLog
                    .filter((e) => e.action.includes('Đăng nhập trùng') || e.action.includes('Phiên trùng'))
                    .slice(0, 50)
                    .map((e) => (
                      <li key={e.id}>{fmtTime(e.at)} — <strong>{e.action}</strong>
                        {e.studentId && ` · Học sinh ${e.studentId}`}
                        {e.detail && ` · ${e.detail}`}</li>
                    ))}
                </ul>
              )}
            <p className="muted">Bản Vite lưu phiên trên cùng máy/trình duyệt. Muốn chặn đăng nhập trùng giữa các máy khác nhau thật sự cần máy chủ dữ liệu chung.</p>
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
              .filter(([, p]) => (p.integrityEvents?.length ?? 0) > 0 || p.manualLocked)
              .sort((a, b) => (b[1].updatedAt ?? 0) - (a[1].updatedAt ?? 0))
              .map(([key, p]) => {
                const [studentId, examCode] = key.split('::')
                const events = p.integrityEvents ?? []
                return (
                  <article key={key} className="exam-row integrity-log">
                    <div>
                      <strong>{studentId}</strong>
                      <p className="muted">{examCode} · Rời trang {countLeaves(events)} lần
                        {p.manualLocked ? ' · Thầy đang khóa, chờ thầy mở' : ''}</p>
                      <ul>
                        {events.slice().reverse().map((e) => (
                          <li key={e.id}>{fmtTime(e.at)} — {integrityLabels[e.type]}
                            {e.durationSec !== undefined && ` · ${e.durationSec} giây`}
                            {e.detail && ` · ${e.detail}`}</li>
                        ))}
                      </ul>
                    </div>
                    {p.manualLocked && <button className="primary" onClick={() => unlockProgress(key)}>Mở khóa cho học sinh làm tiếp</button>}
                  </article>
                )
              })}
            {Object.values(progressStore).every((p) => !(p.integrityEvents?.length) && !p.manualLocked)
              && <p>Chưa có học sinh nào rời trang trong các lượt làm bài trên máy này.</p>}
          </section>
          <section className="panel">
            <h3>Bảo mật giáo viên</h3>
            <p className="muted">Phần này chỉ dành cho giáo viên. Học sinh không cần mã 6 số, chỉ đăng nhập bằng ID và mật khẩu thầy cấp.
              {authMethod === 'server'
                ? ' Thầy đang đăng nhập bằng mật khẩu máy chủ; đổi mật khẩu máy chủ chưa làm trong web này.'
                : authMethod === 'sample'
                  ? ' Thầy đang đăng nhập bằng tài khoản giáo viên mẫu/demo trên máy này; đổi mật khẩu ở đây chỉ đổi trên máy này.'
                  : ''}</p>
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
            {securityMsg && <p className="sync-note" role="status">{securityMsg}</p>}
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
