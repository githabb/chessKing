import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  balance,
  checkNode,
  detectThemes,
  estimateRating,
  findDepth,
  generatedLevelFor,
  isBackRankMate,
  isFork,
  positionKey,
  puzzleId,
  solve,
  verify,
} from './puzzlegen.mjs'
import { UciEngine, parseInfo, scoreValue } from './uci.mjs'

const line = (score, pv = ['e2e4']) => ({ score, pv, depth: 12, multipv: 1 })

describe('parseInfo / scoreValue', () => {
  it('разбирает оценку в сотых пешки и мат', () => {
    expect(
      parseInfo('info depth 10 seldepth 12 multipv 2 score cp -34 nodes 1 nps 1 time 1 pv e2e4 e7e5'),
    ).toMatchObject({ depth: 10, multipv: 2, score: { cp: -34 }, pv: ['e2e4', 'e7e5'] })
    expect(parseInfo('info depth 5 multipv 1 score mate 2 nodes 1 pv a1a2')).toMatchObject({
      score: { mate: 2 },
    })
  })

  it('пропускает промежуточные оценки и служебные строки', () => {
    expect(parseInfo('info depth 5 multipv 1 score cp 10 lowerbound nodes 1 pv a1a2')).toBeNull()
    expect(parseInfo('info string NNUE evaluation')).toBeNull()
    expect(parseInfo('bestmove e2e4')).toBeNull()
  })

  it('быстрый мат ценится выше медленного, любой мат выше материала', () => {
    expect(scoreValue({ mate: 1 })).toBeGreaterThan(scoreValue({ mate: 3 }))
    expect(scoreValue({ mate: 5 })).toBeGreaterThan(scoreValue({ cp: 3000 }))
    expect(scoreValue({ mate: -1 })).toBeLessThan(scoreValue({ cp: -3000 }))
  })
})

describe('checkNode', () => {
  it('отклоняет единственный легальный ход', () => {
    expect(checkNode([line({ mate: 1 })])).toBeNull()
  })

  it('мат в 1 принимается без проверки уникальности', () => {
    expect(checkNode([line({ mate: 1 }), line({ mate: 1 })], { first: true })).toEqual({
      kind: 'mate',
      n: 1,
    })
  })

  it('мат в 2 принимается, если другого мата нет (побочный выигрыш материала допустим)', () => {
    expect(checkNode([line({ mate: 2 }), line({ cp: 150 })], { first: true })).toEqual({
      kind: 'mate',
      n: 2,
    })
    expect(checkNode([line({ mate: 2 }), line({ cp: 450 })], { first: true })).toEqual({
      kind: 'mate',
      n: 2,
    })
    expect(checkNode([line({ mate: 2 }), line({ mate: 3 })], { first: true })).toBeNull()
  })

  it('слишком длинный мат в начале задачи отклоняется', () => {
    expect(checkNode([line({ mate: 5 }), line({ cp: 0 })], { first: true })).toBeNull()
  })

  it('выигрыш материала требует порога и «единственного хода»', () => {
    expect(checkNode([line({ cp: 500 }), line({ cp: 0 })], { first: true })).toEqual({
      kind: 'material',
    })
    expect(checkNode([line({ cp: 250 }), line({ cp: -100 })], { first: true })).toBeNull()
    expect(checkNode([line({ cp: 500 }), line({ cp: 400 })], { first: true })).toBeNull()
    expect(checkNode([line({ cp: 900 }), line({ cp: 300 })], { first: true })).toBeNull()
  })

  it('мат против нас и мат у альтернативы отклоняются', () => {
    expect(checkNode([line({ mate: -2 }), line({ cp: 0 })])).toBeNull()
    expect(checkNode([line({ cp: 600 }), line({ mate: 3 })])).toBeNull()
  })

  it('альтернатива с матом против нас — это нормальная «единственность»', () => {
    expect(checkNode([line({ cp: 600 }), line({ mate: -2 })], { first: true })).toEqual({
      kind: 'material',
    })
  })
})

describe('вилки и темы', () => {
  const forkFen = 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1'

  it('Nc7+ — вилка на короля и ладью', () => {
    expect(isFork(forkFen, 'd5c7')).toBe(true)
  })

  it('ход без двойной атаки — не вилка', () => {
    expect(isFork(forkFen, 'd5b4')).toBe(false)
    expect(isFork(forkFen, 'e1e2')).toBe(false)
  })

  it('мат ладьёй по последней горизонтали', () => {
    expect(isBackRankMate('6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', 'e1e8')).toBe(true)
  })

  it('мат ферзём не по горизонтали короля — не «последняя горизонталь»', () => {
    expect(isBackRankMate('6k1/5ppp/8/8/8/8/8/K3Q3 w - - 0 1', 'e1e8')).toBe(true)
    // Qg7# при поддержке короля: король на 8-й горизонтали, но ферзь ставит мат с 7-й
    expect(isBackRankMate('7k/8/5K2/8/8/8/8/6Q1 w - - 0 1', 'g1g7')).toBe(false)
  })

  it('темы мата', () => {
    const themes = detectThemes({
      p1Fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
      moves: ['e1e8'],
      kind: 'mate',
      solverMoves: 1,
      sacrifice: false,
    })
    expect(themes).toEqual(
      expect.arrayContaining(['mate', 'mateIn1', 'backRankMate', 'short', 'endgame']),
    )
    expect(themes).not.toContain('winMaterial')
    expect(themes).not.toContain('middlegame')
  })
})

