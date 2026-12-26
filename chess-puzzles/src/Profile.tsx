import { useId, useState } from 'react'
import { NICKNAME_MAX, validateNickname } from './progress'
import { t } from './strings'

interface NicknameFormProps {
  initial?: string
  submitLabel: string
  /** Нік уже перевірено й обрізано по краях. */
  onSubmit: (nickname: string) => void
  secondaryLabel?: string
  onSecondary?: () => void
}

/** Поле ніку з перевіркою. Пароля немає: профіль зберігається лише на пристрої. */
export function NicknameForm({ initial = '', submitLabel, onSubmit, secondaryLabel, onSecondary }: NicknameFormProps) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const inputId = useId()
  const messageId = useId()

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const problem = validateNickname(value)
    if (problem) {
      setError(t.nicknameErrors[problem])
      return
    }
    onSubmit(value.trim())
  }

  return (
    <form className="nick-form" onSubmit={submit} noValidate>
      <label htmlFor={inputId} className="field-label">
        {t.nicknameLabel}
      </label>
      <input
        id={inputId}
        className={error ? 'field field-error' : 'field'}
        value={value}
        maxLength={NICKNAME_MAX + 8}
        autoComplete="nickname"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-invalid={error !== null}
        aria-describedby={messageId}
        onChange={(e) => {
          setValue(e.target.value)
          setError(null)
        }}
      />
      <p id={messageId} className={error ? 'field-message field-message-error' : 'field-message'} role={error ? 'alert' : undefined}>
        {error ?? t.nicknameHint}
      </p>
      <button type="submit" className="primary">
        {submitLabel}
      </button>
      {secondaryLabel && onSecondary && (
        <button type="button" className="quiet" onClick={onSecondary}>
          {secondaryLabel}
        </button>
      )}
    </form>
  )
}

/** Картка профілю на екрані «Прогрес». */
export function ProfileCard({
  nickname,
  onSave,
  onDelete,
}: {
  nickname: string | null
  onSave: (nickname: string) => void
  onDelete: () => void
}) {
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <section className="card profile-card" aria-label={t.profileCardTitle}>
        <NicknameForm
          initial={nickname ?? ''}
          submitLabel={t.saveNickname}
          onSubmit={(nick) => {
            onSave(nick)
            setEditing(false)
          }}
          secondaryLabel={t.cancel}
          onSecondary={() => setEditing(false)}
        />
      </section>
    )
  }

  if (!nickname) {
    return (
      <section className="card profile-card" aria-label={t.profileCardTitle}>
        <strong>{t.profileCardTitle}</strong>
        <p className="muted">{t.profileCardEmpty}</p>
        <button className="primary" onClick={() => setEditing(true)}>
          {t.addNickname}
        </button>
      </section>
    )
  }

  return (
    <section className="card profile-card" aria-label={t.profileCardTitle}>
      <div className="profile-head">
        <span className="avatar" aria-hidden="true">
          {nickname.slice(0, 1).toUpperCase()}
        </span>
        <strong className="profile-name">{nickname}</strong>
      </div>
      <div className="actions">
        <button onClick={() => setEditing(true)}>{t.changeNickname}</button>
        <button className="quiet" onClick={onDelete}>
          {t.deleteProfile}
        </button>
      </div>
      <p className="muted">{t.deleteProfileNote}</p>
    </section>
  )
}
