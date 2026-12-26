#!/usr/bin/env node
// Конвертирует базу задач Lichess (CSV) в JSON-файлы по уровням сложности.
//
// Использование:
//   node scripts/import-lichess.mjs <lichess_db_puzzle.csv | .csv.zst> [--per-level 500] [--out public/puzzles] [--seed 1]
//
// Для .zst-файла нужна установленная утилита zstd (или распакуйте файл заранее).

import { spawn } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import {
  LEVELS,
  createReservoir,
  levelFor,
  mulberry32,
  parseLine,
  passesFilter,
  toPuzzle,
} from './lichess.mjs'

function parseArgs(argv) {
  const args = { input: null, perLevel: 500, out: 'public/puzzles', seed: 1 }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--per-level') args.perLevel = Number(argv[++i])
    else if (arg === '--out') args.out = argv[++i]
    else if (arg === '--seed') args.seed = Number(argv[++i])
    else if (!arg.startsWith('--')) args.input = arg
    else throw new Error(`Неизвестный параметр: ${arg}`)
  }
  if (!args.input) {
    throw new Error(
      'Укажите файл: node scripts/import-lichess.mjs <lichess_db_puzzle.csv[.zst]>',
    )
  }
  if (!Number.isInteger(args.perLevel) || args.perLevel < 1) {
    throw new Error('--per-level должен быть целым числом больше нуля')
  }
  return args
}

function openInput(path) {
  if (!path.endsWith('.zst')) return createReadStream(path, { encoding: 'utf8' })

  const child = spawn('zstd', ['-dc', path], { stdio: ['ignore', 'pipe', 'inherit'] })
  child.on('error', (err) => {
    const hint =
      err.code === 'ENOENT'
        ? 'Утилита zstd не найдена. Установите её или распакуйте файл вручную и передайте .csv.'
        : err.message
    console.error(hint)
    process.exit(1)
  })
  child.stdout.setEncoding('utf8')
  return child.stdout
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const random = mulberry32(args.seed)
  const reservoirs = new Map(LEVELS.map((l) => [l.id, createReservoir(args.perLevel, random)]))

  let lines = 0
  let accepted = 0
  const rl = createInterface({ input: openInput(args.input), crlfDelay: Infinity })

  for await (const line of rl) {
    lines++
    const p = parseLine(line)
    if (!p || !passesFilter(p)) continue
    const level = levelFor(p.rating)
    if (!level) continue
    reservoirs.get(level.id).add(toPuzzle(p))
    accepted++
  }

  await mkdir(args.out, { recursive: true })

  const index = []
  for (const level of LEVELS) {
    // по возрастанию рейтинга: внутри уровня задачи идут от простых к сложным
    const puzzles = reservoirs.get(level.id).items.sort((a, b) => a.rating - b.rating)
    await writeFile(join(args.out, `${level.id}.json`), JSON.stringify(puzzles))
    index.push({
      id: level.id,
      label: level.label,
      min: level.min,
      max: Number.isFinite(level.max) ? level.max : null,
      count: puzzles.length,
    })
    console.log(`${level.label.padEnd(12)} ${String(puzzles.length).padStart(5)} задач`)
  }
  await writeFile(join(args.out, 'index.json'), JSON.stringify(index, null, 2))

  console.log(`\nПрочитано строк: ${lines}, подошло под фильтр: ${accepted}`)
  console.log(`Результат записан в ${args.out}/`)
}

main().catch((err) => {
  console.error(err.message)
  process.exit(1)
})
