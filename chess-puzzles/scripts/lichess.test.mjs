import { describe, expect, it } from 'vitest'
import {
  createReservoir,
  levelFor,
  mulberry32,
  parseLine,
  passesFilter,
  toPuzzle,
} from './lichess.mjs'

const LINE =
  '00008,r6k/pp2r2p/4Rp1Q/3p4/8/1N1P2R1/PqP2bPP/7K b - - 0 24,f2g3 e6e7 b2b1 b3c1 b1c1 h6c1,1852,75,95,4000,crushing hangingPiece long middlegame,https://lichess.org/787zsVup/black#47,'

describe('parseLine', () => {
  it('разбирает строку Lichess', () => {
    const p = parseLine(LINE)
    expect(p).toMatchObject({
      id: '00008',
      rating: 1852,
      deviation: 75,
      popularity: 95,
      plays: 4000,
    })
    expect(p.moves).toEqual(['f2g3', 'e6e7', 'b2b1', 'b3c1', 'b1c1', 'h6c1'])
    expect(p.themes).toEqual(['crushing', 'hangingPiece', 'long', 'middlegame'])
  })

  it('пропускает заголовок, пустые и битые строки', () => {
    expect(parseLine('PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes')).toBeNull()
    expect(parseLine('')).toBeNull()
    expect(parseLine('abc,fen,e2e4 e7e5,notANumber,1,1,1,mate')).toBeNull()
  })

  it('отбрасывает задачи без ответа игрока', () => {
    expect(parseLine('abc,fen,e2e4,1000,50,90,900,mate')).toBeNull()
  })
})

describe('passesFilter', () => {
  const good = { popularity: 90, plays: 1000, deviation: 80 }
  it('пропускает хорошие задачи', () => expect(passesFilter(good)).toBe(true))
  it('отсеивает непопулярные', () => expect(passesFilter({ ...good, popularity: 10 })).toBe(false))
  it('отсеивает редко решаемые', () => expect(passesFilter({ ...good, plays: 5 })).toBe(false))
  it('отсеивает с ненадёжным рейтингом', () =>
    expect(passesFilter({ ...good, deviation: 200 })).toBe(false))
})

describe('levelFor', () => {
  it.each([
    [400, 'beginner'],
    [799, 'beginner'],
    [800, 'intermediate'],
    [1399, 'intermediate'],
    [1400, 'advanced'],
    [1899, 'advanced'],
    [1900, 'expert'],
    [3200, 'expert'],
  ])('рейтинг %i → %s', (rating, id) => {
    expect(levelFor(rating).id).toBe(id)
  })
})

describe('toPuzzle', () => {
  it('оставляет только поля приложения', () => {
    const puzzle = toPuzzle(parseLine(LINE))
    expect(Object.keys(puzzle).sort()).toEqual(['fen', 'id', 'moves', 'rating', 'themes'])
  })
})

describe('createReservoir', () => {
  it('не превышает размер и считает все элементы', () => {
    const r = createReservoir(10, mulberry32(1))
    for (let i = 0; i < 1000; i++) r.add(i)
    expect(r.items).toHaveLength(10)
    expect(r.seen).toBe(1000)
  })

  it('берёт всё, если элементов меньше размера', () => {
    const r = createReservoir(10, mulberry32(1))
    for (let i = 0; i < 4; i++) r.add(i)
    expect(r.items).toEqual([0, 1, 2, 3])
  })

  it('воспроизводим при одинаковом seed', () => {
    const run = (seed) => {
      const r = createReservoir(5, mulberry32(seed))
      for (let i = 0; i < 500; i++) r.add(i)
      return r.items
    }
    expect(run(7)).toEqual(run(7))
    expect(run(7)).not.toEqual(run(8))
  })

  it('выбирает из всего потока, а не только из начала', () => {
    const r = createReservoir(50, mulberry32(3))
    for (let i = 0; i < 5000; i++) r.add(i)
    expect(r.items.some((x) => x > 2500)).toBe(true)
  })
})
