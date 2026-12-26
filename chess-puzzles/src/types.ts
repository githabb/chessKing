/**
 * Формат задачи совместим с базой Lichess (database.lichess.org):
 * - `fen` — позиция ДО первого хода соперника;
 * - `moves` — ходы в UCI (например "e2e4", "e7e8q"): сначала ход соперника,
 *   потом ответ игрока, потом снова соперник и т. д.
 */
export interface Puzzle {
  id: string
  fen: string
  moves: string[]
  rating: number
  themes: string[]
}

export type Color = 'w' | 'b'

export type MoveResult =
  | 'illegal' // такой ход невозможен по правилам
  | 'wrong' // ход возможен, но это не решение
  | 'correct' // верный ход, задача продолжается
  | 'solved' // верный ход, задача решена
