import { COUNTRIES, COUNTRY_BY_ID, cCity, cIn, cName, religionKey, type Country } from '../data/countries'
import { familyName, joinName, pickFirst, pickName } from '../data/names'
import { dur, fmtNum, t, years, lc } from '../i18n'
import { CHOICES, autoPick, breakUp, childName, chooseOption, homePrice, pickIllness, prepareLove } from './choices'
import { addLog, applyEffects, birthCountry, cap, defaultFocus, eduName, firstName, focusOptions, homeCountry, ledger, monthName, placeName, quintileText, stage, year } from './core'
import { fireEvent, rollEvents } from './events'
import { jobIncome, jobTitle } from './jobs'
import { baseQ, calibrate, sampleDeathAge, survivalCurve } from './mortality'
import { chance, clamp, int, normal, pick, pickWeighted } from './random'
import type { Effects, FocusId, Life, Peer, Person, PlanItem, Sex } from './types'

export const SAVE_VERSION = 3

const sexIdx = (s: Sex) => (s === 'M' ? 0 : 1)

const PARENT_JOBS: string[][] = [
  [],
  ['farm', 'laborer', 'vendor', 'domestic', 'none'],
  ['factory', 'driver', 'builder', 'shop', 'farmer'],
  ['electrician', 'office', 'nurse', 'cook', 'mechanic'],
  ['teacher', 'accountant', 'engineer', 'police', 'shopowner'],
  ['doctor', 'engineer', 'lawyer', 'business', 'manager'],
]

export const REFLECT_AGES = [5, 15, 30, 50, 70]

function makePerson(name: string, sex: Sex, age: number, job?: string): Person {
  return { name, sex, age, alive: true, job, bond: 70 }
}

const tfr = (c: Country) => 1.3 + c.u5 * 0.035

function makePeer(): Peer {
  const c = pickWeighted(COUNTRIES, (x) => x.births)
  const sex: Sex = chance(0.512) ? 'M' : 'F'
  const q = int(1, 5)
  const school = clamp(Math.round(normal(c.school + (q - 3) * 1.2, 3)), 0, 20)
  const married = chance(0.85)
  return {
    name: pickName(c.names, sex, Math.random).full,
    sex,
    countryId: c.id,
    quintile: q,
    rural: !chance(c.urban / 100),
    deathAge: sampleDeathAge(c.u5, c.le[sexIdx(sex)]),
    schoolYears: school,
    marryAge: married ? clamp(Math.round(normal(c.childMarriage > 20 && sex === 'F' ? 19 : 26, 4)), 14, 45) : null,
    kids: married ? Math.max(0, Math.round(normal(Math.max(0.3, tfr(c) - 0.2), 1.2))) : 0,
    workKind: school >= 16 ? pick(['teacher', 'engineer', 'doctor', 'accountant', 'dev']) : school >= 11 ? pick(['office', 'driver', 'shop', 'nurse', 'electrician']) : pick(['farm', 'laborer', 'vendor', 'tailor', 'builder']),
    migrated: chance(c.gdp < 15000 ? 0.06 : 0.02),
  }
}

export function peerStatus(p: Peer, age: number): string {
  if (age > p.deathAge) return t(p.sex === 'F' ? 'peer.dead_f' : 'peer.dead_m', { age: years(p.deathAge), n: p.deathAge })
  const c = COUNTRY_BY_ID[p.countryId]
  if (age < 3) return t('peer.baby')
  if (age < 6) return t(c.gdp > 8000 ? 'peer.kinder' : 'peer.home')
  if (age < 6 + Math.min(p.schoolYears, 12)) return t('peer.school')
  if (age < 15) return t(c.gdp < 8000 ? 'peer.childWork' : 'peer.helps')
  if (p.schoolYears >= 15 && age < 23) return t('peer.uni')
  const parts: string[] = []
  if (age >= 65 && c.gdp > 12000) parts.push(t('peer.retired'))
  else if (age >= 70) parts.push(t('peer.rest'))
  else parts.push(t('pw.' + p.workKind))
  if (p.marryAge !== null && age >= p.marryAge) parts.push(t('peer.married'))
  const kids = p.marryAge !== null && age >= p.marryAge + 1 ? Math.min(p.kids, Math.floor((age - p.marryAge) / 2) + 1) : 0
  if (kids) parts.push(t('u.kids', { n: kids }))
  if (p.migrated && age >= 25) parts.push(t('peer.abroad'))
  return parts.join(' · ')
}

export function createLife(): Life {
  return createLifeIn(pickWeighted(COUNTRIES, (x) => x.births))
}

