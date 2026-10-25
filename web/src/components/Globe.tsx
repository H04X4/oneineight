import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { COORDS, COUNTRIES } from '../data/countries'
import LAND from '../data/land-dots.json'
import { pickWeighted } from '../engine/random'

export type PingKind = 'birth' | 'death' | 'visit'

export interface GlobeHandle {
  /** Яркая вспышка — событие из нашей игры */
  ping: (countryId: string, kind: PingKind) => void
  /** Раскрутить и плавно остановить на стране */
  focus: (countryId: string, after?: number) => void
}

interface Ping {
  x: number
  y: number
  z: number
  t0: number
  kind: PingKind
  strong: boolean
}

const TILT = (16 * Math.PI) / 180 // в центре — 16° северной широты
const SPEED = 7 // градусов в секунду
const RAD = Math.PI / 180

// Точки суши заранее переводим в единичные 3D-векторы — в кадре только умножения
export const N = LAND.length / 2
export const DOTS = new Float32Array(N * 3)
for (let i = 0; i < N; i++) {
  const lon = LAND[i * 2] * RAD
  const lat = LAND[i * 2 + 1] * RAD
  DOTS[i * 3] = Math.cos(lat) * Math.sin(lon)
  DOTS[i * 3 + 1] = Math.sin(lat)
  DOTS[i * 3 + 2] = Math.cos(lat) * Math.cos(lon)
}

export function vec(lon: number, lat: number): [number, number, number] {
  const a = lon * RAD
  const b = lat * RAD
  return [Math.cos(b) * Math.sin(a), Math.sin(b), Math.cos(b) * Math.cos(a)]
}

/**
 * Вращающийся глобус из точек суши.
 * Слабые вспышки — реальная частота рождений (≈4,3/с) и смертей (≈2/с) в мире,
 * яркие — события живых игроков.
 */
