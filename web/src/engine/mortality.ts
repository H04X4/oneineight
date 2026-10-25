// Таблица смертности: детская смертность из u5, взрослая — закон Гомперца–Мейкхема,
// откалиброванный так, чтобы ожидаемая продолжительность жизни совпадала со статистикой.

const MAX_AGE = 120

function slopeFor(le: number) {
  return 0.072 + 0.018 * Math.min(1, Math.max(0, (le - 55) / 30))
}

function background(u5: number) {
  return 0.0004 + 0.000025 * u5
}

export function baseQ(age: number, u5: number, le: number, b: number) {
  if (age === 0) return (u5 / 1000) * 0.72
  if (age < 5) return ((u5 / 1000) * 0.28) / 4
  return Math.min(1, background(u5) + b * Math.exp(slopeFor(le) * age))
}

export function survival(u5: number, le: number, b: number): number[] {
  const l = [1]
  for (let x = 0; x < MAX_AGE; x++) l.push(l[x] * (1 - baseQ(x, u5, le, b)))
  return l
}

function expectancy(u5: number, le: number, b: number) {
  const l = survival(u5, le, b)
  let e = 0
  for (let x = 0; x < MAX_AGE; x++) e += (l[x] + l[x + 1]) / 2
  return e
}

const cache = new Map<string, number>()

/** Подбирает параметр b так, чтобы ожидаемая продолжительность жизни = le */
export function calibrate(u5: number, le: number): number {
  const key = `${u5}|${le}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  let lo = Math.log(1e-8)
  let hi = Math.log(1e-1)
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2
    if (expectancy(u5, le, Math.exp(mid)) > le) lo = mid
    else hi = mid
  }
  const b = Math.exp((lo + hi) / 2)
  cache.set(key, b)
  return b
}

/** Случайный возраст смерти по таблице (для сверстников) */
export function sampleDeathAge(u5: number, le: number): number {
  const b = calibrate(u5, le)
  for (let x = 0; x < MAX_AGE; x++) {
    if (Math.random() < baseQ(x, u5, le, b)) return x
  }
  return MAX_AGE
}

export function survivalCurve(u5: number, le: number) {
  return survival(u5, le, calibrate(u5, le))
}
