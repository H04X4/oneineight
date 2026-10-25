import { birthCountry, eduName, fmtMoney, homeCountry } from '../engine/core'
import { jobTitle, jobTitleOf } from '../engine/jobs'
import { causeText } from '../engine/sim'
import type { Life, LogEntry } from '../engine/types'
import { cName } from '../data/countries'
import { fmtPopulation, worldPopulation } from '../data/population'
import { getIntl, t, years } from '../i18n'

const REGION_COLORS: Record<string, [string, string]> = {
  south_asia: ['#ffb347', '#ff375f'],
  east_asia: ['#ff6a5c', '#bf5af2'],
  se_asia: ['#34d399', '#0a84ff'],
  africa_west: ['#ffd60a', '#ff7a1a'],
  africa_central: ['#5be37a', '#0f9d58'],
  africa_east: ['#ffb347', '#2fb457'],
  africa_south: ['#64d2ff', '#30a46c'],
  mena: ['#ffcf5c', '#ff5e7a'],
  europe: ['#5ac8fa', '#5e5ce6'],
  cis: ['#7f7bff', '#ff375f'],
  latam: ['#30d158', '#ffcc00'],
  north_america: ['#409cff', '#ff375f'],
  oceania: ['#64d2ff', '#0a84ff'],
}

const FONT = '-apple-system, "SF Pro Display", "Helvetica Neue", "Segoe UI", Roboto, "Noto Sans", sans-serif'
const ROUNDED = 'ui-rounded, "SF Pro Rounded", -apple-system, "Nunito", "Segoe UI", sans-serif'

/** Лучшие моменты жизни: отмеченные, вехи, решения, сильные события — не больше двух на год */
export function topMoments(life: Life, n = 10): LogEntry[] {
  const score = (e: LogEntry) => {
    let s = 0
    if (e.starred) s += 100
    if (e.tone === 'milestone') s += 40
    if (e.tone === 'good') s += 20
    if (e.tone === 'bad') s += 16
    if (e.tone === 'decision') s += 6
    if (e.tone === 'milestone' && /\d\s?%/.test(e.text)) s -= 35 // строки со статистикой выживаемости
    if (e.money) s += 3
    return s
  }
  const perAge = new Map<number, number>()
  const out: LogEntry[] = []
  for (const e of [...life.log].sort((a, b) => score(b) - score(a))) {
    if (score(e) <= 0 || e.tone === 'decision') continue
    const k = perAge.get(e.age) ?? 0
    if (k >= 2) continue
    perAge.set(e.age, k + 1)
    out.push(e)
    if (out.length >= n) break
  }
  return out.sort((a, b) => a.age - b.age || a.id - b.id)
}

/** Слова с разделителями; Segmenter умеет делить японский, китайский и тайский без пробелов */
function tokens(text: string): string[] {
  if (typeof Intl.Segmenter === 'function') return Array.from(new Intl.Segmenter(getIntl(), { granularity: 'word' }).segment(text), (s) => s.segment)
  return text.split(/(\s+)/)
}

