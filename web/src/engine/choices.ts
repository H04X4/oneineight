import { COUNTRY_BY_ID, cCity, cIn, cName } from '../data/countries'
import { familyName, joinName, pickFirst } from '../data/names'
import { dur, fmtNum, t, years, lc } from '../i18n'
import { addLog, birthCountry, cap, fmtMoney, homeCountry, ledger, partnerRef, year } from './core'
import { availableJobs, jobDef, jobIncome, jobTitle, jobTitleOf, makeJob } from './jobs'
import { calibrate } from './mortality'
import { chance, clamp, int, pick, pickWeighted, shuffle } from './random'
import type { ChoiceDef, ChoiceOption, Life } from './types'

const g = (l: Life) => homeCountry(l).gdp

const HOBBIES: { id: string; fx: ChoiceOption['effects']; when?: (l: Life) => boolean }[] = [
  { id: 'football', fx: { happiness: 2, health: 2, relations: 2 } },
  { id: 'chess', fx: { happiness: 2, knowledge: 3 } },
  { id: 'drawing', fx: { happiness: 4 } },
  { id: 'music', fx: { happiness: 3, knowledge: 1 } },
  { id: 'dance', fx: { happiness: 3, health: 2 } },
  { id: 'reading', fx: { knowledge: 4, happiness: 1 } },
  { id: 'basketball', fx: { happiness: 2, health: 2, relations: 2 } },
  { id: 'swimming', fx: { health: 3, happiness: 1 }, when: (l) => g(l) > 10000 },
  { id: 'coding', fx: { knowledge: 4 }, when: (l) => homeCountry(l).internet > 60 },
  { id: 'church', fx: { happiness: 2, relations: 3 }, when: (l) => !l.religion.includes('Без') },
]

const ADULT_HOBBIES = ['hiking', 'cooking', 'fishing', 'photo', 'garden', 'running', 'knitting', 'guitar', 'yoga', 'volunteer']

export const ILLNESSES: { id: string; ages: [number, number]; severity: number; poorOnly?: boolean }[] = [
  { id: 'pneumonia', ages: [0, 120], severity: 0.5 },
  { id: 'tb', ages: [15, 90], severity: 0.6, poorOnly: true },
  { id: 'appendix', ages: [8, 60], severity: 0.4 },
  { id: 'kidney', ages: [30, 80], severity: 0.25 },
  { id: 'heart', ages: [45, 120], severity: 0.7 },
  { id: 'cancer', ages: [40, 120], severity: 0.8 },
  { id: 'hip', ages: [68, 120], severity: 0.6 },
]

const treatCost = (l: Life, severity: number) => homeCountry(l).gdp * (0.1 + severity * 0.6)

function destinations(l: Life) {
  const home = homeCountry(l)
  const affinity: Record<string, string[]> = {
    cis: ['RU', 'KZ', 'DE', 'PL', 'IL', 'US'],
    latam: ['US', 'ES', 'CA', 'IT'],
    africa_west: ['FR', 'GB', 'US', 'IT', 'ES', 'ZA'],
    africa_central: ['FR', 'ZA', 'GB', 'US', 'CA'],
    africa_east: ['GB', 'SA', 'US', 'ZA', 'DE'],
    africa_south: ['GB', 'AU', 'US', 'CA'],
    south_asia: ['SA', 'GB', 'US', 'CA', 'AU'],
    se_asia: ['JP', 'KR', 'SA', 'US', 'AU'],
    east_asia: ['US', 'CA', 'AU', 'JP'],
    mena: ['SA', 'DE', 'FR', 'TR', 'CA'],
    europe: ['DE', 'GB', 'US', 'CA', 'AU'],
    north_america: ['CA', 'GB', 'AU', 'DE'],
    oceania: ['GB', 'US', 'CA'],
  }
  const pool = (affinity[home.region] ?? ['US', 'DE', 'GB']).filter((id) => id !== home.id && COUNTRY_BY_ID[id].gdp > home.gdp * 1.4)
  return shuffle(pool).slice(0, 2)
}

