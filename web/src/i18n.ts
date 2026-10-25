import en from './locales/en'

export type Lang =
  | 'en' | 'ko' | 'ja' | 'zh-Hant' | 'zh-Hans' | 'vi' | 'fr' | 'th'
  | 'es' | 'de' | 'pt' | 'ru' | 'tr' | 'id' | 'it'

export interface PluralForms {
  zero?: string
  one?: string
  two?: string
  few?: string
  many?: string
  other: string
}

export type Dict = Record<string, string | PluralForms>

/** Порядок — как на оригинальном сайте */
export const LANGS: { id: Lang; native: string; english: string; flag: string; intl: string }[] = [
  { id: 'en', native: 'English', english: 'English', flag: '🇬🇧', intl: 'en-US' },
  { id: 'ko', native: '한국어', english: 'Korean', flag: '🇰🇷', intl: 'ko-KR' },
  { id: 'ja', native: '日本語', english: 'Japanese', flag: '🇯🇵', intl: 'ja-JP' },
  { id: 'zh-Hant', native: '繁體中文', english: 'Traditional Chinese', flag: '🇹🇼', intl: 'zh-TW' },
  { id: 'zh-Hans', native: '简体中文', english: 'Simplified Chinese', flag: '🇨🇳', intl: 'zh-CN' },
  { id: 'vi', native: 'Tiếng Việt', english: 'Vietnamese', flag: '🇻🇳', intl: 'vi-VN' },
  { id: 'fr', native: 'Français', english: 'French', flag: '🇫🇷', intl: 'fr-FR' },
  { id: 'th', native: 'ไทย', english: 'Thai', flag: '🇹🇭', intl: 'th-TH' },
  { id: 'es', native: 'Español', english: 'Spanish', flag: '🇪🇸', intl: 'es-ES' },
  { id: 'de', native: 'Deutsch', english: 'German', flag: '🇩🇪', intl: 'de-DE' },
  { id: 'pt', native: 'Português', english: 'Portuguese', flag: '🇧🇷', intl: 'pt-BR' },
  { id: 'ru', native: 'Русский', english: 'Russian', flag: '🇷🇺', intl: 'ru-RU' },
  { id: 'tr', native: 'Türkçe', english: 'Turkish', flag: '🇹🇷', intl: 'tr-TR' },
  { id: 'id', native: 'Bahasa Indonesia', english: 'Indonesian', flag: '🇮🇩', intl: 'id-ID' },
  { id: 'it', native: 'Italiano', english: 'Italian', flag: '🇮🇹', intl: 'it-IT' },
]

const loaders = import.meta.glob<{ default: Dict }>(['./locales/*.ts', '!./locales/en.ts'])

const dicts: Partial<Record<Lang, Dict>> = { en }
let current: Lang = 'en'
let intl = 'en-US'
let pluralRules = new Intl.PluralRules(intl)

export async function setLang(l: Lang) {
  if (!dicts[l]) {
    const load = loaders[`./locales/${l}.ts`]
    if (load) dicts[l] = (await load()).default
  }
  current = l
  intl = LANGS.find((x) => x.id === l)?.intl ?? 'en-US'
  pluralRules = new Intl.PluralRules(intl)
  document.documentElement.lang = intl
}

export const getLang = () => current
export const getIntl = () => intl

type Params = Record<string, string | number>

function fill(s: string, p?: Params) {
  if (!p) return s
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in p ? String(p[k]) : m))
}

/** Перевод по ключу с подстановкой {параметров}. Для множественного числа передайте n. */
export function t(key: string, p?: Params): string {
  const v = dicts[current]?.[key] ?? en[key]
  if (v === undefined) return key
  if (typeof v === 'string') return fill(v, p)
  const n = Number(p?.n ?? 0)
  const form = pluralRules.select(n) as keyof PluralForms
  return fill(v[form] ?? v.other, { ...p, n: fmtNum(n, Number.isInteger(n) ? 0 : 1) })
}

/** Есть ли перевод ключа в текущем языке */
export const has = (key: string) => dicts[current]?.[key] !== undefined

export function fmtNum(n: number, digits = 0) {
  return n.toLocaleString(intl, { maximumFractionDigits: digits, minimumFractionDigits: digits })
}

export const years = (n: number) => t('u.years', { n })
/** Длительность («5 лет» как срок): в некоторых языках это другое слово, чем возраст */
export const dur = (n: number) => t(has('u.dur') ? 'u.dur' : 'u.years', { n })

/** Строчные буквы там, где это уместно: в немецком существительные остаются с заглавной */
export const lc = (s: string) => (current === 'de' ? s : s.toLocaleLowerCase(intl))

export function detectLang(): Lang {
  const fromUrl = new URLSearchParams(location.search).get('lang')
  if (fromUrl && LANGS.some((l) => l.id === fromUrl)) return fromUrl as Lang
  const code = (window.Telegram?.WebApp?.initDataUnsafe?.user?.language_code || navigator.language || 'en').toLowerCase()
  if (code.startsWith('zh')) return /tw|hk|mo|hant/.test(code) ? 'zh-Hant' : 'zh-Hans'
  if (/^(ru|uk|be|kk|uz|ky|tg|hy|az|ka)/.test(code)) return 'ru'
  const short = code.slice(0, 2)
  const hit = LANGS.find((l) => l.id === short)
  return hit ? hit.id : 'en'
}

const regionNames = new Map<string, Intl.DisplayNames>()
export function regionName(code: string) {
  let dn = regionNames.get(intl)
  if (!dn) {
    dn = new Intl.DisplayNames([intl], { type: 'region' })
    regionNames.set(intl, dn)
  }
  return dn.of(code) ?? code
}
