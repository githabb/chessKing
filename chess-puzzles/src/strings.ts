/** Усі тексти інтерфейсу в одному місці: так легко перекласти чи змінити формулювання. */

export const t = {
  appTitle: 'Шахові задачі',
  loading: 'Завантаження…',
  loadingPuzzles: 'Завантаження задач…',
  levelsAria: 'Рівень складності',
  demoNotice:
    'Показано 3 демо-задачі. Щоб додати більше, згенеруйте набір задач (див. README).',
  loadFailed: 'Не вдалося завантажити задачі цього рівня.',
  noPuzzles: 'У цьому рівні немає відповідних задач.',
  puzzleMeta: (n: number, total: number, rating: number) =>
    `Задача ${n} з ${total} · рейтинг ${rating}`,
  opponentMoves: 'Хід суперника…',
  yourMove: (white: boolean) => `Ваш хід — грайте за ${white ? 'білих' : 'чорних'}`,
  wrongMove: 'Не той хід',
  wrongMoveHint: 'Фігура повернулась на місце. Мета та сама. Спробуйте ще раз.',
  solved: 'Задачу розв’язано!',
  hint: 'Підказка',
  skip: 'Пропустити',
  next: 'Наступна задача',
  mistakes: (n: number) => `Помилок: ${n}`,
  themesTitle: 'Теми задачі',

  // Навігація
  navAria: 'Головне меню',
  navLevels: 'Рівні',
  navPuzzles: 'Задачі',
  navProgress: 'Прогрес',
  backToLevels: 'Назад до рівнів',

  // Онбординг
  step: (n: number) => `Крок ${n} з 3`,
  skip2: 'Пропустити',
  coverTagline: 'Від новачка до експерта',
  welcomeLead:
    'Від новачка до експерта. Розв’язуйте задачі на дошці й одразу бачте, чому хід правильний.',
  welcomePoints: [
    'Без реєстрації та лімітів',
    'Чотири рівні складності',
    'Помилка — не кінець: спробуйте ще раз',
  ],
  start: 'Почати',
  levelQuestion: 'Як добре ви граєте?',
  levelHint: 'Підберемо стартовий рівень. Змінити його можна будь-коли.',
  skillChoices: [
    { title: 'Тільки вчуся', desc: 'Знаю, як ходять фігури' },
    { title: 'Знаю правила', desc: 'Інколи граю, бачу прості тактики' },
    { title: 'Граю регулярно', desc: 'Рахую варіанти на 2–3 ходи' },
    { title: 'Досвідчений гравець', desc: 'Хочу складні комбінації' },
  ],
  next2: 'Далі',
  back: 'Назад',
  tipTitle: 'Мета завжди зверху',
  tipText:
    'Тут потрібно поставити мат за один хід. Потягніть фігуру на потрібну клітинку. Застрягли — натисніть «Підказка».',
  tipExampleLabel: 'Ваш хід — грайте за білих',
  tipExampleGoal: 'Мат у 1 хід',
  startPlaying: 'Зрозуміло, грати',

  // Ваш шлях
  pathTitle: 'Ваш шлях',
  pathSub: 'Від новачка до експерта. Без реєстрації та лімітів.',
  continue: 'Продовжити',
  continueAt: (level: string, n: number) => `${level} · задача ${n}`,
  levelProgress: (done: number, total: number) => `${done} з ${total} задач`,
  rangeBelow: (max: number) => `до ${max}`,
  rangeAbove: (min: number) => `від ${min}`,
  rangeBetween: (min: number, max: number) => `${min}–${max}`,

  // Прогрес
  progressTitle: 'Прогрес',
  storedHere: 'Зберігається на цьому пристрої.',
  solvedLabel: 'Розв’язано',
  firstTryLabel: 'З першої спроби',
  byLevel: 'За рівнями',
  resetProgress: 'Скинути прогрес',
  resetAsk: 'Скинути весь прогрес? Цю дію не можна скасувати.',
  resetYes: 'Так, скинути',
  resetNo: 'Скасувати',
  showIntro: 'Показати вступ ще раз',

  // Профіль (лише на цьому пристрої)
  profileOptional: 'Необов’язково',
  profileTitle: 'Як вас називати?',
  profileLead: 'Нік буде видно в застосунку. Профіль зберігається лише на цьому пристрої: пароля немає, на інший телефон він не перенесеться.',
  nicknameLabel: 'Ваш нік',
  nicknameHint: 'Від 2 до 16 символів: літери, цифри, «_» або «-».',
  nicknameErrors: {
    short: 'Нік закороткий: потрібно хоча б 2 символи.',
    long: 'Нік задовгий: не більше 16 символів.',
    chars: 'Приберіть пробіли й зайві знаки: можна літери, цифри, «_» і «-».',
  },
  createProfile: 'Створити профіль',
  playWithoutProfile: 'Грати без профілю',
  saveNickname: 'Зберегти',
  cancel: 'Скасувати',
  hello: (nick: string) => `Привіт, ${nick}!`,
  profileCardTitle: 'Профіль',
  profileCardEmpty: 'Додайте нік, щоб застосунок звертався до вас на ім’я. Прогрес і так зберігається на цьому пристрої.',
  addNickname: 'Створити профіль',
  changeNickname: 'Змінити нік',
  deleteProfile: 'Видалити профіль',
  deleteProfileNote: 'Видалення профілю прибирає лише нік. Прогрес залишається.',
} as const

const LEVELS: Record<string, string> = {
  demo: 'Демо',
  beginner: 'Новачок',
  intermediate: 'Аматор',
  advanced: 'Просунутий',
  expert: 'Експерт',
}

const THEMES: Record<string, string> = {
  mate: 'Мат',
  mateIn1: 'Мат в 1 хід',
  mateIn2: 'Мат у 2 ходи',
  mateIn3: 'Мат у 3 ходи',
  mateIn4: 'Мат у 4 ходи',
  backRankMate: 'Мат по останній горизонталі',
  winMaterial: 'Виграш матеріалу',
  hangingPiece: 'Незахищена фігура',
  fork: 'Виделка',
  sacrifice: 'Жертва',
  promotion: 'Перетворення пішака',
  short: 'Коротка задача',
  long: 'Довга задача',
  endgame: 'Ендшпіль',
  middlegame: 'Мітельшпіль',
}

/** Мета задачі, якщо вона називається прямо («Мат у 2 ходи»); інакше null. */
export function goalLabel(themes: readonly string[]): string | null {
  const id = themes.find((theme) => /^mateIn[1-9]$/.test(theme))
  return id ? THEMES[id] : null
}

/** Назва рівня за його id; якщо id невідомий — назва з файлу. */
export function levelLabel(id: string, fallback: string): string {
  return LEVELS[id] ?? fallback
}

/** Підписи тем; невідомі теми (наприклад, з бази Lichess) просто пропускаються. */
export function themeLabels(themes: readonly string[]): string[] {
  return themes.flatMap((id) => (THEMES[id] ? [THEMES[id]] : []))
}