export function createLifeIn(c: Country): Life {
  const sex: Sex = chance(0.512) ? 'M' : 'F'
  const rural = !chance(c.urban / 100)
  const quintile = int(1, 5)
  const religion = pickWeighted(c.religions, (r) => r[1])[0]
  const nm = pickName(c.names, sex, Math.random)
  const motherAge = clamp(Math.round(normal(c.gdp < 8000 ? 24 : 29, 4.5)), 16, 44)
  const fatherAge = motherAge + int(0, 7)
  const older = Math.max(0, Math.min(6, Math.round(Math.random() * (tfr(c) - 0.5) * Math.min(1, (motherAge - 16) / 12))))
  const sharedSurname = ['russian', 'ukrainian', 'kazakh', 'uzbek', 'polish', 'english', 'german', 'french', 'italian', 'japanese', 'korean'].includes(c.names)
  const motherLast = sharedSurname ? familyName(c.names, nm.last, 'F') : pickName(c.names, 'F', Math.random).last
  const jobs = PARENT_JOBS[quintile]
  const siblings: Person[] = []
  for (let i = 0; i < older; i++) {
    const s: Sex = chance(0.5) ? 'M' : 'F'
    siblings.push(makePerson(joinName(c.names, pickFirst(c.names, s, Math.random), familyName(c.names, nm.last, s)), s, int(1, 3) * (older - i)))
  }

  const l: Life = {
    version: SAVE_VERSION,
    id: Math.random().toString(36).slice(2, 10),
    name: nm.full,
    first: nm.first,
    last: nm.last,
    nameSet: c.names,
    sex,
    birthYear: 2026,
    birthMonth: int(0, 11),
    countryId: c.id,
    residenceId: c.id,
    rural,
    cityIdx: rural ? -1 : int(0, c.cities.length - 1),
    quintile,
    religion,
    firstChild: older === 0,
    talent: 'talent.' + int(0, 6),
    hobbyLevel: 0,
    smoker: false,
    age: 0,
    stats: {
      health: clamp(Math.round(normal(80, 5)) - (quintile === 1 && c.gdp < 8000 ? 5 : 0)),
      happiness: 62,
      knowledge: 50,
      relations: 50,
    },
    baseHazard: calibrate(c.u5, c.le[sexIdx(sex)]),
    expectancy: c.le[sexIdx(sex)],
    edu: 'none',
    inSchool: false,
    schoolDropout: false,
    uniTrack: 'none',
    uniYears: 0,
    unemployedYears: 0,
    retired: false,
    wealth: 0,
    income: 0,
    ownsHome: false,
    homeValue: 0,
    mother: makePerson(joinName(c.names, pickFirst(c.names, 'F', Math.random), motherLast), 'F', motherAge, pick(jobs)),
    father: makePerson(joinName(c.names, pickFirst(c.names, 'M', Math.random), familyName(c.names, nm.last, 'M')), 'M', fatherAge, pick(jobs)),
    siblings,
    exPartners: 0,
    children: [],
    friends: 40,
    chronic: [],
    focus: 'balance',
    autoFocus: true,
    flags: {},
    log: [],
    logSeq: 0,
    years: [],
    reflections: [],
    peers: [makePeer(), makePeer(), makePeer(), makePeer()],
    plan: [],
    yearFrac: 0,
    dead: false,
  }

  addLog(l, { text: birthStory(l), tone: 'milestone' })
  beginYear(l)
  return l
}

export function birthStory(l: Life) {
  const c = birthCountry(l)
  const rk = religionKey(l.religion)
  return t('ev.birth', {
    month: monthName(l.birthMonth),
    year: l.birthYear,
    sex: t(l.sex === 'M' ? 'ev.birth.boy' : 'ev.birth.girl'),
    place: l.cityIdx < 0 ? t('ev.birth.rural') : t('ev.birth.city', { city: cCity(c, l.cityIdx) }),
    country: cName(c),
    quintile: lc(quintileText(l.quintile)),
    order: l.siblings.length === 0 ? t('ev.birth.order1') : t('ev.birth.orderN', { n: l.siblings.length + 1 }),
    religion: rk === 'none' ? t('ev.birth.noReligion') : t('ev.birth.religion', { religion: lc(t('rel.' + rk)) }),
  }).trim()
}

// ——— смертность ———

const healthExpected = (age: number) => 85 - Math.max(0, age - 30) * 0.6

