import type { Life } from './engine/types'
import type { Lang } from './i18n'
import type { Currency } from './engine/core'

export interface Prefs {
  lang?: Lang
  currency: Currency
  minutes: number
  myCountry: string
  pauses: boolean
  onboarded: boolean
}

export interface MemorialEntry {
  id: string
  name: string
  countryId: string
  flag: string
  birthYear: number
  deathYear: number
  age: number
  cause: string
  epitaph?: string
}

const K = { prefs: '1in8b.prefs', life: '1in8b.life', memorial: '1in8b.memorial' }

function read<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key)
    return v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, v: unknown) {
  try {
    if (v === null) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // хранилище недоступно — играем без сохранений
  }
}

export const loadPrefs = (): Prefs => ({ currency: 'rub', minutes: 15, myCountry: 'RU', pauses: true, onboarded: false, ...read<Partial<Prefs>>(K.prefs, {}) })
export const savePrefs = (p: Prefs) => write(K.prefs, p)

export const loadLife = (version: number): Life | null => {
  const l = read<Life | null>(K.life, null)
  return l && l.version === version && !l.dead ? l : null
}
export const saveLife = (l: Life | null) => write(K.life, l)

export const loadMemorial = () => read<MemorialEntry[]>(K.memorial, [])
export function addMemorial(e: MemorialEntry) {
  const list = loadMemorial().filter((x) => x.id !== e.id)
  list.unshift(e)
  write(K.memorial, list.slice(0, 50))
}

export function resetAll() {
  write(K.life, null)
  write(K.memorial, null)
}
