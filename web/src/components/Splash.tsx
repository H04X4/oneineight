import { useEffect, useRef, useState } from 'react'
import { COORDS, COUNTRIES } from '../data/countries'
import { fmtPopulation, worldPopulation } from '../data/population'
import type { Lang } from '../i18n'
import { DOTS, N, vec } from './Globe'

/**
 * Заставка: Земля в темноте, огни людей расходятся из Восточной Африки
 * по Евразии, в Австралию и через Берингию в Америку, а счётчик растёт
 * до настоящего населения Земли и дальше тикает вживую.
 * Лежит поверх приложения, пока оно грузится, потом растворяется в главный экран.
 */

const PHRASES: Record<Lang, [string, string]> = {
  en: ['Humanity is spreading across the Earth', 'Preparing your life'],
  ko: ['인류가 지구 곳곳으로 퍼져 나갑니다', '당신의 인생을 준비하는 중'],
  ja: ['人類が地球に広がっていく', 'あなたの人生を準備中'],
  'zh-Hant': ['人類正遍布地球', '正在準備你的人生'],
  'zh-Hans': ['人类正遍布地球', '正在准备你的人生'],
  vi: ['Loài người lan khắp Trái Đất', 'Đang chuẩn bị cuộc đời bạn'],
  fr: ['L’humanité se répand sur la Terre', 'Votre vie se prépare'],
  th: ['มนุษย์กำลังกระจายไปทั่วโลก', 'กำลังเตรียมชีวิตของคุณ'],
  es: ['La humanidad se extiende por la Tierra', 'Preparando tu vida'],
  de: ['Die Menschheit breitet sich aus', 'Dein Leben wird vorbereitet'],
  pt: ['A humanidade se espalha pela Terra', 'Preparando sua vida'],
  ru: ['Человечество расселяется по Земле', 'Готовим вашу жизнь'],
  tr: ['İnsanlık Dünya’ya yayılıyor', 'Hayatın hazırlanıyor'],
  id: ['Manusia menyebar ke seluruh Bumi', 'Menyiapkan hidupmu'],
  it: ['L’umanità si diffonde sulla Terra', 'Prepariamo la tua vita'],
}

const RAD = Math.PI / 180
const BUCKETS = 8 // точки рисуем пачками по глубине — несколько заливок вместо тысяч
const ang = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])))
const hash = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

// Когда загорается каждая точка (0…1): расстояние по пути миграции от Восточной Африки
const ORIGIN = vec(36, 3)
const BERING = vec(-169, 65)
const SETTLE = new Float32Array(N)
const CITIES = COUNTRIES.filter((c) => COORDS[c.id]).map((c) => {
  const [lat, lon] = COORDS[c.id]
  return { v: vec(lon, lat), lon, w: Math.sqrt(c.births), s: 0 }
})
{
  const viaBering = ang(ORIGIN, BERING)
  const dist = (p: ArrayLike<number>, lon: number) => (lon < -25 ? viaBering + ang(BERING, p) : ang(ORIGIN, p))
  let max = 0
  for (let i = 0; i < N; i++) {
    const p = DOTS.subarray(i * 3, i * 3 + 3)
    SETTLE[i] = dist(p, Math.atan2(p[0], p[2]) / RAD)
    max = Math.max(max, SETTLE[i])
  }
  for (let i = 0; i < N; i++) SETTLE[i] = (SETTLE[i] / max) * 0.93 + hash(i) * 0.07
  const wMax = Math.max(...CITIES.map((c) => c.w))
  for (const c of CITIES) {
    c.s = (dist(c.v, c.lon) / max) * 0.93 + 0.04
    c.w /= wMax
  }
}

/* Камера следует за фронтом заселения. Гладкий кубический сплайн через опорные точки:
   скорость камеры меняется плавно, без остановок на каждой точке. */
const CAM_W = [0, 0.22, 0.4, 0.52, 0.75, 1]
const CAM_LON = [30, 70, 125, 185, 258, 292]
const CAM_TILT = [4, 18, 22, 34, 22, -6]

