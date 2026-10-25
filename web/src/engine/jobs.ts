import { has, t } from '../i18n'
import type { EduLevel, Job } from './types'
import { normal } from './random'

export interface JobDef {
  id: string
  tier: number
  mult: number
  informal?: boolean
  rural?: boolean
  urban?: boolean
  /** нужен высокий уровень знаний */
  minKnowledge?: number
}

export const JOBS: JobDef[] = [
  { id: 'farm', tier: 0, mult: 0.45, informal: true, rural: true },
  { id: 'herder', tier: 0, mult: 0.4, informal: true, rural: true },
  { id: 'laborer', tier: 0, mult: 0.5, informal: true },
  { id: 'vendor', tier: 0, mult: 0.5, informal: true, urban: true },
  { id: 'domestic', tier: 0, mult: 0.42, informal: true, urban: true },
  { id: 'farmer', tier: 1, mult: 0.7, rural: true },
  { id: 'factory', tier: 1, mult: 0.8 },
  { id: 'driver', tier: 1, mult: 0.85 },
  { id: 'builder', tier: 1, mult: 0.8 },
  { id: 'shop', tier: 1, mult: 0.72, urban: true },
  { id: 'cook', tier: 1, mult: 0.8 },
  { id: 'tailor', tier: 1, mult: 0.7 },
  { id: 'office', tier: 2, mult: 1.1 },
  { id: 'electrician', tier: 2, mult: 1.15 },
  { id: 'mechanic', tier: 2, mult: 1.1 },
  { id: 'police', tier: 2, mult: 1.15 },
  { id: 'nurse', tier: 2, mult: 1.1 },
  { id: 'sales', tier: 2, mult: 1.2, urban: true },
  { id: 'hair', tier: 2, mult: 0.95 },
  { id: 'teacher', tier: 3, mult: 1.3 },
  { id: 'engineer', tier: 3, mult: 1.9 },
  { id: 'accountant', tier: 3, mult: 1.6 },
  { id: 'dev', tier: 3, mult: 2.3, urban: true, minKnowledge: 55 },
  { id: 'doctor', tier: 3, mult: 2.4, minKnowledge: 65 },
  { id: 'lawyer', tier: 3, mult: 2.1, urban: true, minKnowledge: 55 },
  { id: 'architect', tier: 3, mult: 1.9, urban: true },
  { id: 'designer', tier: 3, mult: 1.6, urban: true },
  { id: 'scientist', tier: 3, mult: 1.7, minKnowledge: 65 },
]

export function eduTier(edu: EduLevel): number {
  switch (edu) {
    case 'none':
    case 'primary':
      return 0
    case 'secondary':
      return 1
    case 'high':
    case 'college':
      return 2
    default:
      return 3
  }
}

export function availableJobs(edu: EduLevel, rural: boolean, knowledge: number): JobDef[] {
  const tier = eduTier(edu)
  return JOBS.filter(
    (j) =>
      j.tier <= tier &&
      j.tier >= Math.max(0, tier - 1) &&
      !(j.rural && !rural) &&
      !(j.urban && rural && j.tier < 3) &&
      (j.minKnowledge ?? 0) <= knowledge + 10,
  )
}

export function jobDef(id: string) {
  return JOBS.find((j) => j.id === id)!
}

export function jobTitleOf(id: string, level: number) {
  const key = `job.${id}.${level}`
  if (has(key) || level === 0) return t(key)
  return t('job.lvl' + level, { job: t(`job.${id}.0`) })
}

export const jobTitle = (j: Job) => jobTitleOf(j.id, j.level)

export function makeJob(def: JobDef, startLevel = 0): Job {
  return {
    id: def.id,
    tier: def.tier,
    mult: def.mult * Math.exp(normal(0, 0.18)),
    informal: !!def.informal,
    years: 0,
    level: startLevel,
  }
}

const LEVEL_BOOST = [1, 1.4, 2]

/** Годовой доход в $ ППС */
export function jobIncome(job: Job, gdp: number, quintile: number) {
  const exp = 0.72 + 0.025 * Math.min(job.years, 16)
  const familyEdge = 0.9 + quintile * 0.04
  const poorCountryInformal = job.informal && gdp < 15000 ? 0.85 : 1
  const floor = gdp * 0.22
  return Math.max(floor, gdp * 0.62 * job.mult * LEVEL_BOOST[job.level] * exp * familyEdge * poorCountryInformal)
}
