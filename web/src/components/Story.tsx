import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { WORLD, birthShare, cIn, cName } from '../data/countries'
import { birthCountry, cap, fmtMoney, placeName, pct, quintileText } from '../engine/core'
import type { Life } from '../engine/types'
import { dur, fmtNum, lc, t } from '../i18n'
import { haptic } from '../telegram'
import { Scene } from './Scene'

export const REGION_GRADIENT: Record<string, string> = {
  south_asia: 'linear-gradient(160deg,#ffb347,#ff375f)',
  east_asia: 'linear-gradient(160deg,#ff6a5c,#bf5af2)',
  se_asia: 'linear-gradient(160deg,#34d399,#0a84ff)',
  africa_west: 'linear-gradient(160deg,#ffd60a,#ff7a1a)',
  africa_central: 'linear-gradient(160deg,#5be37a,#0f9d58)',
  africa_east: 'linear-gradient(160deg,#ffb347,#2fb457)',
  africa_south: 'linear-gradient(160deg,#64d2ff,#30a46c)',
  mena: 'linear-gradient(160deg,#ffcf5c,#ff5e7a)',
  europe: 'linear-gradient(160deg,#5ac8fa,#5e5ce6)',
  cis: 'linear-gradient(160deg,#7f7bff,#ff375f)',
  latam: 'linear-gradient(160deg,#30d158,#ffcc00)',
  north_america: 'linear-gradient(160deg,#409cff,#ff375f)',
  oceania: 'linear-gradient(160deg,#64d2ff,#0a84ff)',
}

/** Плавный счётчик от 0 до значения */
function CountUp({ to, format, delay = 0.25 }: { to: number; format: (v: number) => string; delay?: number }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    let raf = 0
    const start = performance.now() + delay * 1000
    const dur = 1100
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / dur))
      setV(to * (1 - (1 - k) ** 3))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, delay])
  return <>{format(v)}</>
}

interface Slide {
  sticker: string
  title: string
  big?: ReactNode
  unit?: string
  text: string
  extra?: ReactNode
}

const SLIDE_MS = 5200

