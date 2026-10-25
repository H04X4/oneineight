import { COUNTRY_BY_ID, RUB_PER_PPP, cCity, cName, type Country } from '../data/countries'
import { fmtNum, getIntl, has, t } from '../i18n'
import { clamp } from './random'
import type { EduLevel, Effects, FocusId, Life, LogEntry, Stage, StatKey } from './types'

export const birthCountry = (l: Life): Country => COUNTRY_BY_ID[l.countryId]
export const homeCountry = (l: Life): Country => COUNTRY_BY_ID[l.residenceId]
export const year = (l: Life) => l.birthYear + l.age

export const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

export function addLog(l: Life, e: Omit<LogEntry, 'id' | 'age' | 'year'>) {
  l.log.unshift({ ...e, id: ++l.logSeq, age: l.age, year: year(l) })
  if (l.log.length > 600) l.log.length = 600
  if (e.money && l.age >= 16) ledger(l, e.text, e.money)
}

/** Операция в кошельке: доход (+) или трата (−) */
export function ledger(l: Life, text: string, amount: number) {
  if (!amount || Math.abs(amount) < 1) return
  const short = text.length > 80 ? text.slice(0, 78) + '…' : text
  l.ledger ??= []
  l.ledger.unshift({ id: ++l.logSeq, age: l.age, text: short, amount })
  if (l.ledger.length > 240) l.ledger.length = 240
}

export function applyEffects(l: Life, fx?: Effects) {
  if (!fx) return
  for (const k of ['health', 'happiness', 'knowledge', 'relations'] as StatKey[]) {
    if (fx[k]) l.stats[k] = clamp(l.stats[k] + fx[k]!)
  }
  // До 16 лет деньги — это деньги семьи, а не ваши
  if (fx.money && l.age >= 16) l.wealth += fx.money
}

export function stage(l: Life): Stage {
  if (l.age < 6) return 'baby'
  if (l.retired) return 'retired'
  if (l.uniTrack !== 'none' && l.uniYears > 0) return 'student'
  if (l.inSchool && l.age < 13) return 'child'
  if (l.inSchool) return 'teen'
  if (l.age < 15 && !l.job) return 'child'
  return 'adult'
}

export function placeName(l: Life) {
  const c = homeCountry(l)
  return l.cityIdx < 0 ? t('geo.countryside', { country: cName(c) }) : `${cCity(c, l.cityIdx)}, ${cName(c)}`
}

export const eduName = (e: EduLevel) => t('edu.' + e)

export interface FocusDef {
  id: FocusId
  label: string
  hint: string
}

export const focusDef = (id: FocusId): FocusDef => ({ id, label: t('focus.' + id), hint: t('focus.' + id + '.h') })

export function focusOptions(l: Life): FocusId[] {
  const s = stage(l)
  if (s === 'baby') return []
  if (s === 'child' || s === 'teen') {
    if (l.inSchool) return ['study', 'friends', 'home', 'sport', 'hobby']
    return ['home', 'work', 'friends', 'hobby']
  }
  if (s === 'student') return ['study', 'work', 'friends', 'sport', 'hobby']
  if (s === 'retired') return [l.children.length ? 'grandkids' : 'family', 'health', 'hobby', 'community', 'rest']
  if (!l.job) return ['jobhunt', 'growth', 'family', 'health', 'hobby']
  return ['work', 'balance', 'family', 'health', 'growth', 'hobby']
}

export function defaultFocus(l: Life): FocusId {
  const opts = focusOptions(l)
  if (!opts.length) return 'balance'
  if (opts.includes('balance')) return 'balance'
  if (opts.includes('jobhunt')) return 'jobhunt'
  return opts[Math.floor(Math.random() * opts.length)]
}

export type Currency = 'rub' | 'usd'
let currency: Currency = 'rub'
export const setCurrency = (c: Currency) => {
  currency = c
}
export const getCurrency = () => currency

export function fmtMoney(ppp: number, compact = false) {
  const v = currency === 'rub' ? ppp * RUB_PER_PPP : ppp
  const sign = v < 0 ? '−' : ''
  const a = Math.abs(v)
  if (currency === 'usd') {
    if (compact && a >= 1_000_000) return `${sign}$${fmtNum(a / 1_000_000, 1)}${t('u.million')}`
    if (compact && a >= 10_000) return `${sign}$${fmtNum(Math.round(a / 1000))}${t('u.thousand')}`
    return `${sign}$${fmtNum(a >= 1000 ? Math.round(a / 10) * 10 : Math.round(a))}`
  }
  if (compact && a >= 1_000_000) return `${sign}${fmtNum(a / 1_000_000, 1)} ${t('u.million')} ₽`
  if (compact && a >= 10_000) return `${sign}${fmtNum(Math.round(a / 1000))} ${t('u.thousand')} ₽`
  return `${sign}${fmtNum(a >= 1000 ? Math.round(a / 100) * 100 : Math.round(a))} ₽`
}

export const quintileText = (q: number) => t('q.' + q)

/** «мужем» / «your husband» */
export function partnerRef(l: Life) {
  const p = l.partner
  if (!p) return ''
  const m = p.sex === 'M'
  return t(p.married ? (m ? 'pref.husband' : 'pref.wife') : m ? 'pref.boyfriend' : 'pref.girlfriend')
}

const LAST_FIRST = ['chinese', 'vietnamese', 'japanese', 'korean']
export const firstName = (full: string, set: string) => {
  const parts = full.split(' ')
  return LAST_FIRST.includes(set) ? parts.slice(1).join(' ') || parts[0] : parts[0]
}

export function monthName(i: number) {
  if (has('month.' + i)) return t('month.' + i)
  return new Date(2026, i, 1).toLocaleString(getIntl(), { month: 'long' })
}

export const pct = (x: number, digits = 1) => `${fmtNum(x, digits)}%`
