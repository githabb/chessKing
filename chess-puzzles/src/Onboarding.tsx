import { useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { DARK_SQUARE, LIGHT_SQUARE } from './boardTheme'
import { woodPieces } from './woodPieces'
import coverImage from './assets/cover.jpg?inline'
import { NicknameForm } from './Profile'
import { t } from './strings'

interface OnboardingProps {
  /** Скільки рівнів доступно: вибір «наскільки добре граєте» відображається на них. */
  levelIds: readonly string[]
  /** Кінець онбордингу: id стартового рівня або null, якщо його пропустили. */
  onFinish: (levelId: string | null, nickname: string | null) => void
}

const SHOWCASE_FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'
const DEFAULT_CHOICE = 1

function Dots({ active }: { active: number }) {
  return (
    <div className="dots" aria-hidden="true">
      {[1, 2, 3].map((n) => (
        <span key={n} className={n === active ? 'dot dot-active' : 'dot'} />
      ))}
    </div>
  )
}

export function Onboarding({ levelIds, onFinish }: OnboardingProps) {
  const [step, setStep] = useState(0)
  const [choice, setChoice] = useState(DEFAULT_CHOICE)

  const chosenLevel = levelIds[Math.min(choice, levelIds.length - 1)] ?? null

  return (
    <section className="onboarding" aria-label={step === 0 ? t.appTitle : t.step(step)}>
      {step > 0 && (
        <div className="onboarding-top">
          <span className="muted">{step === 4 ? t.profileOptional : t.step(step)}</span>
          {step < 3 && (
            <button className="quiet small" onClick={() => onFinish(null, null)}>
              {t.skip2}
            </button>
          )}
        </div>
      )}

      {step === 0 && (
        <div className="cover">
          <div className="cover-photo" role="img" aria-label="" style={{ backgroundImage: `url(${coverImage})` }} />
          <div className="cover-text">
            <h1>{t.appTitle}</h1>
            <p>{t.coverTagline}</p>
          </div>
        </div>
      )}

      {step === 1 && (
        <>
          <div className="board">
            <Chessboard
              options={{
                position: SHOWCASE_FEN,
                allowDragging: false,
                pieces: woodPieces,
                lightSquareStyle: LIGHT_SQUARE,
                darkSquareStyle: DARK_SQUARE,
              }}
            />
          </div>
          <div className="onboarding-text">
            <h1>{t.appTitle}</h1>
            <p>{t.welcomeLead}</p>
          </div>
          <ul className="points">
            {t.welcomePoints.map((point) => (
              <li key={point}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12l5 5 9-10" />
                </svg>
                {point}
              </li>
            ))}
          </ul>
        </>
      )}

      {step === 2 && (
        <>
          <div className="onboarding-text">
            <h1>{t.levelQuestion}</h1>
            <p>{t.levelHint}</p>
          </div>
          <div className="choices">
            {t.skillChoices.map((item, i) => (
              <button
                key={item.title}
                aria-pressed={choice === i}
                className={choice === i ? 'choice choice-active' : 'choice'}
                onClick={() => setChoice(i)}
              >
                <span className="choice-text">
                  <span className="choice-title">{item.title}</span>
                  <span className="choice-desc">{item.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <div className="status status-example">
            <span className="status-label">{t.tipExampleLabel}</span>
            <span className="status-goal">{t.tipExampleGoal}</span>
          </div>
          <div className="tip">
            <h2>{t.tipTitle}</h2>
            <p>{t.tipText}</p>
          </div>
        </>
      )}

      {step === 4 && (
        <>
          <div className="onboarding-text">
            <h1>{t.profileTitle}</h1>
            <p>{t.profileLead}</p>
          </div>
          <NicknameForm
            submitLabel={t.createProfile}
            onSubmit={(nick) => onFinish(chosenLevel, nick)}
            secondaryLabel={t.playWithoutProfile}
            onSecondary={() => onFinish(chosenLevel, null)}
          />
        </>
      )}

      <div className="onboarding-bottom">
        {step > 0 && step < 4 && <Dots active={step} />}
        {step === 0 && (
          <button className="primary" onClick={() => setStep(1)}>
            {t.start}
          </button>
        )}
        {step === 1 && (
          <button className="primary" onClick={() => setStep(2)}>
            {t.next2}
          </button>
        )}
        {step === 2 && (
          <>
            <button className="primary" onClick={() => setStep(3)}>
              {t.next2}
            </button>
            <button className="quiet" onClick={() => setStep(1)}>
              {t.back}
            </button>
          </>
        )}
        {step === 3 && (
          <button className="primary" onClick={() => setStep(4)}>
            {t.next2}
          </button>
        )}
      </div>
    </section>
  )
}
