import { describe, expect, it } from 'vitest'
import { isPuzzle, parseLevels, parsePuzzles } from './puzzleLoader'
import { PUZZLES } from './puzzles'

const valid = PUZZLES[0]

describe('isPuzzle', () => {
  it('принимает корректную задачу', () => {
    expect(isPuzzle(valid)).toBe(true)
  })

  it.each([
    ['null', null],
    ['не объект', 'puzzle'],
    ['нет id', { ...valid, id: '' }],
    ['битый FEN', { ...valid, fen: 'not a fen' }],
    ['один ход', { ...valid, moves: ['a7a6'] }],
    ['ход не в формате UCI', { ...valid, moves: ['a7a6', 'Re8#'] }],
    ['рейтинг строкой', { ...valid, rating: '400' }],
    ['темы не строки', { ...valid, themes: [1, 2] }],
  ])('отклоняет: %s', (_name, value) => {
    expect(isPuzzle(value)).toBe(false)
  })

  it('принимает превращение пешки (пятый символ хода)', () => {
    expect(isPuzzle({ ...valid, moves: ['a7a6', 'e7e8q'] })).toBe(true)
  })
})

describe('parsePuzzles', () => {
  it('отбрасывает битые записи, остальные оставляет', () => {
    const result = parsePuzzles([valid, { id: 'bad' }, null, PUZZLES[1]])
    expect(result.map((p) => p.id)).toEqual([valid.id, PUZZLES[1].id])
  })

  it('не падает на данных не того формата', () => {
    expect(parsePuzzles({ not: 'an array' })).toEqual([])
    expect(parsePuzzles(undefined)).toEqual([])
  })
})

describe('parseLevels', () => {
  const level = { id: 'beginner', label: 'Новичок', min: 0, max: 800, count: 500 }

  it('читает корректные уровни, max может быть null', () => {
    expect(parseLevels([level, { ...level, id: 'expert', max: null }])).toHaveLength(2)
  })

  it('отбрасывает пустые уровни и небезопасные id', () => {
    expect(parseLevels([{ ...level, count: 0 }])).toEqual([])
    expect(parseLevels([{ ...level, id: '../secret' }])).toEqual([])
    expect(parseLevels([{ ...level, label: 5 }])).toEqual([])
  })

  it('не падает на мусоре', () => {
    expect(parseLevels('x')).toEqual([])
    expect(parseLevels([null, 1])).toEqual([])
  })
})
