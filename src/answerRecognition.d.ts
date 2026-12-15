export function parseNumericCandidates(raw: string): number[]
export function numericAnswerState(raw: string): 'empty' | 'partial' | 'valid' | 'invalid'
export function formatNumericPreview(raw: string, unit?: string): string
export function normalizeAnswerText(s: string): string
export function isCorrectAnswer(given: string, answer: string, accept?: string[]): boolean
export function matchChoiceOption(raw: string, options?: string[], answer?: string, accept?: string[]): string