export function hazard(l: Life) {
  const c = l.age < 5 ? birthCountry(l) : homeCountry(l)
  const le = homeCountry(l).le[sexIdx(l.sex)]
  let q = baseQ(l.age, c.u5, le, l.baseHazard)
  if (l.age < 5) {
    q *= 1.45 - l.quintile * 0.13
  } else {
    q *= clamp(Math.exp((healthExpected(l.age) - l.stats.health) / 25), 0.4, 6)
    if (l.smoker && l.age >= 35) q *= 1.6
    if (Number(l.flags.illness) > 0) q *= 1 + Number(l.flags.illness) * 3
  }
  return Math.min(1, q)
}

/** Ключ причины смерти */
export function deathCause(l: Life): string {
  if (Number(l.flags.illness) > 0 && chance(0.7)) return 'ill.' + l.flags.illId
  const a = l.age
  const c = homeCountry(l)
  const isPoor = c.gdp < 8000
  const isAfrica = c.region.startsWith('africa')
  type W = [string, number]
  let pool: W[]
  if (a === 0) pool = [['preterm', 3], ['neonatal', 2], ['birth', 2]]
  else if (a < 5) pool = [['pneumonia', 3], ['diarrhea', isPoor ? 3 : 0.4], ['malaria', isAfrica ? 3 : 0], ['accident', 1.5]]
  else if (a < 15) pool = [['road', 2], ['drowning', 1.5], ['malaria', isAfrica ? 2 : 0], ['infection', 2]]
  else if (a < 40) pool = [['road', 3], ['tb', isPoor ? 1.5 : 0.1], ['hiv', c.region === 'africa_south' || c.region === 'africa_east' ? 1.5 : 0.1], ['heart', 0.6], ['cancer', 1], ['accident', 1.5]]
  else if (a < 70) pool = [['heart', 4], ['stroke', 3], ['cancer', 3.5], ['copd', l.smoker ? 2.5 : 0.6], ['diabetes', 1], ['liver', 0.7], ['tb', isPoor ? 1 : 0]]
  else pool = [['heart', 4], ['stroke', 3.5], ['cancer', 2.5], ['pneumonia', 2], ['dementia', a > 80 ? 2.5 : 0.5], ['old', a > 85 ? 3 : 0.5]]
  return 'cause.' + pickWeighted(pool, (w) => w[1])[0]
}

export const causeText = (key: string) => lc(t(key))

// ——— годовой план ———

type LogItem = Extract<PlanItem, { kind: 'log' }>
const pushChoice = (plan: PlanItem[], id: string, at = 0.15 + Math.random() * 0.7) => plan.push({ at, kind: 'choice', id })
const pushLog = (plan: PlanItem[], entry: LogItem['entry'], effects?: Effects, at = 0.02 + Math.random() * 0.9) => plan.push({ at, kind: 'log', entry, effects })

export function survivalShare(l: Life, age = l.age) {
  const c = birthCountry(l)
  const curve = survivalCurve(c.u5, c.le[sexIdx(l.sex)])
  return curve[Math.min(curve.length - 1, age)]
}