/** Короткая запись опции: o — индекс ключа ch.<p>.o<i>, h — подсказка, r — результат */
const opt = (p: string, i: number, extra: Partial<ChoiceOption> = {}, hint = false, result = true): ChoiceOption => ({
  label: t(`ch.${p}.o${i}`),
  hint: hint ? t(`ch.${p}.h${i}`) : undefined,
  result: result ? t(`ch.${p}.r${i}`) : undefined,
  ...extra,
})

export const CHOICES: Record<string, ChoiceDef> = {
  temperament: {
    id: 'temperament', kind: 'big',
    title: () => t('ch.temperament.t'),
    text: (l) => t('ch.temperament.x', { name: l.first }),
    fact: 'ch.temperament.f',
    options: () => [
      opt('temperament', 1, { effects: { knowledge: 2 }, apply: (l) => { l.temperament = 'observant' } }),
      opt('temperament', 2, { effects: { relations: 2, health: 1 }, apply: (l) => { l.temperament = 'active' } }),
      opt('temperament', 3, { effects: { relations: 3 }, apply: (l) => { l.temperament = 'caring' } }),
      opt('temperament', 4, { effects: { health: 1, happiness: 1 }, apply: (l) => { l.temperament = 'persistent' } }),
    ],
  },

  hobby: {
    id: 'hobby', kind: 'big',
    title: () => t('ch.hobby.t'),
    text: () => t('ch.hobby.x'),
    options: (l) =>
      shuffle(HOBBIES.filter((h) => !h.when || h.when(l))).slice(0, 3).map((h) => ({
        label: t('hobby.' + h.id),
        effects: h.fx,
        apply: (l: Life) => { l.hobby = h.id; l.hobbyLevel = 1 },
        result: t('ch.hobby.r', { hobby: lc(t('hobby.' + h.id)) }),
      })),
  },

  afterschool: {
    id: 'afterschool', kind: 'small',
    title: () => t('ch.afterschool.t'),
    text: () => t('ch.afterschool.x'),
    options: () => [
      opt('afterschool', 1, { effects: { relations: 2, happiness: 2 } }),
      opt('afterschool', 2, { effects: { knowledge: 3 } }),
      opt('afterschool', 3, { effects: { relations: 1, happiness: 1 }, apply: (l) => { l.mother.bond += 4; l.father.bond += 4 } }),
    ],
  },

  bully: {
    id: 'bully', kind: 'small',
    title: () => t('ch.bully.t'),
    text: () => t('ch.bully.x'),
    options: () => [
      opt('bully', 1, { effects: { relations: 3, happiness: -1 } }),
      opt('bully', 2, { effects: { relations: 1 } }),
      opt('bully', 3, { effects: { happiness: -2 } }),
    ],
  },

  dropout: {
    id: 'dropout', kind: 'big',
    title: () => t('ch.dropout.t'),
    text: () => t('ch.dropout.x'),
    fact: 'ev.dropout.fact',
    options: (l) => [
      opt('dropout', 1, { effects: { knowledge: 2, happiness: -2, money: -g(l) * 0.05 }, w: 2 }, true),
      opt('dropout', 2, { effects: { health: -3, money: g(l) * 0.03 }, w: 2 }, true),
      opt('dropout', 3, { effects: { relations: 3, money: g(l) * 0.05 }, w: 1, apply: (l) => { l.inSchool = false; l.schoolDropout = true } }, true),
    ],
  },

  early_marriage: {
    id: 'early_marriage', kind: 'big',
    title: () => t('ch.early.t'),
    text: () => t('ch.early.x'),
    fact: 'ch.early.f',
    options: () => [
      opt('early', 1, { effects: { happiness: -6, knowledge: -2 }, apply: (l) => marryEarly(l) }),
      {
        label: t('ch.early.o2'), w: 2,
        apply: (l) => {
          if (chance(0.35 + l.quintile * 0.08)) {
            l.flags.marriageDelayed = true
            addLog(l, { text: t('ev.marriage_delayed'), tone: 'good' })
          } else {
            marryEarly(l)
            addLog(l, { text: t('ev.marriage_forced'), tone: 'bad' })
            l.stats.happiness = clamp(l.stats.happiness - 8)
          }
        },
      },
    ],
  },

  smoking: {
    id: 'smoking', kind: 'small',
    title: () => t('ch.smoking.t'),
    text: () => t('ch.smoking.x'),
    fact: 'ev.smoking.fact',
    options: (l) => {
      const rate = birthCountry(l).smoke[l.sex === 'M' ? 0 : 1]
      return [
        opt('smoking', 1, { effects: { relations: 1 }, w: rate, apply: (l) => { if (chance(0.6)) { l.smoker = true; addLog(l, { text: t('ev.smoke_habit'), tone: 'bad' }) } } }),
        opt('smoking', 2, { w: 100 - rate }),
      ]
    },
  },

  afterHigh: {
    id: 'afterHigh', kind: 'big',
    title: () => t('ch.afterHigh.t'),
    text: (l) => t('ch.afterHigh.x', { country: cap(cIn(birthCountry(l))), p: Math.min(90, birthCountry(l).tertiary) }),
    options: (l) => [
      { label: t('ch.afterHigh.o1'), hint: t('ch.afterHigh.h1', { p: Math.round(uniChance(l) * 100) }), w: 1 + l.stats.knowledge / 25, apply: (l) => tryUniversity(l) },
      { label: t('ch.afterHigh.o2'), hint: t('ch.afterHigh.h2'), w: 1.2, apply: (l) => enterCollege(l) },
      { label: t('ch.afterHigh.o3'), hint: t('ch.afterHigh.h3'), w: 1, apply: (l) => { l.flags.seekWork = true; addLog(l, { text: t('ev.work_instead') }) } },
    ],
  },

  retryUni: {
    id: 'retryUni', kind: 'big',
    title: () => t('ch.retry.t'),
    text: () => t('ch.retry.x'),
    options: (l) => [
      { label: t('ch.retry.o1'), hint: t('ch.retry.h1', { p: Math.round(Math.min(0.95, uniChance(l) + 0.12) * 100) }), apply: (l) => { l.flags.uniRetry = year(l) + 1; l.stats.knowledge = clamp(l.stats.knowledge + 5); addLog(l, { text: t('ev.retry_prep') }) } },
      { label: t('ch.retry.o2'), apply: (l) => enterCollege(l) },
      { label: t('ch.retry.o3'), apply: (l) => { l.flags.seekWork = true; addLog(l, { text: t('ev.retry_quit') }) } },
    ],
  },

  firstJob: {
    id: 'firstJob', kind: 'big',
    title: () => t('ch.job.t'),
    text: () => t('ch.job.x'),
    options: (l) => {
      const defs = shuffle(availableJobs(l.edu, l.rural, l.stats.knowledge)).slice(0, 3)
      const opts: ChoiceOption[] = defs.map((d) => {
        const job = makeJob(d)
        const v = fmtMoney(jobIncome(job, g(l), l.quintile), true)
        return {
          label: jobTitleOf(d.id, 0),
          hint: t('ch.job.h', { v }) + (d.informal ? ' · ' + t('ch.job.informal') : ''),
          w: d.mult,
          apply: (l: Life) => {
            l.job = job
            l.unemployedYears = 0
            l.flags.seekWork = false
            l.flags.everWorked = true
            addLog(l, { text: t('ev.started_job', { job: lc(jobTitleOf(d.id, 0)) }), tone: 'milestone' })
            if (!l.flags.parentsGift && l.quintile >= 4 && (l.mother.alive || l.father.alive)) {
              l.flags.parentsGift = true
              const gift = g(l) * 0.15 * (l.quintile - 2)
              l.wealth += gift
              addLog(l, { text: t('ev.parents_gift', { money: fmtMoney(gift) }), tone: 'good', money: gift })
            }
          },
        }
      })
      opts.push({ label: t('ch.job.more'), hint: t('ch.job.moreH'), w: 0.2, result: t('ch.job.moreR') })
      return opts
    },
  },

  promotion: {
    id: 'promotion', kind: 'big',
    title: () => t('ch.promo.t'),
    text: (l) => t('ch.promo.x', { job: jobTitleOf(l.job!.id, l.job!.level + 1) }),
    options: () => [
      { label: t('ch.promo.o1'), w: 3, effects: { happiness: 3, health: -2 }, apply: (l) => { l.job!.level++ }, result: (l) => t('ch.promo.r1', { job: lc(jobTitle(l.job!)) }) },
      { label: t('ch.promo.o2'), w: 1, effects: { happiness: 1 }, result: t('ch.promo.r2') },
    ],
  },

  jobOffer: {
    id: 'jobOffer', kind: 'big',
    title: () => t('ch.offer.t'),
    text: (l) => t('ch.offer.x', { job: lc(jobTitleOf(String(l.flags.offerJob), 0)) }),
    options: (l) => {
      const d = jobDef(String(l.flags.offerJob))
      const job = makeJob(d)
      return [
        { label: t('ch.offer.o1'), hint: t('ch.job.h', { v: fmtMoney(jobIncome(job, g(l), l.quintile), true) }), w: 2, effects: { happiness: 2 }, apply: (l) => { l.job = job }, result: t('ch.offer.r1', { job: lc(jobTitleOf(d.id, 0)) }) },
        { label: t('ch.offer.o2'), hint: l.job ? t('ch.job.h', { v: fmtMoney(jobIncome(l.job, g(l), l.quintile), true) }) : undefined, w: 1, result: t('ch.offer.r2') },
      ]
    },
  },

  love: {
    id: 'love', kind: 'big',
    title: () => t('ch.love.t'),
    text: (l) =>
      t('ch.love.x', { how: t('ch.love.how' + int(1, 5)), name: String(l.flags.loveName) }) +
      (l.flags.loveLife ? ' ' + t('ch.love.player', { player: String(l.flags.lovePlayer || '?') }) : ''),
    options: () => [
      { label: t('ch.love.o1'), w: 4, effects: { happiness: 6 }, apply: (l) => startDating(l), result: (l) => t('ch.love.r1', { name: l.partner!.name }) },
      { label: t('ch.love.o2'), w: 1, result: t('ch.love.r2') },
    ],
  },

  marriage: {
    id: 'marriage', kind: 'big',
    title: () => t('ch.marry.t'),
    text: (l) => t('ch.marry.x', { years: dur(l.partner!.years), name: l.partner!.name }),
    options: (l) => [
      opt('marry', 1, { w: 3, effects: { happiness: 8, money: -g(l) * 0.1 }, apply: (l) => { l.partner!.married = true; l.partner!.bond = Math.min(100, l.partner!.bond + 10); if (l.partner!.lifeId) l.flags.bondPending = 'wedding' } }),
      opt('marry', 2, { w: 1.5, apply: (l) => { l.partner!.bond -= 4 } }),
      opt('marry', 3, { w: 0.4, effects: { happiness: -6 }, apply: (l) => breakUp(l) }),
    ],
  },

  baby: {
    id: 'baby', kind: 'big',
    title: () => t('ch.baby.t'),
    text: (l) => t(l.children.length ? 'ch.baby.x2' : 'ch.baby.x', { partner: partnerRef(l) }),
    options: (l) => [
      opt('baby', 1, { w: l.children.length < 2 ? 4 : 1.5, effects: { happiness: 3 }, apply: (l) => { l.flags.babyDue = l.age + 1 } }),
      opt('baby', 2, { w: 1, apply: (l) => { l.flags.babyWait = l.age + 2 } }),
      { label: t(l.children.length ? 'ch.baby.o3b' : 'ch.baby.o3'), w: l.children.length >= 2 ? 3 : 0.4, apply: (l) => { l.flags.noMoreKids = true }, result: t('ch.baby.r3') },
    ],
  },

  migration: {
    id: 'migration', kind: 'big',
    title: () => t('ch.mig.t'),
    text: () => t('ch.mig.x'),
    fact: 'ch.mig.f',
    options: (l) => {
      if (!l.flags.migDest) l.flags.migDest = destinations(l).join(',')
      const ids = String(l.flags.migDest).split(',').filter(Boolean)
      const opts: ChoiceOption[] = ids.map((id) => {
        const d = COUNTRY_BY_ID[id]
        return {
          label: `${d.flag} ${t('ch.mig.go', { country: cName(d) })}`,
          hint: t('ch.mig.h', { x: fmtNum(d.gdp / g(l), 1) }),
          w: 0.6,
          apply: (l: Life) => migrate(l, id),
        }
      })
      opts.push({ label: t('ch.mig.stay'), w: 3, result: t('ch.mig.stayR') })
      return opts
    },
  },

  illness: {
    id: 'illness', kind: 'big',
    title: (l) => t('ill.' + l.flags.illId),
    text: (l) => {
      const cost = treatCost(l, Number(l.flags.illSev))
      return t('ch.ill.x', { text: t('ill.' + l.flags.illId + '.t'), cost: fmtMoney(cost, true), pay: t(g(l) < 10000 ? 'ch.ill.payPoor' : 'ch.ill.payRich') })
    },
    options: (l) => {
      const cost = treatCost(l, Number(l.flags.illSev))
      const rich = g(l) > 30000
      const full = rich ? cost * 0.3 : cost
      return [
        { label: t('ch.ill.o1'), hint: '−' + fmtMoney(full, true), w: 3, apply: (l) => cure(l, 0.85, full) },
        { label: t('ch.ill.o2'), hint: '−' + fmtMoney(cost * 0.25, true), w: 2, apply: (l) => cure(l, 0.6, cost * 0.25) },
        { label: t('ch.ill.o3'), hint: t('ch.ill.h3'), w: rich ? 0.2 : 1, apply: (l) => cure(l, 0.3, 0) },
      ]
    },
  },

  savings: {
    id: 'savings', kind: 'big',
    title: () => t('ch.save.t'),
    text: (l) => t('ch.save.x', { v: fmtMoney(l.wealth) }),
    options: () => [
      opt('save', 1, { w: 2, apply: (l) => { l.flags.invest = 'deposit' } }, true),
      opt('save', 2, { w: 2, apply: (l) => { l.flags.invest = 'balanced' } }, true),
      opt('save', 3, { w: 1, apply: (l) => { l.flags.invest = 'stocks' } }, true),
      opt('save', 4, { w: 1, apply: (l) => { l.flags.invest = 'cash' } }, true),
    ],
  },

  home: {
    id: 'home', kind: 'big',
    title: () => t('ch.home.t'),
    text: (l) => t('ch.home.x', { v: fmtMoney(homePrice(l)) }),
    options: (l) => {
      const price = homePrice(l)
      const opts: ChoiceOption[] = []
      if (l.wealth >= price) opts.push(opt('home', 1, { w: 3, apply: (l) => buyHome(l, price, price) }))
      if (g(l) > 9000) opts.push({ label: t('ch.home.o2'), hint: t('ch.home.h2', { v: fmtMoney(price * 0.2, true) }), w: 2, apply: (l) => buyHome(l, price, price * 0.2, true), result: t('ch.home.r2') })
      else
        opts.push({
          label: t('ch.home.o3'), hint: t('ch.home.h3'), w: 1.5,
          apply: (l) => {
            if (chance(0.25 + l.quintile * 0.12)) {
              buyHome(l, price, Math.max(0, l.wealth * 0.8))
              addLog(l, { text: t('ev.home_help_yes'), tone: 'milestone' })
            } else addLog(l, { text: t('ev.home_help_no') })
          },
        })
      opts.push(opt('home', 4, { w: 1, apply: (l) => { l.flags.homeWait = l.age + 3 } }))
      return opts
    },
  },

  newHobby: {
    id: 'newHobby', kind: 'small',
    title: () => t('ch.newHobby.t'),
    text: () => t('ch.newHobby.x'),
    options: () =>
      shuffle(ADULT_HOBBIES).slice(0, 3).map((h) => ({
        label: t('hobby.' + h),
        effects: { happiness: 3 },
        apply: (l: Life) => { l.hobby = h; l.hobbyLevel = 1 },
        result: t('ch.hobby.r', { hobby: lc(t('hobby.' + h)) }),
      })),
  },

  retirement: {
    id: 'retirement', kind: 'big',
    title: () => t('ch.retire.t'),
    text: () => t('ch.retire.x'),
    options: (l) => [
      opt('retire', 1, { w: l.age >= 65 ? 4 : 1.5, effects: { happiness: 4 }, apply: (l) => { l.retired = true; l.flags.lastIncome = l.income; l.flags.lastJob = l.job!.id; l.flags.lastJobLevel = l.job!.level; l.job = undefined } }),
      opt('retire', 2, { w: 1, apply: (l) => { l.flags.retireWait = l.age + 2 } }),
    ],
  },

  parentCare: {
    id: 'parentCare', kind: 'big',
    title: () => t('ch.care.t'),
    text: (l) => (l.mother.alive ? t('ch.care.xMom', { age: years(l.mother.age), n: l.mother.age }) : t('ch.care.xDad', { age: years(l.father.age), n: l.father.age })),
    options: (l) => [
      opt('care', 1, { w: 2, effects: { relations: 4, happiness: -2, money: -g(l) * 0.05 } }),
      opt('care', 2, { w: l.quintile >= 4 ? 2 : 0.5, effects: { money: -g(l) * 0.3, relations: 1 } }, true),
      opt('care', 3, { w: 1, effects: { relations: -1 } }),
    ],
  },

  elder: {
    id: 'elder', kind: 'big',
    title: () => t('ch.elder.t'),
    text: () => t('ch.elder.x'),
    options: (l) => {
      const o: ChoiceOption[] = []
      if (l.children.some((c) => c.alive)) o.push(opt('elder', 1, { w: 2, effects: { relations: 4, happiness: 2 } }))
      o.push(opt('elder', 2, { w: 2, effects: { happiness: 2 } }))
      if (g(l) > 20000) o.push(opt('elder', 3, { w: 1, effects: { health: 3, relations: -2 } }))
      return o
    },
  },
}

