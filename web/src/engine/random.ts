export const rnd = () => Math.random()

export const chance = (p: number) => Math.random() < p

export const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v))

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

export function pickWeighted<T>(items: readonly T[], weight: (t: T) => number): T {
  const total = items.reduce((s, t) => s + Math.max(0, weight(t)), 0)
  let r = Math.random() * total
  for (const t of items) {
    r -= Math.max(0, weight(t))
    if (r <= 0) return t
  }
  return items[items.length - 1]
}

export function normal(mean = 0, sd = 1) {
  const u = 1 - Math.random()
  const v = Math.random()
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

export function int(lo: number, hi: number) {
  return lo + Math.floor(Math.random() * (hi - lo + 1))
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
