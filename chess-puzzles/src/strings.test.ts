import { describe, expect, it } from 'vitest'
import { goalLabel, levelLabel, t, themeLabels } from './strings'

describe('strings', () => {
  it('назви рівнів — українською, невідомий id повертає запасну назву', () => {
    expect(levelLabel('beginner', 'Новичок')).toBe('Новачок')
    expect(levelLabel('expert', 'Сильный')).toBe('Експерт')
    expect(levelLabel('custom', 'Мій рівень')).toBe('Мій рівень')
  })

  it('теми перекладаються, невідомі пропускаються', () => {
    expect(themeLabels(['mateIn2', 'fork', 'unknownTheme', 'opening'])).toEqual([
      'Мат у 2 ходи',
      'Виделка',
    ])
    expect(themeLabels([])).toEqual([])
  })

  it('мету названо лише для матових задач', () => {
    expect(goalLabel(['mate', 'mateIn2', 'short'])).toBe('Мат у 2 ходи')
    expect(goalLabel(['winMaterial', 'fork'])).toBeNull()
    expect(goalLabel([])).toBeNull()
  })

  it('форми слів залежать від кольору', () => {
    expect(t.yourMove(true)).toContain('білих')
    expect(t.yourMove(false)).toContain('чорних')
  })

  it('усі теми, які створює генератор, мають український підпис', () => {
    const generated = [
      'mate', 'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'backRankMate', 'winMaterial',
      'hangingPiece', 'fork', 'sacrifice', 'promotion', 'short', 'long', 'endgame', 'middlegame',
    ]
    expect(themeLabels(generated)).toHaveLength(generated.length)
  })
})
