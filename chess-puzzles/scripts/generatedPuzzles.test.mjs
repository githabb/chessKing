// Независимая проверка готового набора public/puzzles: каждая задача проходит
// через ту же логику, что и в приложении (PuzzleSession), а не через код генератора.

import { Chess } from 'chess.js'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isPuzzle, parseLevels } from '../src/puzzleLoader'
import { PuzzleSession, parseUci } from '../src/puzzleSession'
import { GENERATED_LEVELS } from './puzzlegen.mjs'

const dir = join(import.meta.dirname, '..', 'public', 'puzzles')
const hasData = existsSync(join(dir, 'index.json'))

const read = (name) => JSON.parse(readFileSync(join(dir, name), 'utf8'))

describe.skipIf(!hasData)('готовый набор задач', () => {
  const index = parseLevels(read('index.json'))
  const byLevel = new Map(index.map((l) => [l.id, read(`${l.id}.json`)]))
  const all = [...byLevel.values()].flat()

  it('index.json описывает существующие непустые уровни', () => {
    expect(index.length).toBeGreaterThan(0)
    for (const level of index) expect(byLevel.get(level.id)).toHaveLength(level.count)
  })

  it('все задачи проходят проверку приложения', () => {
    for (const p of all) expect(isPuzzle(p), p.id).toBe(true)
  })

  it('id уникальны, позиции с первым ходом не повторяются', () => {
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length)
    const keys = all.map((p) => p.fen.split(' ').slice(0, 2).join(' ') + p.moves[0])
    expect(new Set(keys).size).toBe(all.length)
  })

  it('рейтинг лежит в границах своего уровня, внутри уровня — по возрастанию', () => {
    for (const [id, puzzles] of byLevel) {
      const band = GENERATED_LEVELS.find((l) => l.id === id)
      for (const p of puzzles) {
        expect(p.rating, p.id).toBeGreaterThanOrEqual(band.min)
        expect(p.rating, p.id).toBeLessThan(band.max)
      }
      const ratings = puzzles.map((p) => p.rating)
      expect(ratings).toEqual([...ratings].sort((a, b) => a - b))
    }
  })

  it('каждую задачу можно решить в приложении: ход за ходом до «solved»', () => {
    for (const p of all) {
      const session = new PuzzleSession(p)
      let result = null
      for (let i = 0; i < p.moves.length; i++) {
        if (i % 2 === 0) {
          expect(session.isOpponentTurn, `${p.id} ход ${i}`).toBe(true)
          session.playOpponentMove()
        } else {
          const { from, to, promotion } = parseUci(p.moves[i])
          result = session.tryPlayerMove(from, to, promotion)
          expect(['correct', 'solved'], `${p.id} ход ${i}`).toContain(result)
        }
      }
      expect(result, p.id).toBe('solved')
      expect(session.isFinished, p.id).toBe(true)
    }
  })

  it('количество ходов нечётного решающего: решение заканчивается ходом игрока', () => {
    for (const p of all) expect(p.moves.length % 2, p.id).toBe(0)
  })

  it('матовые задачи: число ходов игрока совпадает с темой и последний ход — мат', () => {
    for (const p of all) {
      const theme = p.themes.find((t) => /^mateIn\d$/.test(t))
      if (!theme) continue
      const n = Number(theme.at(-1))
      expect(p.moves.length / 2, p.id).toBe(n)
      const game = new Chess(p.fen)
      for (const uci of p.moves) game.move(parseUci(uci))
      expect(game.isCheckmate(), p.id).toBe(true)
    }
  })

  it('задачи на материал: игрок реально выигрывает материал', () => {
    const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
    const material = (g, color) =>
      g
        .board()
        .flat()
        .reduce((sum, piece) => (piece && piece.color === color ? sum + value[piece.type] : sum), 0)
    for (const p of all) {
      if (!p.themes.includes('winMaterial')) continue
      const game = new Chess(p.fen)
      game.move(parseUci(p.moves[0]))
      const solver = game.turn()
      const other = solver === 'w' ? 'b' : 'w'
      const before = material(game, solver) - material(game, other)
      for (const uci of p.moves.slice(1)) game.move(parseUci(uci))
      const after = material(game, solver) - material(game, other)
      expect(after - before, p.id).toBeGreaterThanOrEqual(3)
    }
  })

  it('есть задачи нескольких типов и у каждой — темы', () => {
    expect(all.every((p) => p.themes.length > 0)).toBe(true)
    expect(new Set(all.flatMap((p) => p.themes)).size).toBeGreaterThan(5)
  })
})
