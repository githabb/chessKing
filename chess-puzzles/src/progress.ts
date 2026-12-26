/**
 * Прогрес гравця. Зберігається лише в браузері (localStorage): без сервера й реєстрації.
 * Уся логіка — чисті функції, щоб її легко тестувати.
 */

export interface Progress {
  /** Чи пройдено вітальні екрани. */
  onboarded: boolean
  /** Останній рівень, з яким грали; з нього починається «Продовжити». */
  lastLevel: string | null
  /** рівень → id задачі → кількість помилок до розв’язання. */
  solved: Record<string, Record<string, number>>
  /** Нік профілю; профіль живе лише на цьому пристрої (без пароля й сервера). */
  nickname: string | null
}

export const EMPTY_PROGRESS: Progress = { onboarded: false, lastLevel: null, solved: {}, nickname: null }

const KEY = 'chess-puzzles:progress:v1'

export const NICKNAME_MIN = 2
export const NICKNAME_MAX = 16

export type NicknameError = 'short' | 'long' | 'chars'

/** Нік: 2–16 символів, літери будь-якої мови, цифри, «_» і «-». Повертає причину відмови або null. */
export function validateNickname(raw: string): NicknameError | null {
  const nick = raw.trim()
  if (nick.length < NICKNAME_MIN) return 'short'
  if (nick.length > NICKNAME_MAX) return 'long'
  return /^[\p{L}\p{N}_-]+$/u.test(nick) ? null : 'chars'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Приймає лише коректні дані: пошкоджений запис у сховищі не повинен ламати застосунок. */
export function parseProgress(data: unknown): Progress {
  if (!isRecord(data)) return EMPTY_PROGRESS
  const solved: Progress['solved'] = {}
  if (isRecord(data.solved)) {
    for (const [levelId, entries] of Object.entries(data.solved)) {
      if (!isRecord(entries)) continue
      const clean: Record<string, number> = {}
      for (const [puzzleId, mistakes] of Object.entries(entries)) {
        if (typeof mistakes === 'number' && Number.isFinite(mistakes) && mistakes >= 0) {
          clean[puzzleId] = Math.floor(mistakes)
        }
      }
      solved[levelId] = clean
    }
  }
  return {
    onboarded: data.onboarded === true,
    lastLevel: typeof data.lastLevel === 'string' ? data.lastLevel : null,
    solved,
    nickname:
      typeof data.nickname === 'string' && validateNickname(data.nickname) === null
        ? data.nickname.trim()
        : null,
  }
}

export function loadProgress(storage: Pick<Storage, 'getItem'> = window.localStorage): Progress {
  try {
    const raw = storage.getItem(KEY)
    return raw ? parseProgress(JSON.parse(raw)) : EMPTY_PROGRESS
  } catch {
    return EMPTY_PROGRESS
  }
}

export function saveProgress(
  progress: Progress,
  storage: Pick<Storage, 'setItem'> = window.localStorage,
): void {
  try {
    storage.setItem(KEY, JSON.stringify(progress))
  } catch {
    // Сховище недоступне (приватний режим тощо): грати можна, прогрес просто не збережеться.
  }
}

/** Записує розв’язану задачу. Перший результат не перезаписується. */
export function markSolved(
  progress: Progress,
  levelId: string,
  puzzleId: string,
  mistakes: number,
): Progress {
  if (puzzleId in (progress.solved[levelId] ?? {})) return progress
  return {
    ...progress,
    solved: {
      ...progress.solved,
      [levelId]: { ...progress.solved[levelId], [puzzleId]: mistakes },
    },
  }
}

export function solvedCount(progress: Progress, levelId: string): number {
  return Object.keys(progress.solved[levelId] ?? {}).length
}

export function totalSolved(progress: Progress): number {
  return Object.keys(progress.solved).reduce((sum, id) => sum + solvedCount(progress, id), 0)
}

/** Частка задач, розв’язаних без помилок, у відсотках; null, якщо ще нічого не розв’язано. */
export function firstTryPercent(progress: Progress): number | null {
  let total = 0
  let clean = 0
  for (const entries of Object.values(progress.solved)) {
    for (const mistakes of Object.values(entries)) {
      total += 1
      if (mistakes === 0) clean += 1
    }
  }
  return total === 0 ? null : Math.round((clean / total) * 100)
}

/** Індекс першої нерозв’язаної задачі; якщо розв’язано всі — 0. */
export function firstUnsolvedIndex(ids: readonly string[], solved: Record<string, number>): number {
  const index = ids.findIndex((id) => !(id in solved))
  return index === -1 ? 0 : index
}

/** Наступна нерозв’язана задача після поточної (по колу); якщо таких немає — просто наступна. */
export function nextIndex(
  ids: readonly string[],
  solved: Record<string, number>,
  current: number,
): number {
  for (let step = 1; step <= ids.length; step++) {
    const candidate = (current + step) % ids.length
    if (!(ids[candidate] in solved)) return candidate
  }
  return (current + 1) % ids.length
}
