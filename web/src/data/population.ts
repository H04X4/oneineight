// Население Земли на 1 июля — ООН, World Population Prospects 2024 (средний вариант)
const ANCHORS: [number, number][] = [
  [Date.UTC(2024, 6, 1), 8_161_972_572],
  [Date.UTC(2025, 6, 1), 8_231_613_070],
  [Date.UTC(2026, 6, 1), 8_300_678_395],
  [Date.UTC(2027, 6, 1), 8_369_544_604],
]

/** Сколько людей живёт на Земле прямо сейчас: линейно между опорными датами ООН */
export function worldPopulation(ms = Date.now()): number {
  let i = 1
  while (i < ANCHORS.length - 1 && ms > ANCHORS[i][0]) i++
  const [t0, p0] = ANCHORS[i - 1]
  const [t1, p1] = ANCHORS[i]
  return p0 + ((p1 - p0) * (ms - t0)) / (t1 - t0)
}

/** 8 322 561 234 — с узкими неразрывными пробелами, чтобы число не переносилось */
export const fmtPopulation = (n: number) => Math.floor(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