// ——— вспомогательные действия ———

export function uniChance(l: Life) {
  const base = Math.min(0.9, birthCountry(l).tertiary / 100)
  return clamp(base * (0.45 + l.stats.knowledge / 70) * (0.65 + l.quintile * 0.12) * 100, 4, 96) / 100
}

function tryUniversity(l: Life) {
  if (chance(uniChance(l))) {
    l.uniTrack = 'university'
    l.uniYears = 1
    const fee = homeCountry(l).gdp * (l.quintile <= 2 ? 0.05 : 0.15)
    l.wealth -= fee
    ledger(l, t('ledger.tuition'), -fee)
    addLog(l, { text: t('ev.uni_in'), tone: 'milestone' })
  } else {
    l.flags.uniFailed = true
    addLog(l, { text: t('ev.uni_fail'), tone: 'bad' })
    l.stats.happiness = clamp(l.stats.happiness - 5)
  }
}

function enterCollege(l: Life) {
  l.uniTrack = 'college'
  l.uniYears = 1
  addLog(l, { text: t('ev.college_in'), tone: 'milestone' })
}

function startDating(l: Life) {
  const sex = (l.flags.loveSex as 'M' | 'F') ?? (l.sex === 'M' ? 'F' : 'M')
  l.partner = { name: String(l.flags.loveName), sex, age: l.age + int(-3, 4), alive: true, bond: 70, married: false, years: 0 }
  if (l.flags.loveLife) {
    l.partner.lifeId = String(l.flags.loveLife)
    l.partner.player = String(l.flags.lovePlayer || '')
    l.partner.photo = String(l.flags.lovePhoto || '')
    if (Number(l.flags.loveAge) >= 18) l.partner.age = Number(l.flags.loveAge)
    l.partner.bond = 80
    l.flags.bondPending = 'meet'
  }
}