export function beginYear(l: Life) {
  const plan: PlanItem[] = []
  const c = homeCountry(l)
  const a = l.age
  const once = (k: string) => {
    if (l.flags['once_' + k]) return false
    l.flags['once_' + k] = true
    return true
  }

  if (a === 0 && chance(0.1)) pushLog(plan, { text: t('ev.preterm'), fact: t('ev.preterm.fact'), tone: 'bad' }, { health: -8 }, 0.02)

  if ([1, 5, 10, 18, 30, 40, 50, 60, 70, 80, 90, 100].includes(a)) {
    pushLog(plan, {
      text: t('ev.birthday', { age: years(a), n: a, who: t(l.sex === 'M' ? 'ev.birthday.boys' : 'ev.birthday.girls'), country: cIn(birthCountry(l)), year: l.birthYear, p: Math.round(survivalShare(l) * 100) }),
      tone: 'milestone',
    }, undefined, 0.01)
  }

  // ——— учёба ———
  if (a === 3 && chance(c.gdp > 12000 ? 0.85 : l.rural ? 0.25 : 0.55)) pushLog(plan, { text: t('ev.kindergarten') }, { relations: 2 })
  if (a === 6) {
    const p = clamp((c.school / 10) * (0.72 + l.quintile * 0.07) * 100, 30, 100) / 100
    if (chance(p) && !(c.id === 'AF' && l.sex === 'F' && chance(0.3))) {
      l.inSchool = true
      pushLog(plan, { text: t('ev.school_start'), tone: 'milestone' }, { happiness: 2 }, 0.6)
    } else {
      l.schoolDropout = true
      pushLog(plan, { text: t('ev.no_school'), tone: 'bad' }, { happiness: -3 }, 0.6)
    }
  }
  if (a === 11 && l.inSchool) {
    l.edu = 'primary'
    pushLog(plan, { text: t('ev.primary_done'), tone: 'milestone' }, undefined, 0.5)
    schoolTransition(l, plan, (c.school - 5) / 7)
  }
  if (a === 15 && l.inSchool) {
    l.edu = 'secondary'
    pushLog(plan, { text: t('ev.secondary_done'), tone: 'milestone' }, undefined, 0.5)
    schoolTransition(l, plan, (c.school - 8.5) / 7)
  }
  if (a === 18 && l.inSchool) {
    l.edu = 'high'
    l.inSchool = false
    pushLog(plan, { text: t('ev.high_done'), tone: 'milestone' }, { happiness: 4 }, 0.05)
    pushChoice(plan, 'afterHigh', 0.12)
  }
  if (l.flags.uniRetry === year(l)) {
    l.flags.uniRetry = 0
    pushChoice(plan, 'afterHigh', 0.2)
  }
  if (l.flags.uniFailed) {
    l.flags.uniFailed = false
    pushChoice(plan, 'retryUni', 0.1)
  }

  // ——— детские выборы ———
  if (a === 2) pushChoice(plan, 'temperament', 0.4)
  if (a === 7) pushChoice(plan, 'hobby', 0.5)
  if (a >= 9 && a <= 12 && chance(0.35) && once('afterschool')) pushChoice(plan, 'afterschool')
  if (a >= 11 && a <= 15 && l.inSchool && chance(0.3) && once('bully')) pushChoice(plan, 'bully')
  if (a >= 14 && a <= 20 && !l.smoker && !l.flags.once_smoking && chance((birthCountry(l).smoke[sexIdx(l.sex)] / 100) * 0.7)) {
    l.flags.once_smoking = true
    pushChoice(plan, 'smoking')
  }
  if (l.sex === 'F' && a >= 13 && a <= 17 && !l.partner && !l.flags.marriageDelayed && chance((c.childMarriage / 100) * 0.22)) pushChoice(plan, 'early_marriage')

  // ——— работа ———
  const adultFree = a >= 15 && !l.inSchool && l.uniTrack === 'none' && !l.retired
  if (adultFree && !l.job && !l.flags.earlyMarried) {
    const p = 0.5 + (l.focus === 'jobhunt' ? 0.25 : 0) + (l.edu === 'university' ? 0.15 : 0) + (l.unemployedYears > 1 ? 0.1 : 0)
    if (chance(p)) pushChoice(plan, 'firstJob', 0.25 + Math.random() * 0.5)
    else if (l.flags.everWorked || a >= 17) pushLog(plan, { text: t('ev.seek_fail'), tone: 'bad' }, { happiness: -3 })
  }
  if (l.job && l.job.years >= 3 && l.job.level < 2 && chance(0.06 + (l.focus === 'work' ? 0.12 : 0) + l.stats.knowledge / 1000)) pushChoice(plan, 'promotion')
  if (l.job && l.job.level === 0 && chance(l.focus === 'growth' ? 0.15 : 0.03)) {
    const offer = pickOffer(l)
    if (offer) {
      l.flags.offerJob = offer
      pushChoice(plan, 'jobOffer')
    }
  }

  // ——— любовь и семья ———
  if (!l.partner && a >= 17 && a <= 55 && chance(0.1 + l.stats.relations / 700 + (a >= 21 && a <= 33 ? 0.07 : 0) - (a > 45 ? 0.05 : 0))) {
    prepareLove(l)
    pushChoice(plan, 'love')
  }
  if (l.partner && !l.partner.married && l.partner.years >= 1 && chance(0.4)) pushChoice(plan, 'marriage')
  if (l.partner && !l.partner.married && l.partner.bond < 45 && chance(0.35)) {
    pushLog(plan, { text: t('ev.breakup', { name: l.partner.name }), tone: 'bad' }, { happiness: -6 })
    breakUp(l)
  }
  if (l.partner?.married && l.partner.bond < 25 && chance(0.18)) {
    pushLog(plan, { text: t('ev.divorce'), tone: 'bad' }, { happiness: -8 })
    breakUp(l)
  }
  const womanAge = l.sex === 'F' ? a : l.partner?.age ?? 99
  if (l.partner && (l.partner.married || l.partner.years >= 3) && !l.flags.noMoreKids && Number(l.flags.babyWait ?? 0) <= a && Number(l.flags.babyDue ?? -1) < a && womanAge >= 18 && womanAge <= 43) {
    if (chance(0.38 / (1 + l.children.length * 0.6) + (tfr(c) > 3 ? 0.12 : 0))) pushChoice(plan, 'baby')
  }
  if (l.flags.babyDue === a) {
    const s: Sex = chance(0.51) ? 'M' : 'F'
    const name = childName(l, s)
    l.children.push({ name, sex: s, birthYear: year(l), alive: true })
    pushLog(plan, { text: t(s === 'M' ? 'ev.child_born_son' : 'ev.child_born_daughter', { name: firstName(name, c.names) }), tone: 'milestone' }, { happiness: 10, relations: 4 }, 0.3 + Math.random() * 0.5)
  }
  childYears(l, plan)

  // Младшие братья и сёстры
  if (a >= 1 && a <= 10 && l.mother.alive && l.mother.age < 42 && chance(Math.max(0, tfr(birthCountry(l)) - 1 - l.siblings.length * 0.7) / 6)) {
    const s: Sex = chance(0.5) ? 'M' : 'F'
    const first = pickFirst(l.nameSet, s, Math.random)
    l.siblings.push(makePerson(joinName(l.nameSet, first, familyName(l.nameSet, l.last, s)), s, -1))
    pushLog(plan, { text: t(s === 'M' ? 'ev.sibling_brother' : 'ev.sibling_sister', { name: first }), tone: 'good' }, { happiness: 2 })
  }

  // Родители
  for (const p of [l.mother, l.father]) {
    if (!p.alive) continue
    const pc = birthCountry(l)
    const le = pc.le[sexIdx(p.sex)]
    if (chance(baseQ(p.age, pc.u5, le, calibrate(pc.u5, le)))) {
      p.alive = false
      const isMom = p === l.mother
      pushLog(plan, { text: t(isMom ? 'ev.mom_died' : 'ev.dad_died', { name: firstName(p.name, l.nameSet), age: years(p.age), n: p.age }), tone: 'bad' }, { happiness: a < 18 ? -18 : -12 })
      if (l.quintile >= 3 && a >= 18 && !l.mother.alive && !l.father.alive) {
        const inherit = pc.gdp * (l.quintile - 2) * 0.4
        pushLog(plan, { text: t('ev.inheritance'), money: inherit, tone: 'neutral' }, { money: inherit })
      }
    }
  }
  // Партнёр
  if (l.partner && l.partner.age >= 45) {
    const le = c.le[sexIdx(l.partner.sex)]
    if (chance(baseQ(l.partner.age, c.u5, le, calibrate(c.u5, le)))) {
      const p = l.partner
      const who = t(p.married ? (p.sex === 'M' ? 'ev.who.husband' : 'ev.who.wife') : 'ev.who.partner')
      pushLog(plan, { text: t(p.sex === 'M' ? 'ev.partner_died_m' : 'ev.partner_died_f', { who, name: p.name }), tone: 'bad' }, { happiness: -18, relations: -6 })
      l.partner = undefined
      l.flags.widowed = true
    }
  }

  // ——— большие жизненные развилки ———
  if (a >= 20 && a <= 42 && !l.migratedTo && c.gdp < 25000 && chance(0.03 + (c.gdp < 5000 ? 0.025 : 0))) pushChoice(plan, 'migration')
  if (a >= 4 && chance(0.012 + Math.max(0, a - 40) * 0.0025 + Math.max(0, 55 - l.stats.health) / 700)) {
    pickIllness(l)
    pushChoice(plan, 'illness')
  }
  if (a >= 22 && a <= 45 && !l.flags.invest && l.wealth > c.gdp * 0.25) pushChoice(plan, 'savings')
  if (!l.ownsHome && a >= 23 && a <= 60 && Number(l.flags.homeWait ?? 0) <= a && l.wealth >= homePrice(l) * (c.gdp > 9000 ? 0.2 : 0.6) && chance(0.45)) pushChoice(plan, 'home')
  if (a >= 25 && a <= 50 && chance(0.06) && once('newHobby')) pushChoice(plan, 'newHobby')
  if (!l.retired && l.job && a >= (c.gdp > 20000 ? 60 : 62) && Number(l.flags.retireWait ?? 0) <= a && chance(0.5)) pushChoice(plan, 'retirement')
  if (!l.retired && !l.job && a >= 65) {
    l.retired = true
    pushLog(plan, { text: t('ev.retired_auto') })
  }
  const oldParent = (l.mother.alive && l.mother.age >= 78) || (l.father.alive && l.father.age >= 78)
  if (oldParent && a >= 30 && chance(0.3) && once('parentCare')) pushChoice(plan, 'parentCare')
  if (a >= 78 && chance(0.3) && once('elder')) pushChoice(plan, 'elder')

  // ——— паузы ———
  if (REFLECT_AGES.includes(a)) plan.push({ at: 0.04, kind: 'reflect' })

  // ——— случайные события ———
  for (const id of rollEvents(l)) plan.push({ at: 0.05 + Math.random() * 0.9, kind: 'event', id })

  // ——— смерть ———
  if (chance(hazard(l)) || a >= 115) {
    const at = 0.08 + Math.random() * 0.85
    const keep = plan.filter((i) => i.at < at)
    plan.length = 0
    plan.push(...keep, { at, kind: 'death' })
  }

  plan.sort((x, y) => x.at - y.at)
  l.plan = plan
  l.yearFrac = 0

  if (l.autoFocus || !focusOptions(l).includes(l.focus)) {
    l.focus = defaultFocus(l)
    l.autoFocus = true
  }
}

