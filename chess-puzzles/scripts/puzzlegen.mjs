// Ядро генератора задач: правила отбора, проверка решения, темы, оценка рейтинга.
// Всё, что можно, — чистые функции; движок передаётся параметром.
//
// Терминология:
//   P0 — позиция до «зевка» (ходит будущий проигравший);
//   m0 — сам зевок (его сыграл слабый движок);
//   P1 — позиция после зевка: здесь ходит решающий задачу (solver).

import { Chess } from 'chess.js'

export const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const MAX_MATE = 4

/**
 * Уровни для сгенерированных задач. Границы отличаются от шкалы Lichess (800/1400/1900),
 * потому что наш рейтинг — эвристика, а не измеренный рейтинг игроков.
 */
export const GENERATED_LEVELS = [
  { id: 'beginner', label: 'Новачок', min: 0, max: 800 },
  { id: 'intermediate', label: 'Аматор', min: 800, max: 1300 },
  { id: 'advanced', label: 'Просунутий', min: 1300, max: 1700 },
  { id: 'expert', label: 'Експерт', min: 1700, max: Infinity },
]

export function generatedLevelFor(rating) {
  return GENERATED_LEVELS.find((level) => rating >= level.min && rating < level.max)
}
export const MIN_MATERIAL_GAIN = 3

export function applyUci(chess, uci) {
  return chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
}

export function material(chess, color) {
  let sum = 0
  for (const row of chess.board()) {
    for (const piece of row) if (piece && piece.color === color) sum += VALUES[piece.type]
  }
  return sum
}

/** Материальный баланс с точки зрения `color` (в пешках). */
export function balance(chess, color) {
  return material(chess, color) - material(chess, color === 'w' ? 'b' : 'w')
}

export function countPieces(chess) {
  return chess.board().flat().filter(Boolean).length
}

/**
 * Годится ли позиция как шаг задачи. `lines` — результат анализа с multipv=2.
 * Возвращает { kind: 'mate' | 'material', n? } или null.
 *
 * Правила «единственного хода»: для выигрыша материала любая альтернатива должна заметно
 * проигрывать лучшему ходу, иначе решающий справедливо сыграет другой ход и получит «неверно».
 * Для матов достаточно, чтобы другого мата не было (цель названа в интерфейсе);
 * мат в 1 засчитывается любой, поэтому там уникальность не нужна.
 */
export function checkNode(lines, { first = false } = {}) {
  if (lines.length < 2) return null // единственный легальный ход — не задача
  const [best, second] = lines

  if (best.score.mate > 0) {
    if (first && best.score.mate > MAX_MATE) return null
    if (best.score.mate === 1) return { kind: 'mate', n: 1 }
    // Цель задачи названа в интерфейсе («Мат у N ходи»), поэтому побочные выигрыши материала
    // не мешают: важно лишь, чтобы другого мата не было.
    if (second.score.mate > 0) return null
    return { kind: 'mate', n: best.score.mate }
  }

  if (best.score.cp === undefined) return null // нас самих матуют
  if (best.score.cp < (first ? 300 : 250)) return null
  if (second.score.mate > 0) return null
  const alt = second.score.cp ?? -Infinity
  if (alt > Math.min(best.score.cp - 200, 100)) return null
  return { kind: 'material' }
}

/**
 * Строит решение из позиции P1, шаг за шагом проверяя «единственность» каждого хода.
 * Возвращает null, если позиция не годится.
 * `moves` в результате — ходы по очереди: решающий, соперник, решающий, ...
 * (всегда заканчивается ходом решающего).
 */