export function breakUp(l: Life) {
  l.partner = undefined
  l.exPartners++
}

function marryEarly(l: Life) {
  const first = pickFirst(homeCountry(l).names, 'M', Math.random)
  l.partner = { name: first, sex: 'M', age: l.age + int(8, 16), alive: true, bond: 35, married: true, years: 0 }
  l.inSchool = false
  l.schoolDropout = true
  l.flags.earlyMarried = true
}

export function prepareLove(l: Life) {
  const sex = l.sex === 'M' ? 'F' : 'M'
  l.flags.loveLife = ''
  // Иногда «любовь» — это персонаж другого живого игрока из той же страны
  if (l.flags.match && chance(0.7)) {
    try {
      const m = JSON.parse(String(l.flags.match)) as { lifeId: string; name: string; sex: 'M' | 'F'; player: string; photo: string; age: number }
      l.flags.loveName = m.name
      l.flags.loveSex = m.sex
      l.flags.loveLife = m.lifeId
      l.flags.lovePlayer = m.player
      l.flags.lovePhoto = m.photo
      l.flags.loveAge = m.age
      l.flags.match = ''
      return
    } catch {
      l.flags.match = ''
    }
  }
  l.flags.loveName = pickFirst(homeCountry(l).names, sex, Math.random)
  l.flags.loveSex = sex
}

