// Тонкая обёртка над Stockfish (npm-пакет `stockfish`) по протоколу UCI.
// Движок запускается отдельным процессом, поэтому несколько экземпляров
// работают параллельно на разных ядрах.

import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { createInterface } from 'node:readline'

const require = createRequire(import.meta.url)

/** Числовое значение оценки: мат ценится выше любого материала, быстрый мат — выше медленного. */
export function scoreValue(score) {
  if (score.mate !== undefined) {
    return score.mate > 0 ? 100000 - score.mate : -100000 - score.mate
  }
  return score.cp
}

/** Разбор строки `info ...`. Возвращает null для промежуточных оценок (lowerbound/upperbound). */
export function parseInfo(line) {
  if (!line.startsWith('info ') || !line.includes(' pv ')) return null
  const m = line.match(
    /depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)( lowerbound| upperbound)? .*? pv (.+)$/,
  )
  if (!m || m[5]) return null
  const [, depth, multipv, kind, value, , pv] = m
  return {
    depth: Number(depth),
    multipv: Number(multipv),
    score: kind === 'cp' ? { cp: Number(value) } : { mate: Number(value) },
    pv: pv.trim().split(' '),
  }
}

export class UciEngine {
  #child
  #listeners = new Set()
  #multipv = 1
  #skill = null
  #closed = false

  constructor(child) {
    this.#child = child
    const rl = createInterface({ input: child.stdout })
    rl.on('line', (line) => {
      for (const listener of [...this.#listeners]) listener.onLine(line)
    })
    child.on('exit', () => {
      this.#closed = true
      for (const listener of [...this.#listeners]) {
        listener.onClose(new Error('Движок неожиданно завершился'))
      }
    })
  }

  static async start({ hashMb = 16 } = {}) {
    const enginePath = require('stockfish').findEngine('lite-single')
    const child = spawn(process.execPath, [enginePath], {
      stdio: ['pipe', 'pipe', 'inherit'],
    })
    const engine = new UciEngine(child)
    await engine.#run('uci', (l) => l === 'uciok')
    engine.#send(`setoption name Hash value ${hashMb}`)
    await engine.#run('isready', (l) => l === 'readyok')
    return engine
  }

  #send(command) {
    if (this.#closed) throw new Error('Движок уже закрыт')
    this.#child.stdin.write(`${command}\n`)
  }

  /** Отправляет команду и собирает строки ответа до тех пор, пока `isLast` не вернёт true. */
  #run(command, isLast) {
    return new Promise((resolve, reject) => {
      const lines = []
      const listener = {
        onLine: (line) => {
          lines.push(line)
          if (isLast(line)) {
            this.#listeners.delete(listener)
            resolve(lines)
          }
        },
        onClose: (err) => {
          this.#listeners.delete(listener)
          reject(err)
        },
      }
      this.#listeners.add(listener)
      this.#send(command)
    })
  }

  async #configure({ multipv, skill }) {
    if (multipv !== this.#multipv) {
      this.#send(`setoption name MultiPV value ${multipv}`)
      this.#multipv = multipv
    }
    if (skill !== this.#skill) {
      this.#send(`setoption name Skill Level value ${skill ?? 20}`)
      this.#skill = skill
    }
    await this.#run('isready', (l) => l === 'readyok')
  }

  /**
   * Анализ позиции. Возвращает до `multipv` лучших линий, от сильнейшей:
   * [{ score: {cp}|{mate}, pv: ['e2e4', ...], depth }]. Оценка — с точки зрения стороны, чей ход.
   */
  async analyse(fen, { depth = 12, multipv = 1 } = {}) {
    await this.#configure({ multipv, skill: null })
    this.#send(`position fen ${fen}`)
    const lines = await this.#run(`go depth ${depth}`, (l) => l.startsWith('bestmove'))
    const best = new Map()
    for (const line of lines) {
      const info = parseInfo(line)
      if (info && (!best.has(info.multipv) || info.depth >= best.get(info.multipv).depth)) {
        best.set(info.multipv, info)
      }
    }
    return [...best.values()].sort((a, b) => a.multipv - b.multipv)
  }

  /** Ход «слабого игрока»: Skill Level 0–20, небольшая глубина. */
  async playMove(fen, { skill, depth = 6 }) {
    await this.#configure({ multipv: 1, skill })
    this.#send(`position fen ${fen}`)
    const lines = await this.#run(`go depth ${depth}`, (l) => l.startsWith('bestmove'))
    const move = lines.at(-1).split(' ')[1]
    return move && move !== '(none)' ? move : null
  }

  async quit() {
    if (this.#closed) return
    this.#send('quit')
    await new Promise((resolve) => this.#child.once('exit', resolve))
  }
}
