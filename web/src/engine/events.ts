import { cCity, cIn } from '../data/countries'
import { pickFirst } from '../data/names'
import { t } from '../i18n'
import { addLog, applyEffects, birthCountry, cap, homeCountry, partnerRef, stage } from './core'
import { jobTitle } from './jobs'
import { chance, int, pick } from './random'
import type { Effects, Life, LogEntry } from './types'

export interface EventDef {
  id: string
  ages: [number, number]
  p: number | ((l: Life) => number)
  when?: (l: Life) => boolean
  once?: boolean
  /** параметры для текста ev.<id> */
  params?: (l: Life) => Record<string, string | number>
  /** ключ текста, если отличается от ev.<id> */
  key?: (l: Life) => string
  /** есть ли у события факт ev.<id>.fact (или другой ключ) */
  fact?: string | ((l: Life) => string)
  tone?: LogEntry['tone']
  effects?: Effects | ((l: Life) => Effects)
  apply?: (l: Life) => void
}

const africa = (l: Life) => homeCountry(l).region.startsWith('africa')
const poor = (l: Life) => homeCountry(l).gdp < 8000
const christian = /Христ|Катол|Правосл|Протест|Англик|Пятидес/

export function holidayKey(l: Life) {
  const r = l.religion
  const c = homeCountry(l)
  if (christian.test(r)) return 'hol.christmas'
  if (r.includes('Ислам')) return 'hol.eid'
  if (r.includes('Индуизм')) return 'hol.diwali'
  if (r.includes('Сикх')) return 'hol.vaisakhi'
  if (r.includes('Иудаизм')) return 'hol.passover'
  if (r.includes('Синто')) return 'hol.newyear'
  if (r.includes('Будд')) return c.id === 'CN' || c.id === 'VN' ? 'hol.lunar' : 'hol.vesak'
  if (r.includes('Традиц')) return 'hol.harvest'
  if (c.id === 'CN') return 'hol.spring'
  if (c.id === 'KR') return 'hol.seollal'
  return 'hol.newyear'
}

function friendName(l: Life) {
  return pickFirst(birthCountry(l).names, chance(0.6) ? l.sex : l.sex === 'M' ? 'F' : 'M', Math.random)
}

const DOGS = ['Bim', 'Lucky', 'Rex', 'Bella', 'Toto', 'Sharik', 'Luna', 'Max']