describe('estimateRating', () => {
  const base = { kind: 'mate', solverMoves: 1, foundDepth: 2, quietFirst: false, sacrifice: false, pieces: 12 }

  it('мат в 1 — рейтинг новичка', () => {
    const r = estimateRating(base)
    expect(r).toBeGreaterThanOrEqual(400)
    expect(r).toBeLessThan(800)
  })

  it('растёт с длиной, глубиной, тихим ходом и жертвой', () => {
    const r1 = estimateRating(base)
    expect(estimateRating({ ...base, solverMoves: 2 })).toBeGreaterThan(r1)
    expect(estimateRating({ ...base, solverMoves: 4 })).toBeGreaterThan(
      estimateRating({ ...base, solverMoves: 3 }),
    )
    expect(estimateRating({ ...base, foundDepth: 8 })).toBeGreaterThan(r1)
    expect(estimateRating({ ...base, quietFirst: true })).toBeGreaterThan(r1)
    expect(estimateRating({ ...base, sacrifice: true })).toBeGreaterThan(r1)
  })

  it('не выходит за границы', () => {
    const high = estimateRating({
      kind: 'material',
      solverMoves: 3,
      foundDepth: 12,
      quietFirst: true,
      sacrifice: true,
      pieces: 32,
    })
    expect(high).toBeLessThanOrEqual(2600)
    expect(estimateRating({ ...base, pieces: 2 })).toBeGreaterThanOrEqual(400)
  })
})

describe('уровни сгенерированных задач', () => {
  it.each([
    [450, 'beginner'],
    [799, 'beginner'],
    [800, 'intermediate'],
    [1299, 'intermediate'],
    [1300, 'advanced'],
    [1699, 'advanced'],
    [1700, 'expert'],
    [2600, 'expert'],
  ])('рейтинг %i → %s', (rating, id) => {
    expect(generatedLevelFor(rating).id).toBe(id)
  })

  it('мат в 4 хода попадает в «Експерт», мат в 1 — в «Новачок»', () => {
    const base = { foundDepth: 2, quietFirst: false, sacrifice: false, pieces: 12 }
    expect(generatedLevelFor(estimateRating({ ...base, kind: 'mate', solverMoves: 4 })).id).toBe('expert')
    expect(generatedLevelFor(estimateRating({ ...base, kind: 'mate', solverMoves: 1 })).id).toBe('beginner')
  })
})

describe('идентификаторы и ключи', () => {
  it('id детерминирован и зависит от ходов', () => {
    const fen = new Chess().fen()
    expect(puzzleId(fen, ['e2e4', 'e7e5'])).toBe(puzzleId(fen, ['e2e4', 'e7e5']))
    expect(puzzleId(fen, ['e2e4', 'e7e5'])).not.toBe(puzzleId(fen, ['d2d4', 'd7d5']))
    expect(puzzleId(fen, ['e2e4'])).toMatch(/^g[0-9a-z]{7}$/)
  })

  it('ключ позиции игнорирует счётчики ходов', () => {
    expect(positionKey('8/8/8/8/8/8/8/K6k w - - 5 40')).toBe(positionKey('8/8/8/8/8/8/8/K6k w - - 0 1'))
    expect(positionKey('8/8/8/8/8/8/8/K6k w - - 0 1')).not.toBe(positionKey('8/8/8/8/8/8/8/K6k b - - 0 1'))
  })

  it('balance считает материал с точки зрения стороны', () => {
    const g = new Chess('4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1')
    expect(balance(g, 'w')).toBe(-4)
    expect(balance(g, 'b')).toBe(4)
  })
})

describe('solve / verify / findDepth с настоящим Stockfish', () => {
  let engine
  beforeAll(async () => {
    engine = await UciEngine.start()
  }, 30000)
  afterAll(async () => {
    await engine?.quit()
  })

  it('находит мат в 1 по последней горизонтали', async () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1'
    const result = await solve(engine, fen)
    expect(result).toMatchObject({ kind: 'mate', solverMoves: 1, moves: ['e1e8'] })
    expect(await verify(engine, fen, result.moves)).toBe(true)
  }, 30000)

  it('находит выигрыш незащищённого ферзя за один ход', async () => {
    const fen = '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1'
    const result = await solve(engine, fen)
    expect(result).toMatchObject({ kind: 'material', solverMoves: 1, moves: ['d1d5'] })
    expect(await verify(engine, fen, result.moves)).toBe(true)
  }, 30000)

  it('отклоняет позицию, где задачи нет (начальная)', async () => {
    expect(await solve(engine, new Chess().fen())).toBeNull()
  }, 30000)

  it('verify отвергает неверное решение', async () => {
    expect(await verify(engine, '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', ['e1e2'])).toBe(false)
  }, 30000)

  it('очевидный ход находится на малой глубине', async () => {
    const depth = await findDepth(engine, '4k3/8/8/3q4/8/8/8/3RK3 w - - 0 1', 'd1d5')
    expect(depth).toBeLessThanOrEqual(3)
  }, 30000)
})
