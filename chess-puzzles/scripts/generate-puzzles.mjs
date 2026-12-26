#!/usr/bin/env node
// Генератор шахматных задач на Stockfish — скачивать ничего не нужно.
//
// Как это работает:
//   1. Слабый движок (случайный дебют, низкий Skill Level, редкие случайные ходы) играет партии.
//   2. После каждого хода проверяем: есть ли у стороны, которой теперь ходить, единственный
//      выигрывающий ход (мат в 1–4 или выигрыш материала)? Последний ход партии становится
//      «ходом соперника», с которого начинается задача.
//   3. Решение строится по линии движка, каждый ход проверяется на «единственность»,
//      затем всё перепроверяется на большей глубине.
//   4. Задачи делятся на уровни по эвристической оценке рейтинга.
//
// Использование:
//   node scripts/generate-puzzles.mjs [--per-level 150] [--minutes 10] [--workers 2]
//                                     [--seed 1] [--out public/puzzles] [--append]
//
// С --append к уже существующему набору добавляются новые задачи (повторы отбрасываются).
// Для нового запуска используйте другой --seed, иначе партии повторятся.

import { Chess } from 'chess.js'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { mulberry32 } from './lichess.mjs'
import {
  applyUci,
  countPieces,
  GENERATED_LEVELS as LEVELS,
  detectThemes,
  estimateRating,
  findDepth,
  generatedLevelFor as levelFor,
  isQuietMove,
  positionKey,
  puzzleId,
  solve,
  verify,
} from './puzzlegen.mjs'
import { UciEngine } from './uci.mjs'

const MAX_PLIES = 90
const MAX_PER_GAME = 3
const MIN_GAP_PLIES = 8

function parseArgs(argv) {
  const args = { perLevel: 150, minutes: 10, workers: 2, seed: 1, out: 'public/puzzles', append: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--per-level') args.perLevel = Number(argv[++i])
    else if (arg === '--minutes') args.minutes = Number(argv[++i])
    else if (arg === '--workers') args.workers = Number(argv[++i])
    else if (arg === '--seed') args.seed = Number(argv[++i])
    else if (arg === '--out') args.out = argv[++i]
    else if (arg === '--append') args.append = true
    else throw new Error(`Неизвестный параметр: ${arg}`)
  }
  for (const key of ['perLevel', 'workers']) {
    if (!Number.isInteger(args[key]) || args[key] < 1) {
      throw new Error(`Параметр ${key} должен быть целым числом больше нуля`)
    }
  }
  if (!(args.minutes > 0)) throw new Error('--minutes должен быть больше нуля')
  return args
}

/** Запись через временный файл: читатель никогда не увидит недописанный JSON. */
async function writeAtomic(path, text) {
  const tmp = `${path}.tmp`
  await writeFile(tmp, text)
  await rename(tmp, path)
}

function randomLegalMove(chess, rng) {
  const moves = chess.moves({ verbose: true })
  if (moves.length === 0) return null
  const m = moves[Math.floor(rng() * moves.length)]
  return m.from + m.to + (m.promotion ?? '')
}

/**
 * Одна партия игроков среднего уровня со случайными «зевками».
 * Каждая позиция анализируется один раз (глубина 8), результат переиспользуется:
 * оценка P1 одного хода — это оценка P0 следующего. Партия прекращается, когда исход ясен.
 */
async function playGame(engine, rng) {
  const chess = new Chess()
  const skill = 4 + Math.floor(rng() * 13)
  const depth = 4 + Math.floor(rng() * 3)
  const blunderRate = 0.03 + rng() * 0.07
  const openingPlies = 4 + Math.floor(rng() * 5)
  const transitions = []
  let lines0 = null

  for (let ply = 0; ply < MAX_PLIES && !chess.isGameOver(); ply++) {
    const fen0 = chess.fen()
    if (ply >= openingPlies) {
      lines0 ??= await engine.analyse(fen0, { depth: 8, multipv: 2 })
      const score = lines0[0]?.score
      if (!score || score.mate !== undefined || Math.abs(score.cp) > 1500) break // партия решена
    }

    let uci
    if (ply < openingPlies || rng() < blunderRate) uci = randomLegalMove(chess, rng)
    else uci = await engine.playMove(fen0, { skill, depth })
    if (!uci) break
    try {
      applyUci(chess, uci)
    } catch {
      break
    }
    if (ply < openingPlies) continue

    const fen1 = chess.fen()
    const lines1 = await engine.analyse(fen1, { depth: 8, multipv: 2 })
    transitions.push({ ply, fen0, uci, fen1, lines0, lines1 })
    lines0 = lines1
  }
  return transitions
}

