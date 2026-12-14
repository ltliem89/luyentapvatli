import { useEffect, useMemo, useRef, useState } from 'react'
import { Exam, SampleStudent, initialExams, questions, sampleStudents, teacherId, totalGraded } from './data'
import QuestionIllustration from './illustrations'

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
  savedAt: '', updatedAt: 0, revision: 0, syncStatus: 'saved', lastSyncedAt: '', teacherReceivedAt: '', serverReceivedAt: '',
  syncDetail: '', flaggedQuestionIds: [], scratchNotes: '', submissionId: '', submittedRevision: 0,
})
interface SyncEntry {
  id: string
  key: string
  revision: number
  type: 'progress' | 'submit'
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
function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) as T : fallback }
  catch { return fallback }
}
const restoredSession = readJson<SessionState | null>('ltvl-session-v1', null)
const validSession = restoredSession?.accountId && restoredSession.user ? restoredSession : null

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

function normalize(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}
const unitFromLabel = (label: string) => {
  const inside = label.match(/\(([^)]*)\)\s*$/)?.[1] ?? ''
  return inside.split(',')[0].trim()
}
function parseNumericCandidates(raw: string): number[] {
  let value = raw.trim().toLowerCase()
    .replace(/[−–—]/g, '-').replace(/²/g, '2').replace(/³/g, '3')
    .replace(/\s+/g, '')
  if (!value) return []
  value = value.replace(/(vềphíađông|phíađông|vềphíatây|phíatây|đông|tây)$/u, '')
  value = value.replace(/(m\/s2|m\/s|km\/h|n|m|s)$/u, '')
  if (!value) return []
  const fraction = value.match(/^([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))\/([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))$/)
  if (fraction) {
    const a = Number(fraction[1].replace(',', '.'))
    const b = Number(fraction[2].replace(',', '.'))
    return b === 0 ? [] : [a / b]
  }
  if (!/^[+-]?[\d.,]+$/.test(value)) return []
  const sign = value.startsWith('-') ? -1 : 1
  const body = value.replace(/^[+-]/, '')
  if (!/\d/.test(body)) return []
  const candidates = new Set<number>()
  const add = (text: string) => {
    const num = Number(text)
    if (Number.isFinite(num)) candidates.add(sign * num)
  }
  const hasDot = body.includes('.')
  const hasComma = body.includes(',')
  if (hasDot && hasComma) {
    const decimalSep = body.lastIndexOf('.') > body.lastIndexOf(',') ? '.' : ','
    const thousandSep = decimalSep === '.' ? ',' : '.'
    const parts = body.split(decimalSep)
    if (parts.length !== 2) return []
    const wholeGroups = parts[0].split(thousandSep)
    if (wholeGroups.some((g, i) => !/^\d+$/.test(g) || (i > 0 && g.length !== 3))) return []
    if (!/^\d*$/.test(parts[1])) return []
    add(`${wholeGroups.join('')}.${parts[1] || '0'}`)
  } else if (hasDot || hasComma) {
    const sep = hasDot ? '.' : ','
    const parts = body.split(sep)
    if (parts.some((g) => g !== '' && !/^\d+$/.test(g))) return []
    if (parts.length === 2) {
      // 2,5 và 2.5 đều là số thập phân; 2.000/2,000 còn có thể là hai nghìn.
      add(`${parts[0] || '0'}.${parts[1] || '0'}`)
      if (parts[1].length === 3 && parts[0] && parts[0] !== '0') add(parts.join(''))
    } else {
      // Dấu ngăn hàng nghìn lặp lại, ví dụ 1.234.567 hoặc 1,234,567.
      if (parts[0] && parts.slice(1).every((g) => g.length === 3)) add(parts.join(''))
      else return []
    }
  } else {
    add(body)
  }
  return [...candidates]
}
function numericAnswerState(raw: string): 'empty' | 'partial' | 'valid' | 'invalid' {
  const value = raw.trim()
  if (!value) return 'empty'
  if (/^[+-]?$/.test(value) || /^[+-]?(?:\d+[.,]?|[.,])$/.test(value)) return 'partial'
  return parseNumericCandidates(value).length ? 'valid' : 'invalid'
}
function formatNumericPreview(raw: string, unit: string) {
  const candidates = parseNumericCandidates(raw)
  if (!candidates.length) return ''
  const value = candidates[0]
  const text = Number.isInteger(value) ? String(value) : String(value).replace('.', ',')
  return unit ? `${text} ${unit}` : text
}
function isCorrect(given: string, answer: string, accept?: string[]) {
  const g = normalize(given)
  if (!g) return false
  const expected = [answer, ...(accept ?? [])]
  if (expected.map(normalize).includes(g)) return true
  const givenNums = parseNumericCandidates(given)
  if (!givenNums.length) return false
  return expected.some((item) => {
    const expectedNums = parseNumericCandidates(item)
    if (!expectedNums.length) return false
    const decimalPlaces = item.match(/[.,](\d+)/)?.[1].length ?? 0
    const tolerance = decimalPlaces
      ? Math.max(0.5 * 10 ** -decimalPlaces, 1e-9)
      : 1e-9
    return givenNums.some((givenNum) => expectedNums.some((expectedNum) =>
      Math.abs(givenNum - expectedNum) <= tolerance + Math.abs(expectedNum) * 1e-9))
  })
}