export const EVENTS: EventDef[] = [
  // ——— Младенчество ———
  { id: 'vaccine', ages: [0, 0], p: (l) => Math.min(0.98, 1 - birthCountry(l).u5 / 260), fact: 'ev.vaccine.fact', effects: { health: 3 }, tone: 'good' },
  { id: 'first_word', ages: [1, 1], p: 0.9, params: () => ({ word: t(chance(0.6) ? 'ev.word.mama' : 'ev.word.papa') }), tone: 'milestone', effects: { happiness: 2 } },
  { id: 'first_steps', ages: [1, 1], p: 0.9, tone: 'milestone', effects: { happiness: 2 } },
  { id: 'books', ages: [1, 4], p: (l) => 0.08 * l.quintile, once: true, effects: { knowledge: 4, happiness: 1 }, tone: 'good' },
  { id: 'fever', ages: [0, 4], p: 0.14, effects: { health: -3 }, tone: 'bad' },
  { id: 'diarrhea', ages: [0, 4], p: (l) => Math.min(0.25, birthCountry(l).u5 / 400), when: poor, fact: 'ev.diarrhea.fact', effects: { health: -6 }, tone: 'bad' },
  { id: 'malaria', ages: [0, 40], p: (l) => (l.age < 15 ? 0.1 : 0.04), when: (l) => africa(l) && homeCountry(l).gdp < 10000, fact: 'ev.malaria.fact', effects: { health: -5 }, tone: 'bad' },
  { id: 'grandma', ages: [2, 7], p: 0.22, once: true, effects: { happiness: 2, knowledge: 1 }, tone: 'good' },
  { id: 'first_video', ages: [2, 6], p: (l) => birthCountry(l).internet / 300, once: true, fact: (l) => t('ev.first_video.fact', { country: cIn(birthCountry(l)), p: birthCountry(l).internet }) },
  { id: 'tower', ages: [2, 4], p: 0.2, once: true, effects: { knowledge: 1 } },
  { id: 'climb', ages: [3, 5], p: 0.15, once: true, effects: { health: 1 } },
  { id: 'bike', ages: [4, 8], p: 0.25, once: true, effects: { happiness: 3, health: 1 }, tone: 'good' },
  { id: 'holiday', ages: [1, 120], p: 0.2, params: (l) => ({ holiday: t(holidayKey(l)) }), effects: { happiness: 2, relations: 1 }, tone: 'good' },

  // ——— Детство и школа ———
  { id: 'best_friend', ages: [5, 17], p: 0.12, params: (l) => ({ name: friendName(l) }), effects: { relations: 4, happiness: 2 }, tone: 'good', apply: (l) => { l.friends = Math.min(100, l.friends + 8) } },
  { id: 'dream', ages: [6, 9], p: 0.4, once: true, params: () => ({ dream: t('dream.' + int(0, 9)) }) },
  { id: 'praise', ages: [7, 17], p: 0.12, when: (l) => l.inSchool && l.stats.knowledge > 55, effects: { happiness: 3, knowledge: 2 }, tone: 'good' },
  { id: 'bad_grade', ages: [7, 17], p: 0.12, when: (l) => l.inSchool, effects: { happiness: -3 }, tone: 'bad' },
  { id: 'chores', ages: [6, 14], p: 0.18, when: (l) => l.quintile <= 3, effects: { relations: 1, knowledge: -1 } },
  { id: 'child_labor', ages: [7, 14], p: 0.35, when: (l) => !l.inSchool && poor(l), fact: 'ev.child_labor.fact', effects: { health: -3, knowledge: -2 }, tone: 'bad' },
  { id: 'broken_arm', ages: [6, 15], p: 0.04, effects: { health: -4 }, tone: 'bad' },
  { id: 'trip', ages: [8, 17], p: 0.1, when: (l) => l.inSchool && l.quintile >= 3, params: (l) => ({ city: cCity(homeCountry(l), int(0, homeCountry(l).cities.length - 1)) }), effects: { happiness: 3, knowledge: 1 }, tone: 'good' },
  { id: 'phone', ages: [10, 16], p: (l) => homeCountry(l).internet / 250, once: true, effects: { happiness: 3 } },
  { id: 'crush', ages: [12, 17], p: 0.15, once: true, effects: { happiness: 1 } },
  { id: 'hobby_win', ages: [9, 40], p: 0.15, when: (l) => !!l.hobby && l.hobbyLevel >= 5, params: (l) => ({ hobby: t('hobby.' + l.hobby) }), effects: { happiness: 5 }, tone: 'good' },
  { id: 'parents_fight', ages: [6, 17], p: 0.07, when: (l) => l.mother.alive && l.father.alive, effects: { happiness: -4 }, tone: 'bad' },
  { id: 'pet', ages: [6, 14], p: 0.07, once: true, params: () => ({ dog: pick(DOGS) }), effects: { happiness: 5 }, tone: 'good' },
  { id: 'exams', ages: [15, 17], p: 0.35, when: (l) => l.inSchool, effects: { knowledge: 3, health: -1 } },
  { id: 'teach_kids', ages: [13, 19], p: 0.05, once: true, effects: { relations: 2, happiness: 2 }, tone: 'good' },
  { id: 'out_of_school', ages: [8, 12], p: 0.5, once: true, when: (l) => !l.inSchool, fact: 'ev.dropout.fact', effects: { happiness: -2 } },

  // ——— Природа и страна ———
  { id: 'drought', ages: [0, 120], p: 0.05, when: (l) => l.rural && (africa(l) || homeCountry(l).region === 'south_asia'), effects: (l) => ({ happiness: -2, money: -homeCountry(l).gdp * 0.05 }), tone: 'bad' },
  { id: 'harvest', ages: [6, 120], p: 0.08, when: (l) => l.rural, effects: (l) => ({ happiness: 2, money: homeCountry(l).gdp * 0.04 }), tone: 'good' },
  { id: 'flood', ages: [0, 120], p: 0.04, when: (l) => ['BD', 'PK', 'IN', 'MM', 'VN', 'NG'].includes(l.residenceId), effects: (l) => ({ health: -2, happiness: -3, money: -homeCountry(l).gdp * 0.08 }), tone: 'bad' },
  { id: 'quake', ages: [0, 120], p: 0.012, when: (l) => ['TR', 'IR', 'JP', 'NP', 'IT', 'MX', 'AF', 'ID', 'PH'].includes(l.residenceId), effects: { happiness: -4 }, tone: 'bad' },
  { id: 'snow', ages: [3, 14], p: 0.15, once: true, when: (l) => ['cis', 'europe'].includes(homeCountry(l).region) || ['CA', 'JP', 'KR'].includes(l.residenceId), effects: { happiness: 3 }, tone: 'good' },
  { id: 'crisis', ages: [18, 120], p: 0.02, effects: (l) => ({ happiness: -3, money: -Math.max(0, l.wealth) * 0.12 }), tone: 'bad' },

  // ——— Взрослая жизнь ———
  { id: 'wedding_friend', ages: [20, 40], p: 0.1, effects: (l) => ({ relations: 2, happiness: 2, money: -homeCountry(l).gdp * 0.01 }) },
  { id: 'sunrise', ages: [16, 90], p: 0.05, effects: { happiness: 2 } },
  { id: 'back_pain', ages: [25, 75], p: 0.05, once: true, effects: { health: -3 }, tone: 'bad' },
  { id: 'mobbing', ages: [20, 60], p: 0.02, when: (l) => !!l.job, once: true, fact: 'ev.mobbing.fact', effects: { happiness: -6 }, tone: 'bad' },
  { id: 'old_friends', ages: [25, 80], p: 0.08, effects: { happiness: 3, relations: 2 }, tone: 'good' },
  { id: 'neighbor', ages: [16, 90], p: 0.05, fact: 'ev.neighbor.fact', effects: { relations: 2, happiness: 1 }, tone: 'good' },
  { id: 'bonus', ages: [18, 70], p: (l) => (l.focus === 'work' ? 0.18 : 0.06), when: (l) => !!l.job && !l.job.informal, effects: (l) => ({ happiness: 3, money: l.income * 0.1 }), tone: 'good' },
  {
    id: 'layoff', ages: [20, 64], p: (l) => (l.job?.informal ? 0.05 : 0.025), when: (l) => !!l.job && !l.retired,
    params: (l) => ({ job: jobTitle(l.job!) }), effects: { happiness: -8 }, tone: 'bad',
    apply: (l) => { l.flags.lastJob = l.job!.id; l.flags.lastJobLevel = l.job!.level; l.job = undefined; l.unemployedYears = 0 },
  },
  { id: 'minor_crash', ages: [16, 75], p: 0.015, fact: 'ev.minor_crash.fact', effects: { health: -3, happiness: -2 }, tone: 'bad' },
  { id: 'car', ages: [22, 60], p: 0.15, once: true, when: (l) => l.wealth > homeCountry(l).gdp * 0.6, effects: (l) => ({ happiness: 4, money: -homeCountry(l).gdp * 0.4 }), tone: 'milestone' },
  { id: 'sea', ages: [20, 75], p: 0.08, when: (l) => l.wealth > homeCountry(l).gdp * 0.3, effects: (l) => ({ happiness: 5, health: 1, money: -homeCountry(l).gdp * 0.05 }), tone: 'good' },
  { id: 'partner_trip', ages: [18, 85], p: 0.08, when: (l) => !!l.partner, params: (l) => ({ partner: partnerRef(l) }), effects: { happiness: 3 }, tone: 'good', apply: (l) => { l.partner!.bond = Math.min(100, l.partner!.bond + 6) } },
  { id: 'partner_fight', ages: [18, 85], p: 0.08, when: (l) => !!l.partner, params: (l) => ({ partner: partnerRef(l) }), effects: { happiness: -3 }, tone: 'bad', apply: (l) => { l.partner!.bond = Math.max(0, l.partner!.bond - 8) } },
  { id: 'midlife', ages: [40, 50], p: 0.2, once: true, effects: { happiness: -1 } },
  { id: 'book', ages: [16, 90], p: 0.04, when: (l) => l.stats.knowledge > 55, effects: { knowledge: 2, happiness: 1 } },
  { id: 'pressure', ages: [35, 90], p: 0.05, once: true, fact: 'ev.pressure.fact', effects: { health: -3 }, tone: 'bad', apply: (l) => { l.chronic.push('hypertension') } },
  { id: 'diabetes', ages: [40, 90], p: 0.02, once: true, effects: { health: -4 }, tone: 'bad', apply: (l) => { l.chronic.push('diabetes') } },
  { id: 'smoker_cough', ages: [35, 90], p: 0.1, once: true, when: (l) => l.smoker, fact: 'ev.smoking.fact', effects: { health: -3 }, tone: 'bad' },
  { id: 'quit_smoking', ages: [25, 80], p: (l) => (l.focus === 'health' ? 0.25 : 0.04), when: (l) => l.smoker, effects: { health: 4, happiness: -1 }, tone: 'good', apply: (l) => { l.smoker = false } },

  // ——— Родители ———
  {
    id: 'parent_hospital', ages: [25, 80], p: 0.08, when: (l) => (l.mother.alive && l.mother.age > 65) || (l.father.alive && l.father.age > 65),
    key: (l) => (l.mother.alive && l.mother.age > 65 ? 'ev.parent_hospital_mom' : 'ev.parent_hospital_dad'), effects: { relations: 2 },
  },
  { id: 'parent_gift', ages: [18, 30], p: 0.3, once: true, when: (l) => !!l.job && l.mother.alive, effects: { relations: 3, happiness: 2 }, tone: 'good' },

  // ——— Старость ———
  { id: 'garden', ages: [55, 95], p: 0.08, effects: { happiness: 2, health: 1 }, tone: 'good' },
  { id: 'glasses', ages: [72, 110], p: 0.08, effects: { knowledge: -2 } },
  { id: 'photo', ages: [60, 110], p: 0.06, effects: { happiness: 1 } },
  { id: 'friend_gone', ages: [62, 110], p: 0.08, effects: { happiness: -4, relations: -2 }, tone: 'bad', apply: (l) => { l.friends = Math.max(0, l.friends - 6) } },
  { id: 'grandkid_visit', ages: [50, 110], p: 0.3, when: (l) => Number(l.flags.grandkids ?? 0) > 0, effects: { happiness: 4, relations: 2 }, tone: 'good' },
  { id: 'lonely', ages: [70, 110], p: 0.1, when: (l) => !l.partner && l.children.filter((c) => c.alive).length === 0, effects: { happiness: -3 } },
]

