import { validateFen } from 'chess.js'
import { PUZZLES as DEMO_PUZZLES } from './puzzles'
import type { Puzzle } from './types'

export interface Level {
  id: string
  label: string
  min: number
  max: number | null
  count: number
}

export const DEMO_LEVEL: Level = {
  id: 'demo',
  label: 'Демо',
  min: 0,
  max: null,
  count: DEMO_PUZZLES.length,
}

const UCI_MOVE = /^[a-h][1-8][a-h][1-8][qrbn]?$/
const LEVEL_ID = /^[a-z0-9-]+$/

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function isPuzzle(value: unknown): value is Puzzle {
  if (!isRecord(value)) return false
  const { id, fen, moves, rating, themes } = value
  return (
    typeof id === 'string' &&
    id !== '' &&
    typeof fen === 'string' &&
    validateFen(fen).ok &&
    Array.isArray(moves) &&
    moves.length >= 2 &&
    moves.every((m) => typeof m === 'string' && UCI_MOVE.test(m)) &&
    typeof rating === 'number' &&
    Array.isArray(themes) &&
    themes.every((t) => typeof t === 'string')
  )
}

/** Оставляет только корректные задачи: одна битая запись не должна ронять приложение. */
export function parsePuzzles(data: unknown): Puzzle[] {
  return Array.isArray(data) ? data.filter(isPuzzle) : []
}

export function parseLevels(data: unknown): Level[] {
  if (!Array.isArray(data)) return []
  return data.flatMap((item): Level[] => {
    if (!isRecord(item)) return []
    const { id, label, min, max, count } = item
    if (
      typeof id !== 'string' ||
      !LEVEL_ID.test(id) ||
      typeof label !== 'string' ||
      typeof min !== 'number' ||
      !(max === null || typeof max === 'number') ||
      typeof count !== 'number' ||
      count < 1
    ) {
      return []
    }
    return [{ id, label, min, max, count }]
  })
}

/** Для збірки в один HTML-файл (scripts/build-single.mjs): задачі вбудовані в сторінку. */
declare global {
  interface Window {
    __PUZZLE_DATA__?: Record<string, unknown>
  }
}

async function fetchJson(path: string): Promise<unknown> {
  const embedded = window.__PUZZLE_DATA__?.[path]
  if (embedded !== undefined) return embedded
  const response = await fetch(`${import.meta.env.BASE_URL}puzzles/${path}`)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

/**
 * Список уровней из public/puzzles/index.json (создаётся скриптом импорта).
 * Если импорт ещё не делали — возвращает пустой список.
 */
export async function fetchLevels(): Promise<Level[]> {
  try {
    return parseLevels(await fetchJson('index.json'))
  } catch {
    return []
  }
}

export async function fetchPuzzles(levelId: string): Promise<Puzzle[]> {
  if (levelId === DEMO_LEVEL.id) return DEMO_PUZZLES
  if (!LEVEL_ID.test(levelId)) throw new Error(`Некорректный уровень: ${levelId}`)
  return parsePuzzles(await fetchJson(`${levelId}.json`))
}