export function Globe({ size = 320, ambient = true, ref }: { size?: number; ambient?: boolean; ref?: Ref<GlobeHandle> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pings = useRef<Ping[]>([])
  const rot = useRef({ lambda: 40, vel: SPEED, drag: false, lastX: 0, target: null as number | null, focus: null as [number, number, number] | null })

  useImperativeHandle(ref, () => ({
    ping(countryId, kind) {
      const c = COORDS[countryId]
      if (!c) return
      const [x, y, z] = vec(c[1] + (Math.random() - 0.5) * 3, c[0] + (Math.random() - 0.5) * 3)
      // Если событие на обратной стороне — мягко доворачиваем к нему
      const L = rot.current.lambda * RAD
      if (-x * Math.sin(L) + z * Math.cos(L) < 0.15 && rot.current.target === null) rot.current.lambda = -c[1] + 20
      pings.current.push({ x, y, z, t0: performance.now(), kind, strong: true })
    },
    focus(countryId, after = 1400) {
      const c = COORDS[countryId]
      if (!c) return
      rot.current.target = null
      rot.current.vel = 280
      window.setTimeout(() => {
        // Останавливаемся, продолжая крутить вперёд, а не назад
        let tgt = -c[1]
        while (tgt < rot.current.lambda + 140) tgt += 360
        rot.current.target = tgt
        rot.current.focus = vec(c[1], c[0])
      }, after)
    },
  }))

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d', { alpha: true })!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = size * dpr
    canvas.height = size * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const c = size / 2
    const r = size * 0.42 // запас по краям — свечение помещается целиком
    const dot = Math.max(1, size / 300)
    const cosT = Math.cos(TILT)
    const sinT = Math.sin(TILT)
    const dark = () => document.documentElement.dataset.theme === 'dark'

    // Фон шара рисуем один раз в отдельный холст
    let bgDark: HTMLCanvasElement | null = null
    let bgLight: HTMLCanvasElement | null = null
    const background = (isDark: boolean) => {
      const cached = isDark ? bgDark : bgLight
      if (cached) return cached
      const b = document.createElement('canvas')
      b.width = size * dpr
      b.height = size * dpr
      const g = b.getContext('2d')!
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const glow = g.createRadialGradient(c, c, r * 0.92, c, c, r * 1.18)
      glow.addColorStop(0, isDark ? 'rgba(110,108,255,0.32)' : 'rgba(10,132,255,0.16)')
      glow.addColorStop(1, 'rgba(110,108,255,0)')
      g.fillStyle = glow
      g.beginPath()
      g.arc(c, c, r * 1.18, 0, Math.PI * 2)
      g.fill()
      const sphere = g.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.05, c, c, r)
      sphere.addColorStop(0, isDark ? '#232a4d' : '#ffffff')
      sphere.addColorStop(0.7, isDark ? '#0d1022' : '#eaf0fb')
      sphere.addColorStop(1, isDark ? '#05060d' : '#d5def0')
      g.fillStyle = sphere
      g.beginPath()
      g.arc(c, c, r, 0, Math.PI * 2)
      g.fill()
      if (isDark) bgDark = b
      else bgLight = b
      return b
    }

    let raf = 0
    let last = performance.now()
    let visible = true
    let nextBirth = 0
    let nextDeath = 0

    const spawn = (now: number, kind: PingKind) => {
      const ct = pickWeighted(COUNTRIES, (x) => (kind === 'birth' ? x.births : x.births * 0.5 + 300))
      const p = COORDS[ct.id]
      const [x, y, z] = vec(p[1] + (Math.random() - 0.5) * 8, p[0] + (Math.random() - 0.5) * 6)
      pings.current.push({ x, y, z, t0: now, kind, strong: false })
    }

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      // пока идёт заставка, второй глобус под ней не рисуем
      if (!visible || document.hidden || document.documentElement.classList.contains('splashing')) {
        last = now
        return
      }
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const R = rot.current
      if (R.target !== null) {
        R.lambda += (R.target - R.lambda) * Math.min(1, dt * 2.4)
        if (Math.abs(R.target - R.lambda) < 0.05) {
          R.lambda = R.target
          R.target = null
          R.vel = 0
          if (R.focus) {
            pings.current.push({ x: R.focus[0], y: R.focus[1], z: R.focus[2], t0: now, kind: 'birth', strong: true })
            R.focus = null
          }
        }
      } else if (!R.drag) {
        R.vel += (SPEED - R.vel) * 0.02
        R.lambda += R.vel * dt
      }
      const L = R.lambda * RAD
      const cosL = Math.cos(L)
      const sinL = Math.sin(L)
      const isDark = dark()

      ctx.clearRect(0, 0, size, size)
      ctx.drawImage(background(isDark), 0, 0, size, size)

      // Суша: поворот вокруг оси Y, затем наклон
      ctx.fillStyle = isDark ? 'rgb(205,214,255)' : 'rgb(36,56,104)'
      for (let i = 0; i < N; i++) {
        const x0 = DOTS[i * 3]
        const y0 = DOTS[i * 3 + 1]
        const z0 = DOTS[i * 3 + 2]
        const x1 = x0 * cosL + z0 * sinL
        const z1 = -x0 * sinL + z0 * cosL
        const z2 = y0 * sinT + z1 * cosT
        if (z2 <= 0.02) continue
        const y2 = y0 * cosT - z1 * sinT
        ctx.globalAlpha = 0.16 + z2 * 0.62
        const s = dot * (0.7 + z2 * 0.9)
        ctx.fillRect(c + r * x1 - s / 2, c - r * y2 - s / 2, s, s)
      }
      ctx.globalAlpha = 1

      // Вспышки
      if (ambient) {
        if (now > nextBirth) {
          spawn(now, 'birth')
          nextBirth = now - Math.log(1 - Math.random()) * (1000 / 4.3)
        }
        if (now > nextDeath) {
          spawn(now, 'death')
          nextDeath = now - Math.log(1 - Math.random()) * (1000 / 2)
        }
      }
      const list = pings.current
      for (let i = list.length - 1; i >= 0; i--) {
        const pg = list[i]
        const k = (now - pg.t0) / (pg.strong ? 3200 : 1500)
        if (k >= 1) {
          list.splice(i, 1)
          continue
        }
        const x1 = pg.x * cosL + pg.z * sinL
        const z1 = -pg.x * sinL + pg.z * cosL
        const z2 = pg.y * sinT + z1 * cosT
        if (z2 <= 0.05) continue
        const px = c + r * x1
        const py = c - r * (pg.y * cosT - z1 * sinT)
        const col = pg.kind === 'birth' ? '255,55,95' : pg.kind === 'death' ? (isDark ? '235,235,245' : '60,60,67') : '10,132,255'
        const fade = (1 - k) * Math.min(1, z2 * 2)
        const ease = 1 - (1 - k) ** 3
        if (pg.strong) {
          ctx.lineWidth = 2
          ctx.strokeStyle = `rgba(${col},${0.85 * fade})`
          ctx.beginPath()
          ctx.arc(px, py, 4 + ease * 30, 0, Math.PI * 2)
          ctx.stroke()
          ctx.strokeStyle = `rgba(${col},${0.5 * fade})`
          ctx.beginPath()
          ctx.arc(px, py, 2 + ease * 15, 0, Math.PI * 2)
          ctx.stroke()
          ctx.fillStyle = `rgba(${col},${fade})`
          ctx.beginPath()
          ctx.arc(px, py, 4.5, 0, Math.PI * 2)
          ctx.fill()
        } else {
          ctx.fillStyle = `rgba(${col},${0.85 * fade})`
          ctx.beginPath()
          ctx.arc(px, py, 1.5 + ease * 2.5, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      if (list.length > 300) list.splice(0, list.length - 300)
    }
    raf = requestAnimationFrame(draw)

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
    })
    io.observe(canvas)

    // Глобус можно покрутить пальцем
    const down = (e: PointerEvent) => {
      rot.current.drag = true
      rot.current.target = null
      rot.current.lastX = e.clientX
      canvas.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (!rot.current.drag) return
      const dx = e.clientX - rot.current.lastX
      rot.current.lastX = e.clientX
      rot.current.lambda += dx * 0.45
      rot.current.vel = dx * 25
    }
    const up = () => {
      rot.current.drag = false
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', up)
    }
  }, [size, ambient])

  return <canvas ref={canvasRef} style={{ width: size, height: size, display: 'block', touchAction: 'pan-y', cursor: 'grab' }} aria-hidden />
}
