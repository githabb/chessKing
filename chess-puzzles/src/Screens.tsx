import { useState } from 'react'
import type { Level } from './puzzleLoader'
import { solvedCount, firstTryPercent, totalSolved } from './progress'
import type { Progress } from './progress'
import { ProfileCard } from './Profile'
import { levelLabel, t } from './strings'

export type Screen = 'levels' | 'play' | 'progress'

function rangeLabel(level: Level): string {
  if (level.max === null) return t.rangeAbove(level.min)
  if (level.min === 0) return t.rangeBelow(level.max)
  return t.rangeBetween(level.min, level.max)
}

function Pips({ filled, total }: { filled: number; total: number }) {
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < filled ? 'pip pip-on' : 'pip'} />
      ))}
    </span>
  )
}

function Bar({ value }: { value: number }) {
  return (
    <span className="bar" aria-hidden="true">
      <span className="bar-fill" style={{ width: `${Math.round(value * 100)}%` }} />
    </span>
  )
}

interface LevelsScreenProps {
  levels: Level[]
  progress: Progress
  currentLevelId: string
  onOpen: (levelId: string) => void
}

export function LevelsScreen({ levels, progress, currentLevelId, onOpen }: LevelsScreenProps) {
  const current = levels.find((l) => l.id === currentLevelId) ?? levels[0]
  const done = solvedCount(progress, current.id)
  const position = Math.min(done + 1, current.count)

  return (
    <>
      <header>
        <h1>{t.pathTitle}</h1>
        <p className="muted">{progress.nickname ? t.hello(progress.nickname) : t.pathSub}</p>
      </header>

      <section className="card continue">
        <span className="muted">{t.continue}</span>
        <strong className="continue-title">
          {t.continueAt(levelLabel(current.id, current.label), position)}
        </strong>
        <button className="primary" onClick={() => onOpen(current.id)}>
          {t.continue}
        </button>
      </section>

      <div className="level-list">
        {levels.map((level, i) => {
          const solved = solvedCount(progress, level.id)
          return (
            <button
              key={level.id}
              className={level.id === current.id ? 'level-card level-card-current' : 'level-card'}
              onClick={() => onOpen(level.id)}
            >
              <span className="level-head">
                <span className="level-name">
                  <Pips filled={i + 1} total={levels.length} />
                  {levelLabel(level.id, level.label)}
                </span>
                <span className="muted">{rangeLabel(level)}</span>
              </span>
              <Bar value={level.count > 0 ? solved / level.count : 0} />
              <span className="muted">{t.levelProgress(solved, level.count)}</span>
            </button>
          )
        })}
      </div>
    </>
  )
}

interface ProgressScreenProps {
  levels: Level[]
  progress: Progress
  onReset: () => void
  /** Зберегти або видалити (null) нік профілю. */
  onNickname: (nickname: string | null) => void
  /** Повністю обнуляє застосунок і показує онбординг з першого кроку. */
  onRestart: () => void
}

export function ProgressScreen({ levels, progress, onReset, onNickname, onRestart }: ProgressScreenProps) {
  const [confirming, setConfirming] = useState(false)
  const percent = firstTryPercent(progress)

  return (
    <>
      <header>
        <h1>{t.progressTitle}</h1>
        <p className="muted">{t.storedHere}</p>
      </header>

      <ProfileCard nickname={progress.nickname} onSave={onNickname} onDelete={() => onNickname(null)} />

      <div className="stats">
        <div className="card">
          <span className="muted">{t.solvedLabel}</span>
          <strong className="stat-value">{totalSolved(progress)}</strong>
        </div>
        <div className="card">
          <span className="muted">{t.firstTryLabel}</span>
          <strong className="stat-value">{percent === null ? '—' : `${percent}%`}</strong>
        </div>
      </div>

      <section className="by-level">
        <h2>{t.byLevel}</h2>
        <div className="card by-level-card">
          {levels.map((level) => {
            const solved = solvedCount(progress, level.id)
            return (
              <div key={level.id} className="by-level-row">
                <span className="by-level-head">
                  <strong>{levelLabel(level.id, level.label)}</strong>
                  <span className="muted">
                    {solved} з {level.count}
                  </span>
                </span>
                <Bar value={level.count > 0 ? solved / level.count : 0} />
              </div>
            )
          })}
        </div>
      </section>

      {confirming ? (
        <div className="card confirm" role="alertdialog" aria-label={t.resetAsk}>
          <p>{t.resetAsk}</p>
          <div className="actions">
            <button
              className="danger"
              onClick={() => {
                onReset()
                setConfirming(false)
              }}
            >
              {t.resetYes}
            </button>
            <button onClick={() => setConfirming(false)}>{t.resetNo}</button>
          </div>
        </div>
      ) : (
        <button className="quiet" onClick={() => setConfirming(true)}>
          {t.resetProgress}
        </button>
      )}
      <button className="quiet" onClick={onRestart}>
        {t.showIntro}
      </button>
    </>
  )
}

interface BottomNavProps {
  current: Screen
  onSelect: (screen: Screen) => void
}

const NAV_ICONS: Record<Screen, string> = {
  levels: 'M4 6h16M4 12h16M4 18h10',
  play: 'M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 12h16M12 4v16',
  progress: 'M5 20V11M12 20V4M19 20v-6',
}

export function BottomNav({ current, onSelect }: BottomNavProps) {
  const items: { screen: Screen; label: string }[] = [
    { screen: 'levels', label: t.navLevels },
    { screen: 'play', label: t.navPuzzles },
    { screen: 'progress', label: t.navProgress },
  ]
  return (
    <nav className="bottom-nav" aria-label={t.navAria}>
      <div className="bottom-nav-inner">
        {items.map(({ screen, label }) => (
          <button
            key={screen}
            className={screen === current ? 'nav-item nav-item-active' : 'nav-item'}
            aria-current={screen === current ? 'page' : undefined}
            onClick={() => onSelect(screen)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={NAV_ICONS[screen]} />
            </svg>
            {label}
          </button>
        ))}
      </div>
    </nav>
  )
}