export async function solve(engine, fen, { depth = 12, maxSolverMoves = 4, maxLead = 3 } = {}) {
  const game = new Chess(fen)
  const solver = game.turn()
  const baseline = balance(game, solver)
  const moves = []
  let kind = null
  let minBalance = baseline
  let firstMove = null

  for (let k = 0; k < maxSolverMoves; k++) {
    const lines = await engine.analyse(game.fen(), { depth, multipv: 2 })
    const node = checkNode(lines, { first: k === 0 })
    if (!node) return null
    if (k === 0) {
      kind = node.kind
      // выигрыш материала «с большого перевеса» — не задача: решающий и так выигрывает
      if (kind === 'material' && baseline > maxLead) return null
    }

    const pv = lines[0].pv
    let played
    try {
      played = applyUci(game, pv[0])
    } catch {
      return null
    }
    if (k === 0) firstMove = played
    moves.push(pv[0])

    const solverMoves = k + 1
    if (game.isCheckmate()) {
      return { kind: 'mate', solverMoves, moves, sacrifice: minBalance <= baseline - 2, firstMove }
    }
    if (game.isGameOver()) return null

    const reply = pv[1]
    if (!reply) return null

    if (kind === 'material' && balance(game, solver) - baseline >= MIN_MATERIAL_GAIN) {
      // выигрыш «осел» только если соперник не отбивает материал взятием
      const probe = new Chess(game.fen())
      let r
      try {
        r = applyUci(probe, reply)
      } catch {
        return null
      }
      if (!r.captured) {
        return { kind, solverMoves, moves, sacrifice: minBalance <= baseline - 2, firstMove }
      }
    }

    try {
      applyUci(game, reply)
    } catch {
      return null
    }
    if (game.isGameOver()) return null
    moves.push(reply)
    minBalance = Math.min(minBalance, balance(game, solver))
  }
  return null // за допустимое число ходов цель не достигнута
}

/**
 * Повторная проверка решения на большей глубине. Защита от ошибок мелкого поиска:
 * ход решающего должен остаться лучшим и единственным.
 */
export async function verify(engine, fen, moves, { depth = 16 } = {}) {
  const game = new Chess(fen)
  for (let i = 0; i < moves.length; i += 2) {
    const lines = await engine.analyse(game.fen(), { depth, multipv: 2 })
    const node = checkNode(lines, { first: i === 0 })
    if (!node) return false

    if (lines[0].pv[0] !== moves[i]) {
      // единственное допустимое расхождение: наш ход тоже ставит мат в 1
      if (!(node.kind === 'mate' && node.n === 1)) return false
      const probe = new Chess(game.fen())
      try {
        applyUci(probe, moves[i])
      } catch {
        return false
      }
      if (!probe.isCheckmate()) return false
    }
    try {
      applyUci(game, moves[i])
      if (moves[i + 1]) applyUci(game, moves[i + 1])
    } catch {
      return false
    }
  }
  return true
}

const DEPTH_STEPS = [1, 2, 3, 4, 5, 6, 8, 10]

/**
 * «Глубина обнаружения»: с какой глубины поиска движок начинает стабильно выбирать лучший ход.
 * Чем больше, тем труднее ход заметить (аналог «сложности» для человека).
 */
export async function findDepth(engine, fen, bestMove) {
  const tops = []
  for (const depth of DEPTH_STEPS) {
    const lines = await engine.analyse(fen, { depth, multipv: 1 })
    tops.push(lines[0]?.pv[0])
  }
  let i = tops.length
  while (i > 0 && tops[i - 1] === bestMove) i--
  return i === tops.length ? 12 : DEPTH_STEPS[i]
}

/**
 * Оценка рейтинга. Это ЭВРИСТИКА, а не измеренный рейтинг игроков:
 * база зависит от типа и длины задачи, плюс надбавки за то, что трудно заметить.
 */
export function estimateRating({ kind, solverMoves, foundDepth, quietFirst, sacrifice, pieces }) {
  const base = kind === 'mate' ? [0, 450, 900, 1350, 1750] : [0, 600, 1050, 1450, 1800]
  let rating = base[Math.min(solverMoves, 4)]
  rating += 35 * Math.min(Math.max(foundDepth - 2, 0), 8) // до +280
  if (quietFirst) rating += 100 // тихий ход (не шах и не взятие) заметить труднее
  if (sacrifice) rating += 150
  rating += Math.max(-30, Math.min(60, (pieces - 12) * 5)) // больше фигур — больше вариантов
  return Math.round(Math.min(2600, Math.max(400, rating)) / 10) * 10
}

