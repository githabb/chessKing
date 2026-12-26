// Чистые функции для импорта базы Lichess (без файлового ввода-вывода — их легко тестировать).
// Колонки CSV: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags

export const LEVELS = [
  { id: 'beginner', label: 'Новачок', min: 0, max: 800 },
  { id: 'intermediate', label: 'Аматор', min: 800, max: 1400 },
  { id: 'advanced', label: 'Просунутий', min: 1400, max: 1900 },
  { id: 'expert', label: 'Експерт', min: 1900, max: Infinity },
]

export const DEFAULT_FILTER = {
  minPopularity: 80, // из диапазона -100..100: отсеиваем нелюбимые задачи
  minPlays: 500, // задачу решали достаточно раз, рейтинг надёжен
  maxDeviation: 100, // небольшая погрешность рейтинга
}

export function levelFor(rating) {
  return LEVELS.find((level) => rating >= level.min && rating < level.max)
}

/** Разбирает строку CSV. Возвращает null для заголовка и битых строк. */
export function parseLine(line) {
  const cols = line.trim().split(',')
  if (cols.length < 8 || cols[0] === 'PuzzleId') return null

  const [id, fen, moves, rating, deviation, popularity, plays, themes] = cols
  const parsed = {
    id,
    fen,
    moves: moves.split(' ').filter(Boolean),
    rating: Number(rating),
    deviation: Number(deviation),
    popularity: Number(popularity),
    plays: Number(plays),
    themes: themes.split(' ').filter(Boolean),
  }

  const numbers = [parsed.rating, parsed.deviation, parsed.popularity, parsed.plays]
  if (!id || !fen || numbers.some(Number.isNaN)) return null
  // минимум: ход соперника + ответ игрока
  if (parsed.moves.length < 2) return null
  return parsed
}

export function passesFilter(p, filter = DEFAULT_FILTER) {
  return (
    p.popularity >= filter.minPopularity &&
    p.plays >= filter.minPlays &&
    p.deviation <= filter.maxDeviation
  )
}

/** Формат, который читает приложение (см. src/types.ts). */
export function toPuzzle(p) {
  return { id: p.id, fen: p.fen, moves: p.moves, rating: p.rating, themes: p.themes }
}

/** Детерминированный генератор случайных чисел — импорт воспроизводим. */
export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Резервуарная выборка: равномерно выбирает `size` элементов из потока
 * неизвестной длины. Нужна, потому что в базе миллионы строк.
 */
export function createReservoir(size, random) {
  const items = []
  let seen = 0
  return {
    add(item) {
      seen++
      if (items.length < size) {
        items.push(item)
        return
      }
      const j = Math.floor(random() * seen)
      if (j < size) items[j] = item
    },
    get items() {
      return items
    },
    get seen() {
      return seen
    },
  }
}
