import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import type { PieceDropHandlerArgs, SquareHandlerArgs } from 'react-chessboard'
import { DARK_SQUARE, LIGHT_SQUARE } from './boardTheme'
import { woodPieces } from './woodPieces'
import { Onboarding } from './Onboarding'
import { BottomNav, LevelsScreen, ProgressScreen } from './Screens'
import type { Screen } from './Screens'
import {
  EMPTY_PROGRESS,
  firstUnsolvedIndex,
  loadProgress,
  markSolved,
  nextIndex,
  saveProgress,
} from './progress'
import type { Progress } from './progress'
import { DEMO_LEVEL, fetchLevels, fetchPuzzles } from './puzzleLoader'
import type { Level } from './puzzleLoader'
import { PuzzleSession } from './puzzleSession'
import { goalLabel, levelLabel, t, themeLabels } from './strings'
import type { Puzzle } from './types'
import './App.css'

const WRONG_VIBRATION = 60
const SOLVED_VIBRATION = [40, 60, 90]

/** Коротка вібрація на телефоні; на пристроях без підтримки нічого не робить. */
function haptic(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern)
  } catch {
    // вібрація необов'язкова
  }
}

type Status = 'loading' | 'your-turn' | 'wrong' | 'solved'
type View = Screen | 'onboarding'

const OPPONENT_DELAY_MS = 500
const WRONG_FLASH_MS = 900
/** Через скільки після розв’язання автоматично відкривається наступна задача. */
const AUTO_NEXT_MS = 2500
/** Палець завжди трохи тремтить: до цієї відстані дотик лишається дотиком, а не стає перетягуванням. */
const DRAG_ACTIVATION_PX = 10

