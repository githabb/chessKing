import { Chess, type Square } from 'chess.js'
import type { Color, MoveResult, Puzzle } from './types'

export interface UciMove {
  from: string
  to: string
  promotion?: string
}

export function parseUci(uci: string): UciMove {
  return {
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  }
}

/**
 * Логика одной задачи без привязки к React: её легко тестировать.
 * Правило как на Lichess: любой ход, ставящий мат, тоже считается решением.
 */
export class PuzzleSession {
  private game: Chess
  private step = 0
  readonly playerColor: Color
  readonly puzzle: Puzzle

  constructor(puzzle: Puzzle) {
    this.puzzle = puzzle
    this.game = new Chess(puzzle.fen)
    // В базе Lichess первым ходит соперник, поэтому игрок — это сторона,
    // которая НЕ ходит в исходной позиции.
    this.playerColor = this.game.turn() === 'w' ? 'b' : 'w'
  }

  get fen(): string {
    return this.game.fen()
  }

  /** Сейчас очередь соперника (скриптового хода)? */
  get isOpponentTurn(): boolean {
    return this.step < this.puzzle.moves.length && this.game.turn() !== this.playerColor
  }

  get isFinished(): boolean {
    return this.step >= this.puzzle.moves.length
  }

  /** Сыграть заготовленный ход соперника. Возвращает его или null. */
  playOpponentMove(): UciMove | null {
    if (!this.isOpponentTurn) return null
    const move = parseUci(this.puzzle.moves[this.step])
    this.game.move(move)
    this.step++
    return move
  }

  /** Клетка, с которой нужно ходить (для подсказки). */
  hintSquare(): string | null {
    if (this.isFinished || this.isOpponentTurn) return null
    return parseUci(this.puzzle.moves[this.step]).from
  }

  /** Клітинки, на які можна піти фігурою гравця з `from` (порожньо, якщо там не його фігура). */
  legalTargets(from: string): string[] {
    if (this.isFinished || this.isOpponentTurn) return []
    const piece = this.game.get(from as Square)
    if (!piece || piece.color !== this.playerColor) return []
    return this.game.moves({ square: from as Square, verbose: true }).map((m) => m.to)
  }

  /** Чи стоїть на клітинці будь-яка фігура? */
  hasPiece(square: string): boolean {
    return this.game.get(square as Square) !== undefined
  }

  /** Стоїть на клітинці фігура гравця? */
  isOwnPiece(square: string): boolean {
    return this.game.get(square as Square)?.color === this.playerColor
  }

  tryPlayerMove(from: string, to: string, promotion?: string): MoveResult {
    if (this.isFinished || this.isOpponentTurn) return 'illegal'

    const probe = new Chess(this.game.fen())
    let played
    try {
      played = probe.move({ from, to, promotion: promotion ?? 'q' })
    } catch {
      return 'illegal'
    }

    const expected = parseUci(this.puzzle.moves[this.step])
    const matchesSolution =
      played.from === expected.from &&
      played.to === expected.to &&
      (played.promotion ?? '') === (expected.promotion ?? '')

    if (!matchesSolution && !probe.isCheckmate()) return 'wrong'

    this.game = probe
    this.step = probe.isCheckmate() ? this.puzzle.moves.length : this.step + 1
    return this.isFinished ? 'solved' : 'correct'
  }
}