/** Вилка: сходивший фигурой атакует две и более «стоящих» цели (король, более ценная или незащищённая фигура). */
export function isFork(fenBefore, uci) {
  const game = new Chess(fenBefore)
  const mover = game.turn()
  const enemy = mover === 'w' ? 'b' : 'w'
  let move
  try {
    move = applyUci(game, uci)
  } catch {
    return false
  }
  let targets = 0
  for (const row of game.board()) {
    for (const piece of row) {
      if (!piece || piece.color !== enemy) continue
      if (!game.attackers(piece.square, mover).includes(move.to)) continue
      const value = VALUES[piece.type]
      const defended = game.attackers(piece.square, enemy).length > 0
      if (piece.type === 'k' || value > VALUES[move.piece] || (value >= 3 && !defended)) targets++
    }
  }
  return targets >= 2
}

/** Мат на последней горизонтали ладьёй или ферзём. */
export function isBackRankMate(fenBefore, uci) {
  const game = new Chess(fenBefore)
  let move
  try {
    move = applyUci(game, uci)
  } catch {
    return false
  }
  if (!game.isCheckmate() || !['r', 'q'].includes(move.piece)) return false
  const loser = game.turn()
  let kingSquare = null
  for (const row of game.board()) {
    for (const piece of row) if (piece && piece.type === 'k' && piece.color === loser) kingSquare = piece.square
  }
  const backRank = loser === 'w' ? '1' : '8'
  return kingSquare[1] === backRank && move.to[1] === backRank
}

/**
 * Темы задачи (идентификаторы как в Lichess; подписи — в интерфейсе).
 * `moves` — решение: решающий, соперник, решающий, ... от позиции `p1Fen`.
 */
export function detectThemes({ p1Fen, moves, kind, solverMoves, sacrifice }) {
  const themes = new Set()
  const start = new Chess(p1Fen)

  if (kind === 'mate') {
    themes.add('mate')
    themes.add(`mateIn${solverMoves}`)
    if (isBackRankMate(replayTo(p1Fen, moves, moves.length - 1), moves.at(-1))) themes.add('backRankMate')
  } else {
    themes.add('winMaterial')
    if (isCleanCapture(p1Fen, moves[0])) themes.add('hangingPiece')
  }

  if (solverMoves >= 2 && isFork(p1Fen, moves[0])) themes.add('fork')
  if (sacrifice) themes.add('sacrifice')

  for (let i = 0; i < moves.length; i += 2) if (moves[i].length === 5) themes.add('promotion')

  themes.add(solverMoves <= 2 ? 'short' : 'long')

  const heavy = start
    .board()
    .flat()
    .filter((p) => p && p.type !== 'p' && p.type !== 'k').length
  themes.add(heavy <= 4 ? 'endgame' : 'middlegame')

  return [...themes]
}

function replayTo(fen, moves, count) {
  const game = new Chess(fen)
  for (let i = 0; i < count; i++) applyUci(game, moves[i])
  return game.fen()
}

/** Взятие ценной фигуры (≥ коня), после которого фигуру нельзя отбить. */
function isCleanCapture(fen, uci) {
  const game = new Chess(fen)
  let move
  try {
    move = applyUci(game, uci)
  } catch {
    return false
  }
  if (!move.captured || VALUES[move.captured] < 3) return false
  return !game.moves({ verbose: true }).some((m) => m.to === move.to && m.captured)
}

export function isQuietMove(fen, uci) {
  const game = new Chess(fen)
  const move = applyUci(game, uci)
  return !move.captured && !move.san.includes('+') && !move.san.includes('#')
}

/** Детерминированный короткий идентификатор (FNV-1a). */
export function puzzleId(fen, moves) {
  let hash = 0x811c9dc5
  for (const ch of `${fen}|${moves.join(' ')}`) {
    hash ^= ch.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return `g${hash.toString(36).padStart(7, '0')}`
}

/** Ключ дедупликации: расстановка и очередь хода (счётчики ходов не важны). */
export function positionKey(fen) {
  return fen.split(' ').slice(0, 2).join(' ')
}
