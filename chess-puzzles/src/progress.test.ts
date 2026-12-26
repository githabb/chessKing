import { describe, expect, it } from 'vitest'
import {
  EMPTY_PROGRESS,
  firstTryPercent,
  firstUnsolvedIndex,
  loadProgress,
  markSolved,
  nextIndex,
  parseProgress,
  saveProgress,
  solvedCount,
  totalSolved,
  validateNickname,
} from './progress'

function fakeStorage(initial?: string) {
  let value = initial ?? null
  return {
    getItem: () => value,
    setItem: (_key: string, next: string) => {
      value = next
    },
    read: () => value,
  }
}

describe('progress', () => {
  it('розв’язана задача записується один раз, перший результат зберігається', () => {
    const a = markSolved(EMPTY_PROGRESS, 'beginner', 'p1', 2)
    const b = markSolved(a, 'beginner', 'p1', 0)
    expect(b).toBe(a)
    expect(solvedCount(b, 'beginner')).toBe(1)
    expect(b.solved.beginner.p1).toBe(2)
  })

  it('не змінює попередній об’єкт', () => {
    const before = EMPTY_PROGRESS
    markSolved(before, 'beginner', 'p1', 0)
    expect(before.solved).toEqual({})
  })

  it('підраховує всього та відсоток з першої спроби', () => {
    expect(firstTryPercent(EMPTY_PROGRESS)).toBeNull()
    let p = markSolved(EMPTY_PROGRESS, 'beginner', 'a', 0)
    p = markSolved(p, 'beginner', 'b', 1)
    p = markSolved(p, 'intermediate', 'c', 0)
    p = markSolved(p, 'intermediate', 'd', 0)
    expect(totalSolved(p)).toBe(4)
    expect(firstTryPercent(p)).toBe(75)
  })

  it('перша нерозв’язана задача та перехід до наступної', () => {
    const ids = ['a', 'b', 'c', 'd']
    expect(firstUnsolvedIndex(ids, {})).toBe(0)
    expect(firstUnsolvedIndex(ids, { a: 0, b: 0 })).toBe(2)
    expect(firstUnsolvedIndex(ids, { a: 0, b: 0, c: 0, d: 0 })).toBe(0)
    expect(nextIndex(ids, { a: 0, b: 0 }, 1)).toBe(2)
    expect(nextIndex(ids, { a: 0, c: 0 }, 3)).toBe(1) // по колу, пропускаючи розв’язані
    expect(nextIndex(ids, { a: 0, b: 0, c: 0, d: 0 }, 3)).toBe(0)
  })

  it('зберігається й читається назад', () => {
    const storage = fakeStorage()
    const p = markSolved({ ...EMPTY_PROGRESS, onboarded: true, lastLevel: 'beginner' }, 'beginner', 'a', 1)
    saveProgress(p, storage)
    expect(loadProgress(storage)).toEqual(p)
  })

  it('пошкоджені дані дають порожній прогрес, а не помилку', () => {
    expect(loadProgress(fakeStorage('{не json'))).toEqual(EMPTY_PROGRESS)
    expect(parseProgress(null)).toEqual(EMPTY_PROGRESS)
    expect(parseProgress([])).toEqual(EMPTY_PROGRESS)
    expect(
      parseProgress({ onboarded: 'так', solved: { beginner: { a: -1, b: 'x', c: 2.7 }, bad: 5 } }),
    ).toEqual({ onboarded: false, lastLevel: null, solved: { beginner: { c: 2 } }, nickname: null })
  })

  it('недоступне сховище не ламає застосунок', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('blocked')
      },
    }
    expect(loadProgress(broken)).toEqual(EMPTY_PROGRESS)
    expect(() => saveProgress(EMPTY_PROGRESS, broken)).not.toThrow()
  })
})

describe('нік профілю', () => {
  it('приймає літери, цифри, _ і -', () => {
    expect(validateNickname('Олег')).toBeNull()
    expect(validateNickname('chess_fan-7')).toBeNull()
    expect(validateNickname('  Марія  ')).toBeNull()
  })

  it('відхиляє закороткі, задовгі й з зайвими символами', () => {
    expect(validateNickname('а')).toBe('short')
    expect(validateNickname('   ')).toBe('short')
    expect(validateNickname('a'.repeat(17))).toBe('long')
    expect(validateNickname('нік з пробілом')).toBe('chars')
    expect(validateNickname('ha<b>')).toBe('chars')
  })

  it('читає збережений нік і відкидає некоректний', () => {
    expect(parseProgress({ nickname: ' Олег ' }).nickname).toBe('Олег')
    expect(parseProgress({ nickname: '<script>' }).nickname).toBeNull()
    expect(parseProgress({ nickname: 5 }).nickname).toBeNull()
  })
})