function tangents(xs: number[], ys: number[], monotone: boolean) {
  const n = xs.length
  const d = xs.slice(0, -1).map((x, i) => (ys[i + 1] - ys[i]) / (xs[i + 1] - x))
  const m = xs.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : (d[i - 1] + d[i]) / 2))
  if (monotone)
    for (let i = 0; i < n - 1; i++) {
      // Фритч — Карлсон: без перелётов назад
      const a = m[i] / d[i]
      const b = m[i + 1] / d[i]
      const s = a * a + b * b
      if (s > 9) {
        const k = 3 / Math.sqrt(s)
        m[i] = k * a * d[i]
        m[i + 1] = k * b * d[i]
      }
    }
  return m
}
const M_LON = tangents(CAM_W, CAM_LON, true)
const M_TILT = tangents(CAM_W, CAM_TILT, false)
function spline(ys: number[], ms: number[], w: number) {
  let i = 0
  while (i < CAM_W.length - 2 && w > CAM_W[i + 1]) i++
  const h = CAM_W[i + 1] - CAM_W[i]
  const s = Math.max(0, Math.min(1, (w - CAM_W[i]) / h))
  const s2 = s * s
  const s3 = s2 * s
  return (2 * s3 - 3 * s2 + 1) * ys[i] + (s3 - 2 * s2 + s) * h * ms[i] + (-2 * s3 + 3 * s2) * ys[i + 1] + (s3 - s2) * h * ms[i + 1]
}

function glowSprite(rgb: string) {
  const s = document.createElement('canvas')
  s.width = s.height = 64
  const g = s.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, `rgba(${rgb},0.95)`)
  grad.addColorStop(0.25, `rgba(${rgb},0.45)`)
  grad.addColorStop(1, `rgba(${rgb},0)`)
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return s
}

