import type { Puzzle } from './types'

/**
 * Стартовый набор. Позже заменим на выборку из базы Lichess
 * (скрипт конвертации CSV → JSON добавим следующим шагом).
 */
export const PUZZLES: Puzzle[] = [
  {
    id: 'demo-001',
    fen: '6k1/p4ppp/8/8/8/8/5PPP/4R1K1 b - - 0 1',
    moves: ['a7a6', 'e1e8'],
    rating: 400,
    themes: ['mateIn1', 'backRankMate'],
  },
  {
    id: 'demo-002',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3',
    moves: ['g8f6', 'h5f7'],
    rating: 450,
    themes: ['mateIn1'],
  },
  {
    id: 'demo-003',
    fen: 'r2q3k/p5pp/8/6N1/8/8/3Q1PPP/6K1 b - - 0 1',
    moves: ['a7a6', 'g5f7', 'h8g8', 'f7d8'],
    rating: 900,
    themes: ['fork', 'short'],
  },
]