export const EVENTS_BY_ID: Record<string, EventDef> = Object.fromEntries(EVENTS.map((e) => [e.id, e]))

export function eligible(l: Life, e: EventDef) {
  if (l.age < e.ages[0] || l.age > e.ages[1]) return false
  if (e.once && l.flags['ev_' + e.id]) return false
  if (e.when && !e.when(l)) return false
  return true
}

export function rollEvents(l: Life): string[] {
  const out: string[] = []
  for (const e of EVENTS) {
    if (!eligible(l, e)) continue
    const p = typeof e.p === 'function' ? e.p(l) : e.p
    if (chance(p)) out.push(e.id)
  }
  // Не больше пяти случайных событий за год
  return out.sort(() => Math.random() - 0.5).slice(0, stage(l) === 'baby' ? 4 : 5)
}

export function fireEvent(l: Life, id: string) {
  const e = EVENTS_BY_ID[id]
  if (!e || !eligible(l, e)) return
  if (e.once) l.flags['ev_' + e.id] = true
  const fx = typeof e.effects === 'function' ? e.effects(l) : e.effects
  const key = e.key ? e.key(l) : 'ev.' + e.id
  const text = t(key, e.params?.(l))
  const fact = e.fact ? (typeof e.fact === 'function' ? e.fact(l) : t(e.fact)) : undefined
  e.apply?.(l)
  applyEffects(l, fx)
  addLog(l, { text, fact: fact && cap(fact), tone: e.tone ?? 'neutral', money: fx?.money && Math.abs(fx.money) > 1 && l.age >= 16 ? fx.money : undefined })
}

