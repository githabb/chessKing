import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { PuzzleSession, parseUci } from './puzzleSession'
import { PUZZLES } from './puzzles'

describe('PUZZLES data', () => {
  it.each(PUZZLES)('задача $id: все ходы легальны', (puzzle) => {
    const game = new Chess(puzzle.fen)
    for (const uci of puzzle.moves) {
      const { from, to, promotion } = parseUci(uci)
      expect(() => game.move({ from, to, promotion })).not.toThrow()
    }
  })
})

describe('PuzzleSession', () => {
  const mateIn1 = PUZZLES[0]
  const fork = PUZZLES[2]

  it('игрок играет за сторону, которая не ходит первой', () => {
    expect(new PuzzleSession(mateIn1).playerColor).toBe('w')
  })

  it('соперник делает заготовленный ход, затем очередь игрока', () => {
    const s = new PuzzleSession(mateIn1)
    expect(s.isOpponentTurn).toBe(true)
    expect(s.playOpponentMove()).toEqual({ from: 'a7', to: 'a6', promotion: undefined })
    expect(s.isOpponentTurn).toBe(false)
  })

  it('показує легальні ходи лише для фігур гравця', () => {
    const s = new PuzzleSession(mateIn1)
    expect(s.legalTargets('e1')).toEqual([])
    s.playOpponentMove()
    expect(s.isOwnPiece('e1')).toBe(true)
    expect(s.legalTargets('e1')).toContain('e8')
    const opponentSquare = 'a6'
    expect(s.isOwnPiece(opponentSquare)).toBe(false)
    expect(s.legalTargets(opponentSquare)).toEqual([])
    expect(s.hasPiece('e1')).toBe(true)
    expect(s.hasPiece('h3')).toBe(false)
  })

  it('верный ход в задаче на мат в 1 решает её', () => {
    const s = new PuzzleSession(mateIn1)
    s.playOpponentMove()
    expect(s.tryPlayerMove('e1', 'e8')).toBe('solved')
    expect(s.isFinished).toBe(true)
  })

  it('неверный ход возвращает wrong и не меняет позицию', () => {
    const s = new PuzzleSession(mateIn1)
    s.playOpponentMove()
    const before = s.fen
    expect(s.tryPlayerMove('e1', 'e2')).toBe('wrong')
    expect(s.fen).toBe(before)
  })

  it('невозможный ход возвращает illegal', () => {
    const s = new PuzzleSession(mateIn1)
    s.playOpponentMove()
    expect(s.tryPlayerMove('e1', 'h5')).toBe('illegal')
  })

  it('многоходовая задача: correct, ответ соперника, solved', () => {
    const s = new PuzzleSession(fork)
    s.playOpponentMove()
    expect(s.tryPlayerMove('g5', 'f7')).toBe('correct')
    expect(s.isOpponentTurn).toBe(true)
    s.playOpponentMove()
    expect(s.tryPlayerMove('f7', 'd8')).toBe('solved')
  })

  it('подсказка указывает клетку следующего хода', () => {
    const s = new PuzzleSession(mateIn1)
    s.playOpponentMove()
    expect(s.hintSquare()).toBe('e1')
  })

  it('альтернативный мат тоже засчитывается', () => {
    // В решении записан Qh1#, но Rh2# тоже ставит мат — это должно засчитаться.
    const s = new PuzzleSession({
      id: 'alt',
      fen: '7k/p4K2/8/8/8/8/R7/2Q5 b - - 0 1',
      moves: ['a7a6', 'c1h1'],
      rating: 400,
      themes: [],
    })
    s.playOpponentMove()
    expect(s.tryPlayerMove('a2', 'h2')).toBe('solved')
  })
})