/** Проверяет один переход. Возвращает готовую задачу или null. */
async function tryMakePuzzle(engine, { fen0, uci, fen1, lines1 }, funnel) {
  // 1. Быстрый фильтр: в P1 вообще есть что искать?
  if (lines1.length < 2) return null
  const top = lines1[0].score
  if (!(top.mate > 0 || (top.cp !== undefined && top.cp >= 250))) return null
  funnel.quick++

  // 2. Решение и перепроверка на большей глубине.
  const solution = await solve(engine, fen1, { depth: 12 })
  if (!solution) return null
  funnel.solved++
  if (!(await verify(engine, fen1, solution.moves, { depth: 16 }))) return null
  funnel.verified++

  // 3. Оценка сложности, темы, рейтинг.
  const foundDepth = await findDepth(engine, fen1, solution.moves[0])
  const chess1 = new Chess(fen1)
  const rating = estimateRating({
    kind: solution.kind,
    solverMoves: solution.solverMoves,
    foundDepth,
    quietFirst: isQuietMove(fen1, solution.moves[0]),
    sacrifice: solution.sacrifice,
    pieces: countPieces(chess1),
  })
  const themes = detectThemes({
    p1Fen: fen1,
    moves: solution.moves,
    kind: solution.kind,
    solverMoves: solution.solverMoves,
    sacrifice: solution.sacrifice,
  })

  const moves = [uci, ...solution.moves]
  return { id: puzzleId(fen0, moves), fen: fen0, moves, rating, themes }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const deadline = Date.now() + args.minutes * 60_000
  const buckets = new Map(LEVELS.map((l) => [l.id, []]))
  const seen = new Set()
  const stats = { games: 0, candidates: 0 }
  const funnel = { quick: 0, solved: 0, verified: 0, accepted: 0 }
  let stop = false

  process.on('SIGINT', () => {
    console.log('\nПолучен сигнал остановки — дописываю результат…')
    stop = true
  })

  if (args.append) {
    for (const level of LEVELS) {
      let existing = []
      try {
        existing = JSON.parse(await readFile(join(args.out, `${level.id}.json`), 'utf8'))
      } catch {
        continue // файла ещё нет — начинаем с пустого уровня
      }
      for (const puzzle of existing) {
        buckets.get(level.id).push(puzzle)
        seen.add(positionKey(puzzle.fen) + puzzle.moves[0])
      }
    }
    console.log(
      'Загружено существующих задач: ' +
        LEVELS.map((l) => `${l.label} ${buckets.get(l.id).length}`).join(' · '),
    )
  }

  const full = () => LEVELS.every((l) => buckets.get(l.id).length >= args.perLevel)
  const shouldStop = () => stop || Date.now() > deadline || full()

  function accept(puzzle) {
    const level = levelFor(puzzle.rating)
    const bucket = buckets.get(level.id)
    const key = positionKey(puzzle.fen) + puzzle.moves[0]
    if (bucket.length >= args.perLevel || seen.has(key)) return false
    seen.add(key)
    bucket.push(puzzle)
    return true
  }

  async function worker(index) {
    const engine = await UciEngine.start()
    try {
      for (let g = 0; !shouldStop(); g++) {
        const rng = mulberry32(args.seed * 1_000_003 + index * 7919 + g)
        const transitions = await playGame(engine, rng)
        stats.games++
        let made = 0
        let lastPly = -Infinity
        for (const t of transitions) {
          if (shouldStop() || made >= MAX_PER_GAME) break
          if (t.ply - lastPly < MIN_GAP_PLIES) continue
          stats.candidates++
          const puzzle = await tryMakePuzzle(engine, t, funnel)
          if (puzzle && accept(puzzle)) {
            funnel.accepted++
            made++
            lastPly = t.ply
          }
        }
      }
    } finally {
      await engine.quit()
    }
  }

  async function save(verbose = false) {
    await mkdir(args.out, { recursive: true })
    const index = []
    for (const level of LEVELS) {
      const puzzles = [...buckets.get(level.id)].sort((a, b) => a.rating - b.rating)
      if (verbose) console.log(`${level.label.padEnd(12)} ${String(puzzles.length).padStart(4)} задач`)
      if (puzzles.length === 0) continue
      await writeAtomic(join(args.out, `${level.id}.json`), JSON.stringify(puzzles))
      index.push({
        id: level.id,
        label: level.label,
        min: level.min,
        max: Number.isFinite(level.max) ? level.max : null,
        count: puzzles.length,
      })
    }
    await writeAtomic(join(args.out, 'index.json'), JSON.stringify(index, null, 2))
  }

  const progress = setInterval(() => {
    const counts = LEVELS.map((l) => `${l.label} ${buckets.get(l.id).length}/${args.perLevel}`)
    const left = Math.max(0, Math.round((deadline - Date.now()) / 1000))
    console.log(`[осталось ${left} с] партий ${stats.games} · ${counts.join(' · ')}`)
    save().catch(() => {}) // промежуточное сохранение
  }, 60_000)

  await Promise.all(Array.from({ length: args.workers }, (_, i) => worker(i)))
  clearInterval(progress)

  console.log('')
  await save(true)
  console.log(`\nПартий сыграно: ${stats.games}, позиций проверено: ${stats.candidates}`)
  console.log(
    `Воронка: быстрый фильтр ${funnel.quick} → решение ${funnel.solved} → ` +
      `перепроверка ${funnel.verified} → принято ${funnel.accepted}`,
  )
  console.log(`Результат записан в ${args.out}/`)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