export default function App() {
  const [role, setRole] = useState<Role>(validSession?.role ?? 'student')
  const [screen, setScreen] = useState<Screen>(validSession?.screen ?? 'home')
  const [user, setUser] = useState(validSession?.user ?? '')
  const [accountId, setAccountId] = useState(validSession?.accountId ?? '')
  const [loginId, setLoginId] = useState(validSession?.loginId ?? '')
  const [sessionId, setSessionId] = useState(() => sessionStorage.getItem(SESSION_TOKEN_KEY) ?? validSession?.sessionId ?? '')
  const [sessionExpiresAt, setSessionExpiresAt] = useState(validSession?.expiresAt ?? 0)
  const [activeSessions, setActiveSessions] = useState<Record<string, ActiveSession>>(() => readActiveSessions())
  const [sessionMsg, setSessionMsg] = useState('')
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
    const entry: SyncEntry = {
      id, key, revision, type,
      payload: { ...nextProgress, alertScreenshot: '', scratchNotes: '' },
      createdAt: Date.now(), attempts: 0, nextRetryAt: 0,
    }
    setSyncOutbox((old) => {
      // Cùng một lần nộp/chỉnh sửa chỉ giữ một mục trong hàng đợi.
      const without = old.filter((item) => item.id !== id && !(item.key === key && item.type === 'progress' && item.revision < revision))
      return [...without, entry].slice(-200)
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
    if (!progressKey) return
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
  }

  const clearLocalSession = (message: string) => {
    localStorage.removeItem('ltvl-session-v1')
    sessionStorage.removeItem(SESSION_TOKEN_KEY)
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
    const timer = window.setTimeout(async () => {
      const now = Date.now()
      const due = syncOutbox.filter((entry) => entry.nextRetryAt <= now)
      if (!due.length) return
      const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
      const done = new Map<string, { entry: SyncEntry; sheetsConnected: boolean }>()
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
          const data = await response.json().catch(() => ({})) as { error?: string; sheetsConnected?: boolean }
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
          done.set(entry.id, { entry, sheetsConnected: data.sheetsConnected === true })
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
        .filter((entry) => !done.has(entry.id))
        .map((entry) => failed.get(entry.id) ?? entry))
      if (done.size) {
        const at = new Date().toISOString()
        setProgressStore((store) => {
          const next = { ...store }
          for (const { entry, sheetsConnected } of done.values()) {
            const currentProgress = next[entry.key]
            if (!currentProgress) continue
            const stillQueued = syncOutbox.some((item) => item.key === entry.key && !done.has(item.id) && item.revision > entry.revision)
            if (entry.type === 'submit' && sheetsConnected) {
              next[entry.key] = { ...currentProgress, syncStatus: 'synced', lastSyncedAt: at, teacherReceivedAt: at, syncDetail: '' }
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
    }, 350)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [syncOutbox, isOnline])
  useEffect(() => { localStorage.setItem('ltvl-action-log-v1', JSON.stringify(actionLog)) }, [actionLog])
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  useEffect(() => {
    if (!accountId || !user) return
    const session: SessionState = { role, accountId, user, loginId, screen, currentCode, sessionId, expiresAt: sessionExpiresAt }
    localStorage.setItem('ltvl-session-v1', JSON.stringify(session))
  }, [role, accountId, user, loginId, screen, currentCode, sessionId, sessionExpiresAt])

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
    const onBlur = () => startAway('blur', 'Cửa sổ làm bài mất tập trung')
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
    if (role === 'teacher' && loginId.trim().toLowerCase() !== teacherId) {
      setLoginError('ID giáo viên chưa đúng. Thầy kiểm tra lại ID đăng nhập nhé.')
      return
    }
    if (role === 'teacher' && teacherSecurity.twoFactor && loginCode.trim() !== teacherSecurity.code) {
      setLoginError('Mã 6 số chưa đúng. Thầy nhập lại mã bảo mật của giáo viên nhé.')
      return
    }
    const nextAccountId = role === 'teacher' ? teacherId : loginId.trim().toLowerCase()
    let studentName = ''
    if (role === 'student') {
      const sample = students.find((st) => st.id.toLowerCase() === nextAccountId)
      const sampleOk = Boolean(sample && sample.password === loginPass)
      let backendOk = false
      let serverProblem = ''
      setLoginBusy(true)
      try {
        if (!navigator.onLine) {
          serverProblem = 'Máy đang mất mạng nên chưa kiểm tra đăng nhập với máy chủ của thầy được. Em kiểm tra mạng rồi thử lại nhé.'
        } else {
          const apiBase = ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api').replace(/\/$/, '')
          const response = await fetchWithTimeout(`${apiBase}/auth`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: loginId.trim(), password: loginPass }) }, 8000)
          const data = await response.json().catch(() => null) as { token?: string; name?: string; error?: string } | null
          if (response.ok && data && (data.token || data.name)) {
            if (data.token) sessionStorage.setItem('ltvl-api-token', data.token)
            studentName = data.name || sample?.name || loginId.trim(); backendOk = true
          } else if (response.status === 401) {
            setLoginError('ID hoặc mật khẩu chưa đúng. Em kiểm tra lại hoặc báo thầy cấp lại nhé.')
            setLoginBusy(false); return
          } else if (response.status === 403) {
            setLoginError('Tài khoản này chưa được phép đăng nhập. Em báo thầy kiểm tra lại nhé.')
            setLoginBusy(false); return
          } else if (response.status === 503 || response.status === 404) {
            serverProblem = 'Máy chủ đăng nhập của thầy chưa sẵn sàng/chưa được nối, đây không phải lỗi sai mật khẩu. Em báo thầy hoặc thử lại sau nhé.'
          } else if (response.ok) {
            serverProblem = 'Máy chủ đăng nhập trả về dữ liệu chưa đúng nên chưa vào được. Em báo thầy kiểm tra máy chủ nhé.'
          } else {
            serverProblem = `Máy chủ đăng nhập của thầy đang lỗi (${response.status}), đây không phải lỗi sai mật khẩu. Em thử lại sau hoặc báo thầy nhé.`
          }
        }
      } catch (error) {
        serverProblem = error instanceof FetchTimeoutError
          ? 'Máy chủ đăng nhập trả lời quá lâu (quá 8 giây) nên chưa kiểm tra được ID/mật khẩu. Em kiểm tra mạng rồi bấm đăng nhập lại nhé.'
          : 'Không nối được mạng tới máy chủ đăng nhập của thầy nên chưa kiểm tra được ID/mật khẩu. Em kiểm tra mạng rồi thử lại nhé.'
      } finally {
        setLoginBusy(false)
      }
      if (!backendOk) {
        if (sampleOk && sample) {
          // Chỉ tài khoản mẫu/demo mới vào được khi máy chủ chưa nối, và phải nói rõ.
          studentName = sample.name
          setLoginNotice(`${serverProblem} Em đang vào bằng tài khoản mẫu/demo trên máy này.`)
        } else {
          setLoginError(serverProblem || 'ID hoặc mật khẩu chưa đúng. Em kiểm tra lại hoặc báo thầy cấp lại nhé.')
          return
        }
      }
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
        user: studentName,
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
    setUser(role === 'teacher'
      ? teacherId
      : studentName)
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
    ? `Thầy đã nhận bài lúc ${fmtTime(progress.teacherReceivedAt)}.`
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
  const refreshTeacherBoard = () => {
    const incomingProgress = loadProgressStore()
    setProgressStore((old) => mergeProgressStores(old, incomingProgress))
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
          {loginBusy && <p className="login-busy" role="status" aria-live="polite">Đang kiểm tra đăng nhập với máy chủ của thầy, em chờ ít giây nhé…</p>}
          <button type="submit" className="primary big" disabled={loginBusy}>
            {loginBusy ? 'Đang kiểm tra đăng nhập…' : 'Đăng nhập'}</button>
          </form>
          {role === 'teacher'
            ? <p className="muted">Khu vực này chỉ dành cho giáo viên. Thầy đăng nhập để mở bài, xem điểm và cấp lại mật khẩu cho học sinh.</p>
            : <>
                <ol className="three-rules">
                  <li>Bấm chọn một đáp án cho mỗi ý.</li>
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
          <button onClick={logout}>Đăng xuất</button>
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
            <div className="progress-wrap">
              <div className="sticky-bar">
                <div className={`timer-chip ${remainingSec <= 60 ? 'danger' : remainingSec <= 300 ? 'warning' : ''}`}
                  role="timer" aria-label={`Thời gian còn lại ${fmtClock(remainingSec)}`}>
                  <span aria-hidden="true">⏱</span><strong>{fmtClock(remainingSec)}</strong>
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
                        try { setCalcResult(`= ${String(evaluateExpression(calcExpr)).replace('.', ',')}`) }
                        catch { setCalcResult('Biểu thức chưa đúng, em kiểm tra lại nhé.') }
                      }} />
                    <button type="button" className="primary" onClick={() => {
                      try { setCalcResult(`= ${String(evaluateExpression(calcExpr)).replace('.', ',')}`) }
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
                <label>Ô nháp (chỉ lưu trên máy này, không nộp, không gửi cho thầy)
                  <textarea rows={4} value={progress.scratchNotes ?? ''}
                    placeholder="Em nháp tóm tắt, công thức, thay số ở đây…"
                    onChange={(e) => patchProgress({ scratchNotes: e.target.value })} />
                </label>
              </section>
            )}
            {questions.map((q) => (
              <article key={q.id} id={`cau-${q.id}`} className={`question${flaggedQuestionIds.includes(q.id) ? ' question-flagged' : ''}`}>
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
                    {(item.kind === 'choice' || item.kind === 'truefalse') && item.display === 'select' && (
                      <span className="select-row">
                        <select aria-label={item.label} value={item.options?.find((opt) => answers[item.id] === opt || Boolean(answers[item.id] && isCorrect(answers[item.id], opt))) ?? ''}
                          onChange={(e) => setAnswers({ ...answers, [item.id]: e.target.value })}>
                          <option value="">— Chọn đáp án —</option>
                          {item.options?.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                        {(answers[item.id] ?? '') && <button type="button" onClick={() => setAnswers({ ...answers, [item.id]: '' })}>Bỏ chọn</button>}
                      </span>
                    )}
                    {(item.kind === 'choice' || item.kind === 'truefalse') && item.display !== 'select' && (
                      <span className={item.kind === 'truefalse' ? 'options tf-options' : 'options'}>
                        {item.options?.map((opt, optionIndex) => (
                          <label key={opt} className="option">
                            <input type="radio" name={item.id}
                              checked={answers[item.id] === opt || Boolean(answers[item.id] && isCorrect(answers[item.id], opt))}
                              onChange={() => setAnswers({ ...answers, [item.id]: opt })} />
                            {item.kind !== 'truefalse' && <strong>{String.fromCharCode(65 + optionIndex)}.</strong>} {opt}
                          </label>
                        ))}
                        {(answers[item.id] ?? '') && <button type="button" className="clear-choice" onClick={() => setAnswers({ ...answers, [item.id]: '' })}>Bỏ chọn</button>}
                      </span>
                    )}
                    {item.kind === 'text' && (
                      <textarea rows={2} placeholder="Viết câu kết luận của em: nêu lực căng hai dây OA, OB kèm đơn vị N." value={answers[item.id] ?? ''}
                        onChange={(e) => setAnswers({ ...answers, [item.id]: e.target.value })} />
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
          <section className="panel">
            <h3>Bảng quản lý trực tiếp</h3>
            <div className="board-refresh-row">
              <button className="primary" onClick={refreshTeacherBoard}>Cập nhật tiến độ</button>
              <span className="muted">Cập nhật lần cuối: {fmtTime(lastBoardUpdatedAt)} · Tự cập nhật mỗi 3 phút</span>
            </div>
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
                  <div className="board-wrap">
                    <table className="board-table">
                      <thead><tr><th>Trạng thái</th><th>Học sinh</th><th>Tiến độ</th><th>Hạn chót / còn lại</th><th>Điểm</th><th>Rời trang</th><th>Cảnh báo</th><th>Thầy xử lý</th></tr></thead>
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
                                {p.manualLocked && ' · Thầy đang khóa'}</td>
                              <td><strong>{name}</strong><br /><span className="muted">{sid}</span></td>
                              <td>{done}/{totalItems} ý</td>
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
                              <td>{p.result ? <>{p.result.score}/{p.result.total} · {(p.result.score * 10 / p.result.total).toFixed(1).replace('.', ',')} điểm{p.submittedAt && <><br /><span className="muted">Nộp lúc {fmtTime(p.submittedAt)}</span></>}</> : '—'}</td>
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
            <h3>Thống kê từng ý theo lựa chọn</h3>
            <p className="muted">Mặc định chỉ tính bài đã nộp. Thầy có thể xem riêng tiến độ đang làm; hai nhóm không trộn vào nhau.</p>
            <div className="dialog-actions" role="tablist" aria-label="Phạm vi thống kê">
              <button className={statsScope === 'submitted' ? 'primary' : ''} onClick={() => setStatsScope('submitted')}>Chỉ bài đã nộp</button>
              <button className={statsScope === 'doing' ? 'primary' : ''} onClick={() => setStatsScope('doing')}>Đang làm (chưa nộp)</button>
            </div>
            {(() => {
              const exam = exams.find((e) => e.code === (boardExamCode || exams[0]?.code)) ?? exams[0]
              if (!exam) return null
              const progresses = Object.entries(progressStore)
                .filter(([key]) => key.endsWith(`::${exam.code}`) && !key.startsWith(`${teacherId}::`))
                .map(([, value]) => ({ ...emptyProgress(), ...value }))
                .filter((pr) => statsScope === 'submitted' ? Boolean(pr.result) : !pr.result && (pr.enteredAt || Object.values(pr.answers).some((v) => v.trim())))
              return (
                <div className="board-wrap">
                  <table className="board-table item-stats-table">
                    <thead><tr><th>Ý</th><th>Số chọn từng phương án</th><th>Đúng</th><th>Sai phổ biến nhất</th><th>Chưa làm</th></tr></thead>
                    <tbody>
                      {questions.flatMap((q) => q.items.map((item) => {
                        if (item.kind === 'text' || !item.options) {
                          const done = progresses.filter((pr) => (pr.answers[item.id] ?? '').trim()).length
                          return (
                            <tr key={item.id}>
                              <td><strong>Câu {q.id} · {item.id}</strong><br /><span className="muted">{item.label}</span></td>
                              <td>Câu kết luận thầy đọc riêng</td>
                              <td>—</td><td>—</td><td>{Math.max(0, progresses.length - done)}</td>
                            </tr>
                          )
                        }
                        const counts = item.options.map((opt) => progresses.filter((pr) => {
                          const given = pr.answers[item.id] ?? ''
                          return given === opt || Boolean(given && isCorrect(given, opt))
                        }).length)
                        const answeredCount = counts.reduce((sum, count) => sum + count, 0)
                        const correctIndex = item.options.indexOf(item.answer)
                        const correctCount = correctIndex >= 0 ? counts[correctIndex] : 0
                        const wrong = item.options
                          .map((opt, index) => ({ opt, index, count: counts[index] }))
                          .filter((row) => row.index !== correctIndex)
                          .sort((a, b) => b.count - a.count)[0]
                        return (
                          <tr key={item.id}>
                            <td><strong>Câu {q.id} · {item.id}</strong><br /><span className="muted">{item.label}</span></td>
                            <td>
                              {item.options.map((opt, index) => (
                                <div key={opt} className={index === correctIndex ? 'option-count correct-option' : 'option-count'}>
                                  <strong>{String.fromCharCode(65 + index)}.</strong> {opt}: <strong>{counts[index]}</strong>
                                  {index === correctIndex ? ' · đáp án đúng' : ''}
                                </div>
                              ))}
                            </td>
                            <td><strong>{correctCount}/{answeredCount}</strong><br />
                              <span className="muted">{answeredCount ? `${Math.round(correctCount * 100 / answeredCount)}%` : 'chưa có bài'}</span></td>
                            <td>{wrong && wrong.count > 0
                              ? <><strong>{String.fromCharCode(65 + wrong.index)}. {wrong.opt}</strong><br /><span className="muted">{wrong.count} học sinh chọn</span></>
                              : 'Chưa có lỗi sai'}</td>
                            <td>{Math.max(0, progresses.length - answeredCount)}</td>
                          </tr>
                        )
                      }))}
                    </tbody>
                  </table>
                </div>
              )
            })()}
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