function schoolTransition(l: Life, plan: PlanItem[], base: number) {
  const p = clamp((base + (l.quintile - 3) * 0.08 + (l.stats.knowledge - 50) / 160) * 100, 12, 99.5) / 100
  if (chance(p)) return
  if (l.quintile <= 2) {
    l.inSchool = false
    l.schoolDropout = true
    pushLog(plan, { text: t('ev.dropout_forced'), fact: t('ev.dropout.fact'), tone: 'bad' }, { happiness: -4 }, 0.55)
  } else {
    pushChoice(plan, 'dropout', 0.6)
  }
}

const OFFER_TIER: Record<string, number> = { factory: 1, driver: 1, office: 2, sales: 2, electrician: 2, mechanic: 2, engineer: 3, dev: 3, accountant: 3, teacher: 3 }

function pickOffer(l: Life): string | null {
  const tier = l.job!.tier
  const ids = Object.keys(OFFER_TIER).filter((id) => id !== l.job!.id && (OFFER_TIER[id] === tier || OFFER_TIER[id] === tier + 1))
  return ids.length ? pick(ids) : null
}

function childYears(l: Life, plan: PlanItem[]) {
  const c = homeCountry(l)
  for (const ch of l.children) {
    if (!ch.alive) continue
    const ca = year(l) - ch.birthYear
    const name = firstName(ch.name, c.names)
    const son = ch.sex === 'M'
    const k = (base: string) => base + (son ? '_son' : '_daughter')
    if (ca >= 1 && ca <= 4) {
      const q = (c.u5 / 1000) * (ca === 1 ? 0.72 : 0.07) * (1.45 - l.quintile * 0.13)
      if (chance(q)) {
        ch.alive = false
        pushLog(plan, { text: t(k('ev.child_lost'), { name }), fact: cap(t('ev.child_lost.fact', { country: cIn(c), p: fmtNum(c.u5 / 10, 1) })), tone: 'bad' }, { happiness: -25 })
        continue
      }
    }
    if (ca === 6) pushLog(plan, { text: t(k('ev.child_school'), { name }), tone: 'good' }, { happiness: 3 })
    if (ca === 18) pushLog(plan, { text: t(k('ev.child_grad'), { name }), tone: 'good' }, { happiness: 3 })
    if (ca >= 20 && ca <= 35 && !ch.married && chance(0.12)) {
      ch.married = true
      pushLog(plan, { text: t(k('ev.child_wed'), { name }), tone: 'good' }, { happiness: 5, money: -c.gdp * 0.05 })
    }
    if (ch.married && ca <= 45 && chance(0.18)) {
      l.flags.grandkids = Number(l.flags.grandkids ?? 0) + 1
      pushLog(plan, { text: t(chance(0.5) ? 'ev.grandson' : 'ev.granddaughter', { name }), tone: 'milestone' }, { happiness: 7 })
    }
  }
}

