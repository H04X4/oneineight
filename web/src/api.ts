import { tg } from './telegram'

let token = ''
try {
  token = localStorage.getItem('1in8b.session') ?? sessionStorage.getItem('session') ?? ''
} catch {
  // приватный режим — токен живёт только в памяти
}

function keep(t: string) {
  token = t
  try {
    localStorage.setItem('1in8b.session', t)
  } catch {
    // ок
  }
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), { status: res.status, data })
  return data as T
}

export interface Session {
  token: string
  user: { id: string; name: string; telegram: boolean }
  captcha: boolean
  lang?: string
  admin?: boolean
}

export async function login(): Promise<Session> {
  const s = await call<Session>('/api/auth/session', { method: 'POST', body: JSON.stringify({ initData: tg()?.initData ?? '' }) })
  keep(s.token)
  return s
}

export interface Challenge {
  id: string
  kind: string
  tiles: string[]
}

export const newChallenge = () => call<Challenge>('/api/captcha/challenge', { method: 'POST' })

export async function verifyChallenge(id: string, picks: number[]) {
  const r = await call<{ ok: boolean; token?: string; retry?: boolean }>('/api/captcha/verify', { method: 'POST', body: JSON.stringify({ id, picks }) })
  if (r.ok && r.token) keep(r.token)
  return r
}

export interface Profile {
  lang?: string
  currency?: string
  minutes?: number
  myCountry?: string
  onboarded?: boolean
  lives?: number
}

export const getProfile = () => call<Profile>('/api/users/me')
export const saveProfile = (p: Profile) => call<Profile>('/api/users/me', { method: 'PATCH', body: JSON.stringify(p) })
export const startLife = (life: unknown) => call<{ ok: boolean }>('/api/users/me/lives/start', { method: 'POST', body: JSON.stringify(life) })
export const postLife = (life: unknown) => call<{ ok: boolean }>('/api/users/me/lives', { method: 'POST', body: JSON.stringify(life) })
export const getStats = () => call<{ living: number; lives: number }>('/api/users/stats')

export const checkChannel = () => call<{ subscribed: boolean; skip?: boolean; channel: string; url: string }>('/api/auth/channel', { method: 'POST' })
export const getAdmin = () => call<Record<string, unknown>>('/api/users/admin')
export const beat = (b: { id: string; age: number; residence: string; city: number }) => call('/api/users/me/lives/beat', { method: 'POST', body: JSON.stringify(b) })

export interface Match {
  lifeId: string
  name: string
  sex: 'M' | 'F'
  age: number
  city: number
  player: string
  photo: string
}
export const findMatch = (q: { country: string; city: number; sex: string; age: number }) =>
  call<{ found: boolean; match?: Match }>(`/api/users/me/match?country=${q.country}&city=${q.city}&sex=${q.sex}&age=${q.age}`)
export const sendBond = (b: { kind: 'meet' | 'wedding'; lifeId: string; otherLifeId: string; country: string; city: number }) =>
  call('/api/users/me/bonds', { method: 'POST', body: JSON.stringify(b) })
export interface Bond {
  kind: 'meet' | 'wedding'
  myLife: string
  lifeId: string
  name: string
  sex: 'M' | 'F'
  age: number
  player: string
  photo: string
  city: number
}
export const getBonds = () => call<Bond[]>('/api/users/me/bonds')
export const shareImage = (png: string, caption: string) =>
  call<{ url: string; preparedId?: string; error?: string }>('/api/users/me/share', { method: 'POST', body: JSON.stringify({ png, caption }) })