export function Story({ life, onDone }: { life: Life; onDone: () => void }) {
  const c = birthCountry(life)
  const sx = life.sex === 'M' ? 0 : 1
  const share = birthShare(c)
  const le = c.le[sx]
  const slides: Slide[] = [
    {
      sticker: '🎉',
      title: t('story.s1t'),
      big: <span style={{ fontSize: '1.15em' }}>{c.flag}</span>,
      text: t('story.s1', { country: cName(c), p: pct(share * 100, 2), n: fmtNum(Math.round(1 / share)) }),
      extra: <div className="story-country">{cName(c)}</div>,
    },
    {
      sticker: '🎂',
      title: t('story.s2t'),
      big: <CountUp to={le} format={(v) => fmtNum(v, 1)} />,
      unit: t('u.years', { n: Math.round(le) }).replace(/^[\d\s,.]+/, ''),
      text: cap(t('story.s2', { country: cIn(c), u5: pct(c.u5 / 10), world: fmtNum(WORLD.le[sx], 1) })),
      extra: <Bars a={le} b={WORLD.le[sx]} max={90} labels={[cName(c), t('life.world')]} />,
    },
    {
      sticker: '💰',
      title: t('story.s3t'),
      big: <CountUp to={c.gdp} format={(v) => fmtMoney(v, true)} />,
      text: t('story.s3', { gini: fmtNum(c.gini, 2), quintile: lc(quintileText(life.quintile)) }),
      extra: <Quintiles q={life.quintile} />,
    },
    {
      sticker: '🎒',
      title: t('story.s4t'),
      big: <CountUp to={c.school} format={(v) => fmtNum(v, 1)} />,
      unit: dur(Math.round(c.school)).replace(/^[\d\s,.]+/, ''),
      text: t('story.s4', { internet: c.internet, tertiary: Math.min(90, c.tertiary) }),
    },
    {
      sticker: '🏡',
      title: t('story.s5t'),
      text: t('story.s5', {
        place: placeName(life),
        mjob: t('pjob.' + life.mother.job),
        fjob: t('pjob.' + life.father.job),
        m: life.mother.age,
        f: life.father.age,
      }),
      extra: (
        <div style={{ borderRadius: 22, overflow: 'hidden', boxShadow: '0 20px 50px rgba(0,0,0,.25)', marginTop: 8 }}>
          <Scene life={life} age={0} />
        </div>
      ),
    },
  ]

  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const timer = useRef(0)
  const startedAt = useRef(performance.now())
  const downAt = useRef(0)
  const done = useRef(onDone)
  done.current = onDone

  const go = (n: number) => {
    haptic.select()
    if (n >= slides.length) return done.current()
    setI(Math.max(0, n))
    startedAt.current = performance.now()
  }

  useEffect(() => {
    if (paused) return
    timer.current = window.setTimeout(() => go(i + 1), SLIDE_MS)
    return () => clearTimeout(timer.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, paused])

  const s = slides[i]
  return (
    <motion.div className="story" style={{ background: REGION_GRADIENT[c.region] }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>
      <div className="story-blobs">
        <i />
        <i />
      </div>
      <div className="story-bars">
        {slides.map((_, k) => (
          <span key={k}>
            <i className={k < i ? 'full' : k === i ? (paused ? 'run paused' : 'run') : ''} style={k === i ? { animationDuration: `${SLIDE_MS}ms` } : undefined} key={k === i ? `${i}-run` : k} />
          </span>
        ))}
      </div>
      <div className="story-top">
        <span className="footnote" style={{ fontWeight: 700, opacity: 0.9 }}>
          {c.flag} {cName(c)} · {life.birthYear}
        </span>
        <button className="btn sm" style={{ background: 'rgba(255,255,255,.22)', color: '#fff' }} onClick={() => done.current()}>
          {t('story.skip')}
        </button>
      </div>

      {/* Тап слева — назад, справа — вперёд; удержание — пауза */}
      <div
        className="story-tap"
        onPointerDown={() => {
          downAt.current = performance.now()
          setPaused(true)
        }}
        onPointerUp={(e) => {
          setPaused(false)
          // Долгое удержание — это пауза, а не переход
          if (performance.now() - downAt.current > 350) return
          const x = e.clientX / window.innerWidth
          go(x < 0.3 ? i - 1 : i + 1)
        }}
        onPointerCancel={() => setPaused(false)}
      />

      <AnimatePresence mode="wait">
        <motion.div key={i} className="story-body" initial={{ opacity: 0, y: 26, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -14 }} transition={{ type: 'spring', stiffness: 170, damping: 22 }}>
          <motion.div className="story-sticker" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 12 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.15 }}>
            {s.sticker}
          </motion.div>
          <div className="story-title">{s.title}</div>
          {s.big !== undefined && (
            <div className="story-big num">
              {s.big}
              {s.unit && <span className="story-unit">{s.unit}</span>}
            </div>
          )}
          {s.extra && i === 0 && s.extra}
          <div className="story-card">
            <p className="story-text">{s.text}</p>
            {s.extra && i !== 0 && s.extra}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="story-bottom">
        <button className="btn block lg" style={{ background: '#fff', color: '#000' }} onClick={() => go(i + 1)}>
          {i === slides.length - 1 ? t('story.done') : t('story.next')} <ChevronRight size={18} />
        </button>
      </div>
    </motion.div>
  )
}

function Bars({ a, b, max, labels }: { a: number; b: number; max: number; labels: [string, string] }) {
  return (
    <div style={{ display: 'grid', gap: 10, marginTop: 6 }}>
      {[a, b].map((v, k) => (
        <div key={k}>
          <div className="footnote" style={{ display: 'flex', justifyContent: 'space-between', opacity: 0.92, fontWeight: 600 }}>
            <span>{labels[k]}</span>
            <span className="num">{fmtNum(v, 1)}</span>
          </div>
          <div style={{ height: 8, borderRadius: 8, background: 'rgba(255,255,255,.22)', overflow: 'hidden', marginTop: 4 }}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${(v / max) * 100}%` }} transition={{ delay: 0.3 + k * 0.15, duration: 1, ease: [0.2, 0.8, 0.2, 1] }} style={{ height: '100%', borderRadius: 8, background: k ? 'rgba(255,255,255,.55)' : '#fff' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function Quintiles({ q }: { q: number }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 6, marginTop: 4 }}>
      {[1, 2, 3, 4, 5].map((k) => (
        <motion.div
          key={k}
          initial={{ scaleY: 0.2, opacity: 0 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{ delay: 0.25 + k * 0.08, type: 'spring', stiffness: 220, damping: 16 }}
          style={{ height: 18 + k * 12, alignSelf: 'end', borderRadius: 10, transformOrigin: 'bottom', background: k === q ? '#fff' : 'rgba(255,255,255,.28)', boxShadow: k === q ? '0 8px 20px rgba(0,0,0,.18)' : 'none' }}
        />
      ))}
    </div>
  )
}