// ——— применение элементов плана ———

export function applyPlanItem(l: Life, item: PlanItem) {
  if (item.kind === 'event') fireEvent(l, item.id)
  else if (item.kind === 'log') {
    applyEffects(l, item.effects)
    addLog(l, item.entry)
    if (item.effects?.money && !item.entry.money && l.age >= 16) ledger(l, item.entry.text, item.effects.money)
  } else if (item.kind === 'death') die(l)
}

export function choiceAvailable(l: Life, id: string) {
  switch (id) {
    case 'promotion': return !!l.job && l.job.level < 2
    case 'jobOffer': return !!l.job
    case 'firstJob': return !l.job && !l.retired
    case 'marriage': return !!l.partner && !l.partner.married
    case 'baby': return !!l.partner
    case 'retirement': return !!l.job && !l.retired
    case 'parentCare': return l.mother.alive || l.father.alive
    case 'savings': return l.wealth > 0
    case 'love':
    case 'early_marriage': return !l.partner
    case 'dropout': return l.inSchool
    default: return true
  }
}

export function resolveAuto(l: Life, id: string) {
  const o = autoPick(CHOICES[id].options(l))
  chooseOption(l, id, o, true)
  return o
}

function die(l: Life) {
  l.dead = true
  l.deathAge = l.age
  l.deathCause = deathCause(l)
  addLog(l, { text: t('ev.death', { age: years(l.age), n: l.age, cause: causeText(l.deathCause) }), tone: 'milestone' })
  l.years.push({ age: l.age, happiness: l.stats.happiness, health: l.stats.health })
}