function migrate(l: Life, id: string) {
  const from = homeCountry(l)
  const to = COUNTRY_BY_ID[id]
  l.residenceId = id
  l.migratedTo = id
  l.rural = false
  l.cityIdx = int(0, to.cities.length - 1)
  l.flags.migratedAge = l.age
  l.stats.happiness = clamp(l.stats.happiness - 4)
  l.stats.relations = clamp(l.stats.relations - 10)
  l.friends = Math.max(10, l.friends - 30)
  l.baseHazard = calibrate(to.u5, to.le[l.sex === 'M' ? 0 : 1])
  if (l.job) {
    const pool = availableJobs(l.edu === 'none' ? 'none' : 'secondary', false, l.stats.knowledge)
    l.job = makeJob(pick(pool.length ? pool : availableJobs('none', false, 0)))
  }
  addLog(l, { text: t('ev.migrated', { from: cName(from), to: cName(to), city: cCity(to, l.cityIdx) }), tone: 'milestone' })
}

function cure(l: Life, pSuccess: number, cost: number) {
  l.wealth -= cost
  const sev = Number(l.flags.illSev)
  const id = String(l.flags.illId)
  if (chance(pSuccess + (l.stats.health - 50) / 300)) {
    l.stats.health = clamp(l.stats.health - sev * 6)
    l.flags.illness = 0
    addLog(l, { text: t('ev.cured', { ill: lc(t('ill.' + id)) }), tone: 'good', money: cost ? -cost : undefined })
  } else {
    l.stats.health = clamp(l.stats.health - sev * 25)
    l.flags.illness = sev
    if (sev >= 0.6) l.chronic.push(id)
    addLog(l, { text: t('ev.not_cured'), tone: 'bad', money: cost ? -cost : undefined })
  }
}