export default function App() {
  const [levels, setLevels] = useState<Level[] | null>(null)

  useEffect(() => {
    let cancelled = false
    fetchLevels().then((found) => {
      if (!cancelled) setLevels(found.length > 0 ? found : [DEMO_LEVEL])
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <main className="app">
      {levels ? <Shell levels={levels} /> : <p className="notice">{t.loading}</p>}
    </main>
  )
}

function Shell({ levels }: { levels: Level[] }) {
  const isDemo = levels.length === 1 && levels[0].id === DEMO_LEVEL.id
  const [progress, setProgress] = useState<Progress>(() => (isDemo ? EMPTY_PROGRESS : loadProgress()))
  const [view, setView] = useState<View>(() =>
    isDemo ? 'play' : progress.onboarded ? 'levels' : 'onboarding',
  )
  const [levelId, setLevelId] = useState(() => {
    const last = progress.lastLevel
    return last && levels.some((l) => l.id === last) ? last : levels[0].id
  })

  useEffect(() => {
    if (!isDemo) saveProgress(progress)
  }, [progress, isDemo])

  const openLevel = (id: string) => {
    setLevelId(id)
    setProgress((p) => ({ ...p, lastLevel: id }))
    setView('play')
  }

  const finishOnboarding = (startLevel: string | null, nickname: string | null) => {
    setProgress((p) => ({
      ...p,
      onboarded: true,
      lastLevel: startLevel ?? p.lastLevel,
      nickname: nickname ?? p.nickname,
    }))
    if (startLevel) {
      setLevelId(startLevel)
      setView('play')
    } else {
      setView('levels')
    }
  }

  const onSolved = useCallback((level: string, puzzleId: string, mistakes: number) => {
    setProgress((p) => markSolved(p, level, puzzleId, mistakes))
  }, [])

  if (view === 'onboarding') {
    return <Onboarding levelIds={levels.map((l) => l.id)} onFinish={finishOnboarding} />
  }

  const level = levels.find((l) => l.id === levelId) ?? levels[0]

  return (
    <>
      {view === 'levels' && (
        <LevelsScreen
          levels={levels}
          progress={progress}
          currentLevelId={levelId}
          onOpen={openLevel}
        />
      )}
      {view === 'progress' && (
        <ProgressScreen
          levels={levels}
          progress={progress}
          onReset={() => setProgress((p) => ({ ...EMPTY_PROGRESS, onboarded: p.onboarded, nickname: p.nickname }))}
          onNickname={(nickname) => setProgress((p) => ({ ...p, nickname }))}
          onRestart={() => {
            setProgress(EMPTY_PROGRESS)
            setLevelId(levels[0].id)
            setView('onboarding')
          }}
        />
      )}
      {view === 'play' && (
        <PlayScreen
          key={level.id}
          level={level}
          isDemo={isDemo}
          solved={progress.solved[level.id]}
          onSolved={onSolved}
          onBack={() => setView('levels')}
        />
      )}
      {!isDemo && <BottomNav current={view} onSelect={setView} />}
    </>
  )
}

interface PlayScreenProps {
  level: Level
  isDemo: boolean
  solved: Record<string, number> | undefined
  onSolved: (levelId: string, puzzleId: string, mistakes: number) => void
  onBack: () => void
}

function PlayScreen({ level, isDemo, solved, onSolved, onBack }: PlayScreenProps) {
  const [puzzles, setPuzzles] = useState<Puzzle[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [index, setIndex] = useState(0)
  // Початкова позиція береться з прогресу лише раз, під час завантаження задач.
  const solvedRef = useRef(solved)
  useEffect(() => {
    solvedRef.current = solved
  }, [solved])

  useEffect(() => {
    let cancelled = false
    fetchPuzzles(level.id)
      .then((loaded) => {
        if (cancelled) return
        setPuzzles(loaded)
        setIndex(
          firstUnsolvedIndex(
            loaded.map((p) => p.id),
            solvedRef.current ?? {},
          ),
        )
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [level.id])

  const puzzle = puzzles?.[index]
  const title = levelLabel(level.id, level.label)

  return (
    <>
      <header className="play-header">
        {!isDemo && (
          <button className="icon-button" onClick={onBack} aria-label={t.backToLevels}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
        )}
        <div>
          <h1>{isDemo ? t.appTitle : title}</h1>
          {puzzle && puzzles && (
            <p className="meta">{t.puzzleMeta(index + 1, puzzles.length, puzzle.rating)}</p>
          )}
        </div>
      </header>

      {isDemo && <p className="notice">{t.demoNotice}</p>}
      {failed && <p className="notice error">{t.loadFailed}</p>}
      {!failed && !puzzles && <p className="notice">{t.loadingPuzzles}</p>}
      {puzzles && puzzles.length === 0 && <p className="notice error">{t.noPuzzles}</p>}

      {puzzle && puzzles && (
        // key змушує React створювати PuzzleView наново для кожної задачі
        <PuzzleView
          key={`${level.id}-${puzzle.id}`}
          puzzle={puzzle}
          onSolved={(mistakes) => onSolved(level.id, puzzle.id, mistakes)}
          onNext={() =>
            setIndex(
              nextIndex(
                puzzles.map((p) => p.id),
                solvedRef.current ?? {},
                index,
              ),
            )
          }
        />
      )}
    </>
  )
}

interface PuzzleViewProps {
  puzzle: Puzzle
  onNext: () => void
  onSolved: (mistakes: number) => void
}

function PuzzleView({ puzzle, onNext, onSolved }: PuzzleViewProps) {
  const [session] = useState(() => new PuzzleSession(puzzle))
  const [fen, setFen] = useState(session.fen)
  const [status, setStatus] = useState<Status>('loading')
  const [mistakes, setMistakes] = useState(0)
  const [hint, setHint] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const timers = useRef<number[]>([])
  const reported = useRef(false)

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms))
  }, [])

  const playOpponent = useCallback(() => {
    session.playOpponentMove()
    setFen(session.fen)
    setStatus(session.isFinished ? 'solved' : 'your-turn')
  }, [session])

  // Одразу після показу позиції ходить суперник.
  useEffect(() => {
    const pending = timers.current
    later(playOpponent, OPPONENT_DELAY_MS)
    return () => pending.forEach(window.clearTimeout)
  }, [later, playOpponent])

  // Розв’язання фіксується в прогресі рівно один раз.
  useEffect(() => {
    if (status === 'solved' && !reported.current) {
      reported.current = true
      onSolved(mistakes)
      later(onNext, AUTO_NEXT_MS)
    }
  }, [status, mistakes, onSolved, onNext, later])

  const canInteract = status === 'your-turn' || status === 'wrong'
  const targets = useMemo(() => (selected ? session.legalTargets(selected) : []), [selected, session])

  /** Спільна логіка ходу для перетягування і для двох дотиків. Повертає true, якщо хід зіграно. */
  const commitMove = useCallback(
    (from: string, to: string): boolean => {
      if (!canInteract) return false

      const result = session.tryPlayerMove(from, to)
      if (result === 'illegal') return false

      if (result === 'wrong') {
        setMistakes((m) => m + 1)
        setStatus('wrong')
        haptic(WRONG_VIBRATION)
        later(() => setStatus('your-turn'), WRONG_FLASH_MS)
        return false // фігура залишається на місці
      }

      setHint(null)
      setFen(session.fen)
      if (result === 'solved') {
        setStatus('solved')
        haptic(SOLVED_VIBRATION)
      } else {
        setStatus('loading')
        later(playOpponent, OPPONENT_DELAY_MS)
      }
      return true
    },
    [session, canInteract, later, playOpponent],
  )

  const onPieceDrop = useCallback(
    ({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean => {
      setSelected(null)
      if (!targetSquare) return false
      return commitMove(sourceSquare, targetSquare)
    },
    [commitMove],
  )

  // Хід у два дотики: спершу фігура, потім клітинка призначення.
  const onSquareClick = useCallback(
    ({ square }: SquareHandlerArgs) => {
      if (!canInteract) return
      if (selected === square) {
        setSelected(null)
        return
      }
      if (selected && targets.includes(square)) {
        setSelected(null)
        commitMove(selected, square)
        return
      }
      setSelected(session.isOwnPiece(square) ? square : null)
    },
    [canInteract, selected, targets, session, commitMove],
  )

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {}
    if (hint) styles[hint] = { boxShadow: 'inset 0 0 0 4px #4fae6a' }
    if (selected) styles[selected] = { backgroundColor: 'rgba(79, 174, 106, 0.55)' }
    for (const square of targets) {
      // Крапка на порожній клітинці, кільце — якщо там фігура, яку можна побити.
      const capture = session.hasPiece(square)
      styles[square] = {
        ...styles[square],
        backgroundImage: capture
          ? 'radial-gradient(circle, transparent 58%, rgba(30, 90, 50, 0.6) 60%, rgba(30, 90, 50, 0.6) 72%, transparent 74%)'
          : 'radial-gradient(circle, rgba(30, 90, 50, 0.6) 22%, transparent 24%)',
      }
    }
    return styles
  }, [hint, selected, targets, session])

  const playerColor = session.playerColor
  const labels = themeLabels(puzzle.themes)
  const goal = goalLabel(puzzle.themes)

  return (
    <>
      <div className={`status status-${status}`} role="status">
        {status === 'loading' && <span className="status-label">{t.opponentMoves}</span>}
        {status === 'your-turn' && (
          <>
            <span className="status-label">{t.yourMove(playerColor === 'w')}</span>{' '}
            {goal && <span className="status-goal">{goal}</span>}
          </>
        )}
        {status === 'wrong' && (
          <>
            <svg className="status-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
            <span className="status-text">
              <span className="status-title">{t.wrongMove}</span>{' '}
              <span className="status-sub">{t.wrongMoveHint}</span>
            </span>
          </>
        )}
        {status === 'solved' && (
          <>
            <svg className="status-icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5 9-10" />
            </svg>
            <span className="status-title">{t.solved}</span>
          </>
        )}
      </div>

      <div className="board">
        <Chessboard
          options={{
            position: fen,
            boardOrientation: playerColor === 'w' ? 'white' : 'black',
            onPieceDrop,
            onSquareClick,
            onPieceDrag: () => setSelected(null),
            allowDragging: canInteract,
            pieces: woodPieces,
            squareStyles,
            lightSquareStyle: LIGHT_SQUARE,
            darkSquareStyle: DARK_SQUARE,
            animationDurationInMs: 250,
            dragActivationDistance: DRAG_ACTIVATION_PX,
          }}
        />
      </div>

      {status === 'solved' && labels.length > 0 && (
        <section className="themes-card">
          <h2 className="themes-title">{t.themesTitle}</h2>
          <ul className="themes" aria-label={t.themesTitle}>
            {labels.map((label) => (
              <li key={label}>{label}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="actions">
        {status !== 'solved' && (
          <button onClick={() => setHint(session.hintSquare())} disabled={!canInteract}>
            {t.hint}
          </button>
        )}
        <button
          onClick={onNext}
          className={status === 'solved' ? 'primary auto-next' : 'quiet'}
          style={status === 'solved' ? ({ '--auto-next-ms': `${AUTO_NEXT_MS}ms` } as React.CSSProperties) : undefined}
        >
          {status === 'solved' ? t.next : t.skip}
        </button>
      </div>

      <p className="mistakes">{t.mistakes(mistakes)}</p>
    </>
  )
}
