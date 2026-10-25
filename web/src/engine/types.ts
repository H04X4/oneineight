export type Sex = 'M' | 'F'
export type StatKey = 'health' | 'happiness' | 'knowledge' | 'relations'
export type Stats = Record<StatKey, number>
export type Effects = Partial<Stats> & { money?: number }

export type EduLevel = 'none' | 'primary' | 'secondary' | 'high' | 'college' | 'university' | 'master'

export type Stage = 'baby' | 'child' | 'teen' | 'student' | 'adult' | 'retired'

export type FocusId =
  | 'study' | 'friends' | 'home' | 'sport' | 'hobby'
  | 'work' | 'balance' | 'family' | 'health' | 'growth'
  | 'jobhunt' | 'rest' | 'community' | 'grandkids'

export interface Person {
  name: string
  sex: Sex
  age: number
  alive: boolean
  job?: string
  bond: number // 0..100
  /** если это персонаж другого игрока */
  lifeId?: string
  player?: string
  photo?: string
}

export interface LedgerEntry {
  id: number
  age: number
  text: string
  amount: number
}

export interface Child {
  name: string
  sex: Sex
  birthYear: number
  alive: boolean
  married?: boolean
}

export interface Job {
  id: string
  tier: number
  mult: number
  informal: boolean
  years: number
  level: number // 0 — обычный, 1 — старший, 2 — руководитель
}

export interface LogEntry {
  id: number
  age: number
  year: number
  text: string
  fact?: string
  tone?: 'good' | 'bad' | 'neutral' | 'milestone' | 'decision'
  money?: number
  starred?: boolean
}

export interface Peer {
  name: string
  sex: Sex
  countryId: string
  quintile: number
  rural: boolean
  deathAge: number
  schoolYears: number
  marryAge: number | null
  kids: number
  workKind: string
  migrated: boolean
}

export interface Reflection {
  age: number
  question: string
  answer: string
}

/** Что произойдёт в течение года; at — доля года (0..1) */
export type PlanItem =
  | { at: number; kind: 'event'; id: string }
  | { at: number; kind: 'log'; entry: Omit<LogEntry, 'id' | 'age' | 'year'>; effects?: Effects }
  | { at: number; kind: 'choice'; id: string }
  | { at: number; kind: 'reflect' }
  | { at: number; kind: 'death' }

export interface YearRecord {
  age: number
  happiness: number
  health: number
}

export interface Life {
  version: number
  id: string
  name: string
  first: string
  last: string
  nameSet: string
  sex: Sex
  birthYear: number
  birthMonth: number
  countryId: string
  /** страна, где человек живёт сейчас */
  residenceId: string
  rural: boolean
  /** индекс города в списке страны проживания; -1 — село */
  cityIdx: number
  quintile: number // 1..5
  religion: string
  firstChild: boolean
  temperament?: string
  talent: string
  hobby?: string
  hobbyLevel: number
  smoker: boolean

  age: number
  stats: Stats
  baseHazard: number // калибровка Гомперца
  expectancy: number

  edu: EduLevel
  inSchool: boolean
  schoolDropout: boolean
  uniTrack: 'none' | 'university' | 'college'
  uniYears: number
  job?: Job
  unemployedYears: number
  retired: boolean

  wealth: number // $ ППС
  income: number // $ ППС за год
  ownsHome: boolean
  homeValue: number

  mother: Person
  father: Person
  siblings: Person[]
  partner?: Person & { married: boolean; years: number }
  exPartners: number
  children: Child[]
  friends: number // 0..100

  illness?: { name: string; severity: number }
  chronic: string[]
  migratedTo?: string

  focus: FocusId
  autoFocus: boolean
  flags: Record<string, number | boolean | string>

  log: LogEntry[]
  logSeq: number
  ledger?: LedgerEntry[]
  years: YearRecord[]
  reflections: Reflection[]
  peers: Peer[]

  plan: PlanItem[]
  yearFrac: number

  dead: boolean
  deathCause?: string
  deathAge?: number
  epitaph?: string
  lastWords?: string
}

export interface ChoiceOption {
  label: string
  hint?: string
  effects?: Effects
  /** вес для авто-режима */
  w?: number
  apply?: (life: Life) => void
  /** короткое описание последствия в летопись */
  result?: string | ((life: Life) => string)
}

export interface ChoiceDef {
  id: string
  kind: 'big' | 'small'
  title: string | ((l: Life) => string)
  text: string | ((l: Life) => string)
  fact?: string
  options: (l: Life) => ChoiceOption[]
}