const CLOSING = /^[，。、！？：；）」』》〉…,.!?:;)\]]/

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number) {
  const lines: string[] = []
  let line = ''
  let cut = false
  outer: for (const tok of tokens(text)) {
    // кусок шире строки режем по символам
    for (const p of ctx.measureText(tok).width > maxW ? Array.from(tok) : [tok]) {
      // знак препинания не начинает строку, даже если чуть вылезает
      if (line.trim() && !CLOSING.test(p) && ctx.measureText(line + p).width > maxW) {
        lines.push(line.trim())
        line = ''
        if (lines.length === maxLines) {
          cut = true
          break outer
        }
      }
      if (line || p.trim()) line += p
    }
  }
  if (!cut && line.trim()) lines.push(line.trim())
  if (cut) {
    let last = lines[maxLines - 1]
    while (ctx.measureText(last + '…').width > maxW && last.length) last = last.slice(0, -1)
    lines[maxLines - 1] = last.trimEnd() + '…'
  }
  return lines
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Рисует карточку жизни 1080×1350 и возвращает PNG data URL */
export async function renderLifeCard(life: Life): Promise<string> {
  const W = 1080
  const H = 1350
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')!
  const c = birthCountry(life)
  const hc = homeCountry(life)
  const [c1, c2] = REGION_COLORS[c.region] ?? ['#5ac8fa', '#5e5ce6']

  // Фон
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, c1)
  g.addColorStop(1, c2)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.beginPath()
  ctx.arc(W - 120, 160, 300, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(80, H - 220, 220, 0, Math.PI * 2)
  ctx.fill()

  const pad = 80
  ctx.fillStyle = '#fff'
  ctx.textBaseline = 'alphabetic'

  // Шапка
  ctx.font = `700 30px ${FONT}`
  ctx.globalAlpha = 0.9
  ctx.fillText(`1 / ${fmtPopulation(worldPopulation())}`, pad, 110)
  ctx.globalAlpha = 1
  ctx.font = `110px ${FONT}`
  ctx.fillText(c.flag, pad - 6, 250)
  ctx.font = `800 84px ${ROUNDED}`
  const nameLines = wrap(ctx, life.name, W - pad * 2, 2)
  nameLines.forEach((l, i) => ctx.fillText(l, pad, 360 + i * 92))
  let y = 360 + (nameLines.length - 1) * 92 + 64
  ctx.font = `600 36px ${FONT}`
  ctx.globalAlpha = 0.92
  const place = hc.id !== c.id ? `${cName(c)} → ${hc.flag} ${cName(hc)}` : cName(c)
  ctx.fillText(`${life.birthYear} — ${life.birthYear + (life.deathAge ?? life.age)} · ${place}`, pad, y)
  ctx.globalAlpha = 1

  // Прожитые годы
  y += 190
  const age = life.deathAge ?? life.age
  ctx.font = `800 210px ${ROUNDED}`
  ctx.fillText(String(age), pad - 8, y)
  const ageW = ctx.measureText(String(age)).width
  ctx.font = `700 40px ${FONT}`
  ctx.globalAlpha = 0.92
  ctx.fillText(years(age).replace(/^[\d\s,.]+/, ''), pad + ageW + 16, y - 24)
  ctx.font = `500 30px ${FONT}`
  ctx.fillText(t('share.lived'), pad + ageW + 16, y - 70)
  ctx.globalAlpha = 1

  // Сетка жизни
  const cell = 26
  const gap = 8
  const cols = 30
  const total = Math.max(age + 1, Math.round(life.expectancy))
  const gx = pad
  let gy = y + 50
  const byAge = new Map(life.years.map((r) => [r.age, r.happiness]))
  for (let a = 0; a < Math.min(total, 120); a++) {
    const col = a % cols
    const row = Math.floor(a / cols)
    const hap = byAge.get(a)
    ctx.fillStyle = hap === undefined ? 'rgba(255,255,255,0.18)' : `rgba(255,255,255,${0.35 + (hap / 100) * 0.65})`
    rr(ctx, gx + col * (cell + gap), gy + row * (cell + gap), cell, cell, 7)
    ctx.fill()
  }
  gy += Math.ceil(Math.min(total, 120) / cols) * (cell + gap) + 40

  // Карточки фактов
  const lastJob = life.job ? jobTitle(life.job) : life.flags.lastJob ? jobTitleOf(String(life.flags.lastJob), Number(life.flags.lastJobLevel ?? 0)) : '—'
  const facts: [string, string][] = [
    [t('end.edu'), eduName(life.edu)],
    [t('end.job'), lastJob],
    [t('end.kids'), String(life.children.length)],
    [t('end.cause'), causeText(life.deathCause ?? 'cause.old')],
  ]
  const fw = (W - pad * 2 - 20) / 2
  const fh = 128
  facts.forEach(([k, v], i) => {
    const fx = pad + (i % 2) * (fw + 20)
    const fy = gy + Math.floor(i / 2) * (fh + 20)
    ctx.fillStyle = 'rgba(255,255,255,0.18)'
    rr(ctx, fx, fy, fw, fh, 28)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.globalAlpha = 0.85
    ctx.font = `600 26px ${FONT}`
    ctx.fillText(k.toUpperCase(), fx + 26, fy + 44)
    ctx.globalAlpha = 1
    ctx.font = `700 36px ${FONT}`
    const vl = wrap(ctx, v, fw - 52, 1)
    ctx.fillText(vl[0] ?? '', fx + 26, fy + 94)
  })
  gy += fh * 2 + 20 + 50

  // Пара лучших моментов
  const moments = topMoments(life, 2)
  ctx.font = `600 32px ${FONT}`
  for (const m of moments) {
    if (gy > H - 170) break
    const lines = wrap(ctx, m.text, W - pad * 2 - 110, 2)
    ctx.globalAlpha = 0.8
    ctx.font = `800 34px ${ROUNDED}`
    ctx.fillText(String(m.age), pad, gy)
    ctx.globalAlpha = 1
    ctx.font = `600 32px ${FONT}`
    lines.forEach((l, i) => ctx.fillText(l, pad + 90, gy + i * 42))
    gy += lines.length * 42 + 26
  }

  // Подвал
  ctx.fillStyle = 'rgba(0,0,0,0.18)'
  ctx.fillRect(0, H - 110, W, 110)
  ctx.fillStyle = '#ff375f'
  ctx.beginPath()
  ctx.arc(pad + 12, H - 55, 12, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = `700 32px ${FONT}`
  ctx.fillText(`${t('share.cta')} · @oneineight_app`, pad + 40, H - 44)
  if (life.wealth && age >= 18) {
    ctx.textAlign = 'right'
    ctx.globalAlpha = 0.85
    ctx.font = `600 28px ${FONT}`
    ctx.fillText(fmtMoney(life.wealth + life.homeValue, true), W - pad, H - 44)
    ctx.textAlign = 'left'
    ctx.globalAlpha = 1
  }
  return cv.toDataURL('image/png')
}