export const homePrice = (l: Life) => homeCountry(l).gdp * (l.rural ? 2.5 : 4.5)

function buyHome(l: Life, price: number, pay: number, mortgage = false) {
  l.wealth -= pay
  ledger(l, t(mortgage ? 'ledger.downpay' : 'ledger.house'), -pay)
  l.ownsHome = true
  l.homeValue = price
  if (mortgage) l.flags.mortgage = price - pay
}

export function chooseOption(l: Life, id: string, o: ChoiceOption, auto: boolean) {
  const def = CHOICES[id]
  const title = typeof def.title === 'function' ? def.title(l) : def.title
  addLog(l, { text: title, fact: `${t(auto ? 'life.decision.auto' : 'life.decision.label')}: ${o.label}`, tone: 'decision' })
  if (o.effects) {
    for (const k of ['health', 'happiness', 'knowledge', 'relations'] as const) {
      if (o.effects[k]) l.stats[k] = clamp(l.stats[k] + o.effects[k]!)
    }
    if (o.effects.money && l.age >= 16) {
      l.wealth += o.effects.money
      ledger(l, o.label, o.effects.money)
    }
  }
  o.apply?.(l)
  if (o.result) addLog(l, { text: typeof o.result === 'function' ? o.result(l) : o.result })
  if (id === 'migration') l.flags.migDest = ''
}

export const autoPick = (opts: ChoiceOption[]) => pickWeighted(opts, (o) => o.w ?? 1)

export function pickIllness(l: Life) {
  const pool = ILLNESSES.filter((i) => l.age >= i.ages[0] && l.age <= i.ages[1] && (!i.poorOnly || homeCountry(l).gdp < 15000))
  const ill = pick(pool)
  l.flags.illId = ill.id
  l.flags.illSev = ill.severity
}

export function childName(l: Life, sex: 'M' | 'F') {
  const set = homeCountry(l).names
  const first = pickFirst(set, sex, Math.random)
  return joinName(set, first, familyName(set, l.last, sex))
}