export function Splash({ lang, ready, onGone }: { lang: Lang; ready: boolean; onGone: () => void }) {
  const starsRef = useRef<HTMLCanvasElement>(null)
  const globeRef = useRef<HTMLCanvasElement>(null)
  const countRef = useRef<HTMLDivElement>(null)
  const st = useRef({ speed: 1, populated: false, ready, leaving: false })
  const [phase, setPhase] = useState<'grow' | 'wait' | 'out'>('grow')
  st.current.ready = ready

  useEffect(() => {
    const root = document.documentElement
    root.classList.add('splashing')
    const stars = starsRef.current!
    const canvas = globeRef.current!
    const ctx = canvas.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let returning = false
    try {
      returning = !!JSON.parse(localStorage.getItem('1in8b.prefs') ?? '{}').onboarded
    } catch {
      /* без истории — полная версия */
    }
    // Первый раз — полная история, дальше — короче
    const POP = reduce ? 0.5 : returning ? 1.8 : 2.8
    const DELAY = reduce ? 0 : 0.35
    // ?splashAt=1.5 — застывший кадр на нужной секунде, чтобы рассмотреть анимацию
    const frozen = Number(new URLSearchParams(location.search).get('splashAt')) || 0

    let r = 0
    let G = 0
    let c = 0
    let dot = 1
    let bg: HTMLCanvasElement | null = null
    const layout = () => {
      const W = window.innerWidth
      const H = window.innerHeight
      const S = Math.min(380, W - 16)
      r = S * 0.42
      G = Math.ceil((r * 1.3 + 2) * 2)
      c = G / 2
      dot = Math.max(1.1, S / 290)
      bg = null
      canvas.width = G * dpr
      canvas.height = G * dpr
      canvas.style.width = canvas.style.height = `${G}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      // Звёзды неподвижны — рисуем один раз, мерцание делает CSS
      stars.width = W * dpr
      stars.height = H * dpr
      const sx = stars.getContext('2d')!
      sx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sx.fillStyle = '#cdd6ff'
      for (let i = 0; i < 130; i++) {
        sx.globalAlpha = 0.18 + hash(i + 77) * 0.55
        const s = 0.4 + hash(i + 900) * 1.2
        sx.fillRect(hash(i + 1) * W, hash(i + 500) * H, s, s)
      }
    }
    layout()
    window.addEventListener('resize', layout)

    // Шар с атмосферой — один раз
    const sphere = () => {
      if (bg) return bg
      const b = document.createElement('canvas')
      b.width = b.height = G * dpr
      const g = b.getContext('2d')!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const halo = g.createRadialGradient(c, c, r * 0.9, c, c, r * 1.3)
      halo.addColorStop(0, 'rgba(120,118,255,0.42)')
      halo.addColorStop(0.35, 'rgba(90,110,255,0.14)')
      halo.addColorStop(1, 'rgba(90,110,255,0)')
      g.fillStyle = halo
      g.beginPath()
      g.arc(c, c, r * 1.3, 0, Math.PI * 2)
      g.fill()
      const body = g.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.05, c, c, r)
      body.addColorStop(0, '#232a4d')
      body.addColorStop(0.7, '#0d1022')
      body.addColorStop(1, '#05060d')
      g.fillStyle = body
      g.beginPath()
      g.arc(c, c, r, 0, Math.PI * 2)
      g.fill()
      const rim = g.createRadialGradient(c, c, r * 0.86, c, c, r)
      rim.addColorStop(0, 'rgba(140,160,255,0)')
      rim.addColorStop(1, 'rgba(140,160,255,0.28)')
      g.fillStyle = rim
      g.beginPath()
      g.arc(c, c, r, 0, Math.PI * 2)
      g.fill()
      bg = b
      return b
    }

    const warm = glowSprite('255,196,128')
    const pink = glowSprite('255,70,120')
    const px = new Float32Array(N)
    const py = new Float32Array(N)
    const pz = new Float32Array(N)
    const bucket = new Int32Array(N * 2) // [тусклые | заселённые] × индексы
    const counts = new Int32Array(BUCKETS * 2)
    const order = new Int32Array(N)
    const starts = new Int32Array(BUCKETS * 2)
    const fillAt = new Int32Array(BUCKETS * 2)
    const pings: { x: number; y: number; z: number; t: number }[] = []
    let nextPing = 0
    let lambda = -CAM_LON[0]
    let spin = 0
    let tDone = 0
    let shown = ''
    let raf = 0
    let last = performance.now()
    let clock = 0
    let removedBoot = false
    let popTarget = worldPopulation()

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const S = st.current
      // Настоящее время, а не счётчик кадров: при просадке анимация не замедляется
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      clock = frozen || clock + dt * S.speed
      if (frozen) S.ready = false
      const t = clock

      const p = Math.max(0, Math.min(1, (t - DELAY) / POP))
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * p) // мягкий разгон и торможение
      const wave = ease * 1.06
      let tilt: number
      if (!S.populated) {
        lambda = -spline(CAM_LON, M_LON, ease)
        tilt = spline(CAM_TILT, M_TILT, ease)
        if (p >= 1) {
          S.populated = true
          tDone = t
          popTarget = worldPopulation()
        }
      } else {
        // после истории Земля плавно набирает обычное вращение
        spin += (9 - spin) * Math.min(1, dt * 1.6)
        lambda -= spin * dt
        tilt = CAM_TILT[CAM_TILT.length - 1]
      }
      const L = lambda * RAD
      const T = tilt * RAD
      const cosL = Math.cos(L)
      const sinL = Math.sin(L)
      const cosT = Math.cos(T)
      const sinT = Math.sin(T)
      const fadeIn = Math.min(1, t / 0.5)

      ctx.clearRect(0, 0, G, G)
      ctx.drawImage(sphere(), 0, 0, G, G)

      // Проекция и раскладка по пачкам глубины
      counts.fill(0)
      for (let i = 0; i < N; i++) {
        const x0 = DOTS[i * 3]
        const y0 = DOTS[i * 3 + 1]
        const z0 = DOTS[i * 3 + 2]
        const z1 = -x0 * sinL + z0 * cosL
        const z = y0 * sinT + z1 * cosT
        pz[i] = z
        if (z <= 0.02) continue
        px[i] = c + r * (x0 * cosL + z0 * sinL)
        py[i] = c - r * (y0 * cosT - z1 * sinT)
        const b = Math.min(BUCKETS - 1, Math.floor(z * BUCKETS))
        const lit = SETTLE[i] <= wave - 0.05 ? 1 : 0 // полностью загоревшиеся — пачкой
        if (SETTLE[i] <= wave && !lit) continue // разгорающиеся — ниже, по одной
        const slot = lit * BUCKETS + b
        order[i] = slot
        counts[slot]++
      }
      // начала пачек в общем массиве
      let off = 0
      for (let s = 0; s < BUCKETS * 2; s++) {
        starts[s] = off
        off += counts[s]
      }
      fillAt.set(starts)
      for (let i = 0; i < N; i++) {
        if (pz[i] <= 0.02) continue
        if (SETTLE[i] <= wave && SETTLE[i] > wave - 0.05) continue
        bucket[fillAt[order[i]]++] = i
      }
      const drawBucket = (slot: number, alpha: number, size: number) => {
        const n = counts[slot]
        if (!n) return
        ctx.globalAlpha = alpha
        ctx.beginPath()
        for (let k = starts[slot]; k < starts[slot] + n; k++) {
          const i = bucket[k]
          ctx.rect(px[i] - size / 2, py[i] - size / 2, size, size)
        }
        ctx.fill()
      }
      // Ещё не заселённая суша — холодная и тусклая
      ctx.fillStyle = '#7f8bc4'
      for (let b = 0; b < BUCKETS; b++) {
        const z = (b + 0.5) / BUCKETS
        drawBucket(b, fadeIn * (0.07 + z * 0.2), dot * (0.65 + z * 0.75))
      }
      // Заселённая — тёплые огни
      ctx.fillStyle = '#ffd9a3'
      for (let b = 0; b < BUCKETS; b++) {
        const z = (b + 0.5) / BUCKETS
        drawBucket(BUCKETS + b, 0.18 + z * 0.72, dot * (0.75 + z * 0.9))
      }
      // Разгорающиеся — по одной, с нарастающей яркостью
      if (!S.populated)
        for (let i = 0; i < N; i++) {
          const z = pz[i]
          const d = wave - SETTLE[i]
          if (z <= 0.02 || d < 0 || d > 0.05) continue
          ctx.globalAlpha = (0.18 + z * 0.72) * (d / 0.05)
          const s = dot * (0.75 + z * 0.9)
          ctx.fillRect(px[i] - s / 2, py[i] - s / 2, s, s)
        }
      ctx.globalAlpha = 1

      ctx.globalCompositeOperation = 'lighter'
      // Фронт: розовые вспышки там, где люди появляются впервые
      if (!S.populated)
        for (let i = 0; i < N; i += 2) {
          const z = pz[i]
          const d = wave - SETTLE[i]
          if (z <= 0.05 || d < 0 || d > 0.045) continue
          const k = 1 - d / 0.045
          const g = dot * (5 + 6 * k) * (0.6 + z * 0.5)
          ctx.globalAlpha = k * 0.5 * z
          ctx.drawImage(pink, px[i] - g / 2, py[i] - g / 2, g, g)
        }
      // Свечение больших городов
      for (const ct of CITIES) {
        if (ct.s > wave) continue
        const z1 = -ct.v[0] * sinL + ct.v[2] * cosL
        const z = ct.v[1] * sinT + z1 * cosT
        if (z <= 0.05) continue
        const k = Math.min(1, (wave - ct.s) / 0.08)
        const g = r * (0.12 + ct.w * 0.22) * (0.7 + z * 0.4)
        ctx.globalAlpha = k * z * (0.35 + ct.w * 0.4)
        ctx.drawImage(warm, c + r * (ct.v[0] * cosL + ct.v[2] * sinL) - g / 2, c - r * (ct.v[1] * cosT - z1 * sinT) - g / 2, g, g)
      }
      // После заселения — рождения, ≈4 в секунду, как в жизни
      if (S.populated && now > nextPing) {
        const i = Math.floor(Math.random() * N)
        pings.push({ x: DOTS[i * 3], y: DOTS[i * 3 + 1], z: DOTS[i * 3 + 2], t: now })
        nextPing = now - Math.log(1 - Math.random()) * 230
      }
      for (let j = pings.length - 1; j >= 0; j--) {
        const pg = pings[j]
        const a = (now - pg.t) / 1300
        if (a >= 1) {
          pings.splice(j, 1)
          continue
        }
        const z1 = -pg.x * sinL + pg.z * cosL
        const z = pg.y * sinT + z1 * cosT
        if (z <= 0.05) continue
        const g = dot * (4 + a * 16)
        ctx.globalAlpha = (1 - a) * z * 0.9
        ctx.drawImage(pink, c + r * (pg.x * cosL + pg.z * sinL) - g / 2, c - r * (pg.y * cosT - z1 * sinT) - g / 2, g, g)
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'

      // Население: экспоненциальный рост до настоящего числа ООН, дальше — живой прирост
      const pop = S.populated ? worldPopulation() : Math.pow(10, ease * Math.log10(popTarget))
      const text = fmtPopulation(Math.max(1, pop))
      if (text !== shown && countRef.current) {
        countRef.current.textContent = text
        shown = text
      }

      if (!removedBoot) {
        document.getElementById('boot')?.remove()
        removedBoot = true
      }

      if (S.populated && !S.leaving) {
        if (S.ready && t - tDone > 0.3) {
          S.leaving = true
          root.classList.remove('splashing')
          setPhase('out')
          window.setTimeout(onGone, 950)
        } else if (!S.ready && t - tDone > 0.6) setPhase('wait')
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', layout)
      root.classList.remove('splashing')
    }
    // onGone стабилен на время жизни заставки
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [grow, wait] = PHRASES[lang] ?? PHRASES.en
  return (
    <div
      className={`splash${phase === 'out' ? ' out' : ''}`}
      // Нетерпеливым — ускорить историю
      onPointerDown={() => (st.current.speed = 4)}
    >
      <div className="sp-starfield">
        <canvas ref={starsRef} className="sp-stars" />
      </div>
      <canvas ref={globeRef} className="sp-globe" />
      <div className="sp-text">
        <div ref={countRef} className="sp-count">
          1
        </div>
        <div className="sp-caption">
          <span className={phase === 'grow' ? 'on' : ''}>{grow}</span>
          <span className={phase !== 'grow' ? 'on' : ''}>{wait}</span>
        </div>
      </div>
    </div>
  )
}