// ——— конец года ———

const FOCUS_FX: Record<FocusId, Effects> = {
  study: { knowledge: 6, happiness: -2 },
  friends: { relations: 4, happiness: 3, knowledge: -1 },
  home: { relations: 3, knowledge: -1 },
  sport: { health: 4, happiness: 1 },
  hobby: { happiness: 4 },
  work: { health: -2, relations: -2 },
  balance: { health: 1, happiness: 1, knowledge: 1, relations: 1 },
  family: { relations: 5, happiness: 3 },
  health: { health: 5 },
  growth: { knowledge: 5, happiness: -1 },
  jobhunt: { happiness: -1 },
  rest: { happiness: 4, health: 1 },
  community: { relations: 3, happiness: 3 },
  grandkids: { relations: 4, happiness: 4 },
}

export function worldIncomePercentile(incomePPP: number) {
  if (incomePPP <= 0) return 0
  const z = (Math.log(incomePPP) - Math.log(6000)) / 1.15
  return Math.round(clamp(100 * normCdf(z), 1, 99.9))
}

function normCdf(z: number) {
  const k = 1 / (1 + 0.2316419 * Math.abs(z))
  const d = 0.3989423 * Math.exp((-z * z) / 2)
  const p = d * k * (0.3193815 + k * (-0.3565638 + k * (1.781478 + k * (-1.821256 + k * 1.330274))))
  return z > 0 ? 1 - p : p
}

export function endYear(l: Life) {
  const c = homeCountry(l)
  const a = l.age
  const st = stage(l)

  if (st !== 'baby') applyEffects(l, FOCUS_FX[l.focus])

  // Здоровье тянется к норме для возраста
  const hTarget = healthExpected(a) - l.chronic.length * 3 - (l.smoker && a > 30 ? 4 : 0) - (c.gdp < 5000 ? 3 : 0)
  l.stats.health = clamp(l.stats.health + (hTarget - l.stats.health) * 0.2 + normal(0, 1.5))

  // Счастье тянется к «базе»
  const alive = l.children.filter((x) => x.alive).length
  const unemployed = a >= 18 && !l.job && !l.retired && st === 'adult'
  const base =
    48 + l.quintile * 2 + (l.partner ? 7 : 0) + (l.friends - 50) / 8 + (l.stats.health - 60) / 6 + (unemployed ? -8 : 0) + Math.min(alive, 3) * 2 +
    (l.temperament === 'active' ? 2 : 0) + (a >= 18 ? (worldIncomePercentile(l.income) - 50) / 12 : 0)
  l.stats.happiness = clamp(l.stats.happiness + (base - l.stats.happiness) * 0.25 + normal(0, 3))

  // Знания
  let dk = 0
  if (l.inSchool) dk += 1 + (c.school - 11) * 0.4
  if (l.uniTrack !== 'none') dk += 3
  if (a > 25) dk -= 0.4
  if (a > 70) dk -= 1.2
  l.stats.knowledge = clamp(l.stats.knowledge + dk + normal(0, 1))

  // Отношения
  if (['friends', 'family', 'community', 'grandkids'].includes(l.focus)) l.friends = Math.min(100, l.friends + 5)
  else l.friends = Math.max(0, l.friends - 1.5)
  const relTarget = 25 + l.friends * 0.35 + (l.partner ? l.partner.bond * 0.2 : 0) + Math.min(alive, 3) * 4 + (l.mother.alive || l.father.alive ? 5 : 0)
  l.stats.relations = clamp(l.stats.relations + (relTarget - l.stats.relations) * 0.2 + normal(0, 1.5))

  if (l.partner) {
    l.partner.years++
    l.partner.age++
    l.partner.bond = clamp(l.partner.bond + (l.focus === 'family' ? 4 : l.focus === 'work' ? -4 : -1) + normal(0, 4))
  }
  if (l.hobby) l.hobbyLevel += l.focus === 'hobby' ? 1.5 : 0.3

  // Учёба в вузе
  if (l.uniTrack !== 'none') {
    l.uniYears++
    const need = l.uniTrack === 'university' ? 4 : 2
    if (l.uniYears > need) {
      l.edu = l.uniTrack === 'university' ? 'university' : 'college'
      addLog(l, { text: t(l.uniTrack === 'university' ? 'ev.uni_done' : 'ev.college_done'), tone: 'milestone' })
      l.uniTrack = 'none'
      l.uniYears = 0
      l.flags.seekWork = true
    }
  }

  // Деньги
  let income = 0
  if (l.job) {
    l.job.years++
    income = jobIncome(l.job, c.gdp, l.quintile) * (l.focus === 'work' ? 1.08 : 1)
  } else if (st === 'student' && l.focus === 'work') income = c.gdp * 0.12
  else if (l.retired) {
    const last = Number(l.flags.lastIncome ?? c.gdp * 0.4)
    income = last * (c.gdp >= 20000 ? 0.45 : c.gdp >= 8000 ? 0.25 : 0.1)
  }
  l.income = income
  if (a >= 18) {
    const rate = Math.max(0.01, 0.04 + l.quintile * 0.012 + (l.focus === 'work' ? 0.03 : 0) - alive * 0.01 + (l.ownsHome ? 0.02 : 0))
    l.wealth += income * rate
    if (!income) l.wealth -= c.gdp * 0.05
    if (income > 0) {
      ledger(l, t(l.retired ? 'ledger.pension' : l.job ? 'ledger.salary' : 'ledger.sidejob'), income)
      ledger(l, t('ledger.living'), -income * (1 - rate))
    } else ledger(l, t('ledger.living'), -c.gdp * 0.05)
    const before = l.wealth
    const m = Number(l.flags.mortgage ?? 0)
    if (m > 0) l.flags.mortgage = Math.max(0, m - income * 0.12)
    const r =
      l.flags.invest === 'deposit' ? 0.02 : l.flags.invest === 'balanced' ? normal(0.04, 0.08) : l.flags.invest === 'stocks' ? normal(0.06, 0.17) : l.flags.invest === 'cash' ? -0.02 : 0.01
    if (l.wealth > 0) l.wealth *= 1 + r
    if (Math.abs(l.wealth - before) > c.gdp * 0.002) ledger(l, t('ledger.invest'), l.wealth - before)
    l.wealth = Math.max(l.wealth, -c.gdp * 0.6)
    if (l.ownsHome) l.homeValue *= 1.01
  }
  if (unemployed) l.unemployedYears++

  // Семья стареет
  l.mother.age++
  l.father.age++
  for (const s of l.siblings) s.age++
  if (Number(l.flags.illness) > 0) l.flags.illness = Math.max(0, Number(l.flags.illness) - 0.25)

  l.years.push({ age: a, happiness: l.stats.happiness, health: l.stats.health })
  l.age++
  beginYear(l)
}

export const netWorth = (l: Life) => l.wealth + l.homeValue - Number(l.flags.mortgage ?? 0)

export function situation(l: Life) {
  const parts: string[] = []
  const st = stage(l)
  if (st === 'baby') parts.push(t(l.age < 1 ? 'sit.infant' : l.age < 3 ? 'sit.toddler' : 'sit.preschool'))
  else if (l.inSchool) parts.push(t('sit.school', { level: eduName(l.edu === 'none' ? 'primary' : l.edu === 'primary' ? 'secondary' : 'high'), n: l.age - 5 }))
  else if (st === 'student') parts.push(t(l.uniTrack === 'university' ? 'sit.uni' : 'sit.college', { n: l.uniYears }))
  else if (l.retired) parts.push(t('sit.retired'))
  else if (l.job) parts.push(t('sit.job', { job: jobTitle(l.job), years: dur(l.job.years) }) + (l.job.informal ? ' · ' + t('sit.informal') : ''))
  else if (l.age < 15) parts.push(t('sit.helpsFamily'))
  else parts.push(t('sit.seeking'))
  if (l.partner) parts.push(t(l.partner.married ? 'sit.married' : 'sit.dating'))
  parts.push(placeName(l))
  return parts.join(' · ')
}
