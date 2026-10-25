import { memo, useEffect, useRef, useState } from 'react'
import type { Life, LogEntry } from '../engine/types'

/**
 * Векторная сцена жизни. Анимации — только CSS transform/opacity,
 * поэтому они идут на композиторе и не зависят от игрового цикла.
 */

interface Figure {
  key: string
  age: number
  sex: 'M' | 'F'
  me?: boolean
  alive: boolean
}

const SKIN = ['#f5d0b5', '#e0ac85', '#c68a62', '#8d5a3b', '#5c3a24']
const SHIRT = ['#ff6b8b', '#5b8cff', '#34c759', '#ffb340', '#a78bfa', '#2dd4bf', '#f472b6']

function hash(s: string) {
  let h = 0
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

const HAIR = ['#1f1611', '#2b1d14', '#4a2f1d', '#6b4226', '#a0703f', '#d6a75c', '#8c3b1e']
const PANTS = ['#334155', '#1e3a5f', '#3f3f46', '#4b5563', '#1f2937']

function Person({ f, x, skin }: { f: Figure; x: number; skin: string }) {
  const a = f.age
  const h = hash(f.key)
  // Пропорции по возрасту: у детей голова крупнее относительно тела
  const scale = 1.2 * (a < 2 ? 0.42 : a < 6 ? 0.56 : a < 13 ? 0.7 : a < 18 ? 0.88 : a < 75 ? 1 : 0.95)
  const hr = a < 6 ? 8.6 : a < 13 ? 8 : 7.4
  const torso = a < 2 ? 14 : 19
  const legs = a < 2 ? 4 : 15
  const w = a < 2 ? 15 : 15
  const shirt = SHIRT[h % SHIRT.length]
  const pants = PANTS[(h >> 3) % PANTS.length]
  const elder = a >= 68
  const hair = elder ? '#e5e7eb' : HAIR[(h >> 5) % (a < 13 ? 5 : HAIR.length)]
  const style = (h >> 8) % 4
  const female = f.sex === 'F'
  const dress = female && a >= 4 && style % 2 === 0
  const delay = (h % 1000) / 1000
  const bodyTop = -(legs + torso)
  const headY = bodyTop - hr + 1.5
  const lean = elder ? -4 : 0

  return (
    <g className="sv-grow" style={{ transform: `translate(${x}px, 182px) scale(${scale})`, opacity: f.alive ? 1 : 0.35 }}>
      <g className="sv-bob" style={{ animationDelay: `-${delay * 3}s` }}>
        <g transform={`rotate(${lean} 0 0)`}>
          {/* ноги и обувь */}
          {a >= 2 && (
            <>
              <rect x={-6} y={-legs} width={5} height={legs} rx={2.4} fill={dress ? skin : pants} />
              <rect x={1} y={-legs} width={5} height={legs} rx={2.4} fill={dress ? skin : pants} />
              <ellipse cx={-3.6} cy={-0.6} rx={4.2} ry={2.2} fill="#1f2937" />
              <ellipse cx={3.6} cy={-0.6} rx={4.2} ry={2.2} fill="#1f2937" />
            </>
          )}
          {/* руки */}
          <g className="sv-arm" style={{ animationDelay: `-${delay * 2}s` }}>
            <rect x={-w / 2 - 4} y={bodyTop + 2} width={4.6} height={torso - 3} rx={2.3} fill={shirt} />
            <circle cx={-w / 2 - 1.7} cy={bodyTop + torso - 1} r={2.4} fill={skin} />
          </g>
          <g className="sv-arm r" style={{ animationDelay: `-${delay * 2 + 1}s` }}>
            <rect x={w / 2 - 0.6} y={bodyTop + 2} width={4.6} height={torso - 3} rx={2.3} fill={shirt} />
            <circle cx={w / 2 + 1.7} cy={bodyTop + torso - 1} r={2.4} fill={skin} />
          </g>
          {/* туловище / платье */}
          {dress ? (
            <path d={`M${-w / 2 + 1} ${bodyTop + 2} Q0 ${bodyTop - 2} ${w / 2 - 1} ${bodyTop + 2} L${w / 2 + 4} ${-legs + 4} Q0 ${-legs + 8} ${-w / 2 - 4} ${-legs + 4} Z`} fill={shirt} />
          ) : (
            <rect x={-w / 2} y={bodyTop} width={w} height={torso + 2} rx={6} fill={shirt} />
          )}
          <rect x={-w / 2 + 2} y={bodyTop + 3} width={w - 4} height={3} rx={1.5} fill="#fff" opacity={0.18} />
          {/* шея и голова */}
          <rect x={-2.2} y={bodyTop - 3} width={4.4} height={4} fill={skin} />
          {female && style === 1 && a >= 6 && <path d={`M${-hr} ${headY} Q${-hr - 2} ${headY + hr * 1.6} ${-hr + 2} ${headY + hr * 1.9} L${hr - 2} ${headY + hr * 1.9} Q${hr + 2} ${headY + hr * 1.6} ${hr} ${headY} Z`} fill={hair} />}
          <circle cx={0} cy={headY} r={hr} fill={skin} />
          <circle cx={-hr + 0.6} cy={headY + 0.8} r={1.6} fill={skin} />
          <circle cx={hr - 0.6} cy={headY + 0.8} r={1.6} fill={skin} />
          {/* волосы */}
          {elder && f.sex === 'M' && style === 3 ? (
            <path d={`M${-hr} ${headY - 1} Q${-hr} ${headY - 4} ${-hr + 3} ${headY - 4} M${hr} ${headY - 1} Q${hr} ${headY - 4} ${hr - 3} ${headY - 4}`} stroke={hair} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          ) : style === 2 && !female ? (
            <g fill={hair}>
              {[-5, -2, 1, 4].map((dx) => (
                <circle key={dx} cx={dx} cy={headY - hr + 1.5} r={3.4} />
              ))}
              <circle cx={-hr + 1.5} cy={headY - 2.5} r={2.8} />
              <circle cx={hr - 1.5} cy={headY - 2.5} r={2.8} />
            </g>
          ) : (
            <path d={`M${-hr - 0.4} ${headY + 0.5} Q${-hr} ${headY - hr - 2} 0 ${headY - hr - 1.4} Q${hr} ${headY - hr - 2} ${hr + 0.4} ${headY + 0.5} Q${hr * 0.3} ${headY - hr * 0.55} ${-hr - 0.4} ${headY + 0.5} Z`} fill={hair} />
          )}
          {female && style === 3 && a >= 6 && <circle cx={0} cy={headY - hr - 2.4} r={3.4} fill={hair} />}
          {female && style === 0 && a >= 3 && <path d={`M${hr - 1} ${headY - 2} q5 2 3 9`} stroke={hair} strokeWidth={3} fill="none" strokeLinecap="round" />}
          {/* лицо */}
          <g className="sv-blink" style={{ animationDelay: `-${delay * 4}s` }}>
            <ellipse cx={-2.7} cy={headY + 0.6} rx={0.95} ry={1.2} fill="#1f2937" />
            <ellipse cx={2.7} cy={headY + 0.6} rx={0.95} ry={1.2} fill="#1f2937" />
          </g>
          <circle cx={-4.3} cy={headY + 3} r={1.5} fill="#ff6b8b" opacity={0.35} />
          <circle cx={4.3} cy={headY + 3} r={1.5} fill="#ff6b8b" opacity={0.35} />
          <path d={`M-2 ${headY + 3.6} Q0 ${headY + 5.4} 2 ${headY + 3.6}`} stroke="#7c2d12" strokeWidth={0.9} fill="none" strokeLinecap="round" />
        </g>
        {/* трость у пожилых */}
        {a >= 75 && <path d={`M${w / 2 + 5} 0 L${w / 2 + 3} ${-legs - torso * 0.7} q0 -3 -3 -3`} stroke="#8b5e3c" strokeWidth={1.8} fill="none" strokeLinecap="round" />}
        {f.me && (
          <g className="sv-twinkle">
            <path d={`M0 ${headY - hr - 9} l1.6 3.2 3.4.5-2.5 2.4.6 3.4-3.1-1.6-3.1 1.6.6-3.4-2.5-2.4 3.4-.5z`} fill="#ff375f" />
          </g>
        )}
      </g>
    </g>
  )
}

function Cloud({ y, scale, dur, delay }: { y: number; scale: number; dur: number; delay: number }) {
  return (
    <g className="sv-cloud" style={{ animationDuration: `${dur}s`, animationDelay: `-${delay}s` }}>
      <g transform={`translate(0 ${y}) scale(${scale})`} fill="#fff" fillOpacity={0.85}>
        <ellipse cx={20} cy={10} rx={20} ry={9} />
        <ellipse cx={36} cy={6} rx={15} ry={10} />
        <ellipse cx={50} cy={11} rx={14} ry={8} />
      </g>
    </g>
  )
}

function Tree({ x, s = 1, tone = '#34c759' }: { x: number; s?: number; tone?: string }) {
  return (
    <g transform={`translate(${x} 182) scale(${s})`}>
      <g className="sv-sway" style={{ animationDelay: `-${(x % 7) / 2}s` }}>
        <rect x={-2} y={-18} width={4} height={18} rx={1.5} fill="#8b5e3c" />
        <circle cx={0} cy={-26} r={12} fill={tone} />
        <circle cx={-7} cy={-20} r={8} fill={tone} />
        <circle cx={7} cy={-21} r={8.5} fill={tone} />
      </g>
    </g>
  )
}

function House() {
  return (
    <g transform="translate(250 182)">
      <rect x={-32} y={-36} width={64} height={36} rx={3} fill="#fff7ed" />
      <path d="M-38 -34 L0 -62 L38 -34 Z" fill="#ef4444" />
      <rect x={14} y={-60} width={8} height={16} fill="#b91c1c" />
      <rect x={-8} y={-22} width={14} height={22} rx={2} fill="#92400e" />
      <path d="M-38 -34 L0 -62 L0 -58 L-34 -32 Z" fill="#b91c1c" opacity={0.5} />
      <rect className="sv-window" x={-26} y={-28} width={13} height={11} rx={2} />
      <rect className="sv-window" x={14} y={-28} width={13} height={11} rx={2} />
      <path d="M-19.5 -28 v11 M-26 -22.5 h13 M20.5 -28 v11 M14 -22.5 h13" stroke="#fff7ed" strokeWidth={1.2} />
      <circle cx={3} cy={-10} r={1} fill="#fde68a" />
      {[0, 1.3, 2.6].map((d) => (
        <circle key={d} className="sv-smoke" cx={18} cy={-64} r={4} fill="#e5e7eb" style={{ animationDelay: `-${d}s`, transformBox: 'fill-box' }} />
      ))}
    </g>
  )
}

function City() {
  const blocks = [
    [200, 70, 26], [228, 92, 22], [252, 60, 30], [284, 104, 24], [310, 78, 28], [340, 56, 22],
  ]
  return (
    <g>
      {blocks.map(([x, h, w], i) => (
        <g key={i}>
          <rect x={x} y={182 - h} width={w} height={h} rx={3} fill={i % 2 ? '#64748b' : '#475569'} />
          {Array.from({ length: Math.floor(h / 14) }, (_, r) =>
            [0, 1].map((c) => (
              <rect key={`${r}-${c}`} className="sv-window" x={x + 4 + c * (w / 2 - 2)} y={182 - h + 6 + r * 14} width={w / 2 - 7} height={7} rx={1.5} style={{ animationDelay: `-${((i * 7 + r * 3 + c) % 9) * 0.6}s` }} />
            )),
          )}
        </g>
      ))}
    </g>
  )
}

function palette(l: Life) {
  const h = l.stats.happiness
  if (h < 35) return { day: ['#9aa5b8', '#c9d2df'], hills: ['#94a3b8', '#64748b'], grass: '#7c8a6e' }
  if (l.age >= 65) return { day: ['#ffb38a', '#ffe1c2'], hills: ['#a3d9a5', '#6fbf73'], grass: '#7cc576' }
  if (l.age < 13) return { day: ['#7cc8ff', '#d8f0ff'], hills: ['#9be39d', '#5ccf72'], grass: '#6fd27a' }
  return { day: ['#5aa9ff', '#cfe6ff'], hills: ['#8fd694', '#4fbf68'], grass: '#62c370' }
}

export const Scene = memo(function Scene({ life, age, lastLog, children }: { life: Life; age: number; lastLog?: LogEntry; children?: React.ReactNode }) {
  const p = palette(life)
  const skin = SKIN[hash(life.countryId) % SKIN.length]
  const rural = life.cityIdx < 0

  // Кто на сцене: вы, родители (пока вы маленькие), партнёр, дети
  const figs: Figure[] = []
  if (age < 18) {
    if (life.mother.alive) figs.push({ key: 'mom' + life.mother.name, age: life.mother.age, sex: 'F', alive: true })
  } else if (life.partner) figs.push({ key: 'p' + life.partner.name, age: life.partner.age, sex: life.partner.sex, alive: true })
  figs.push({ key: 'me' + life.id, age, sex: life.sex, me: true, alive: !life.dead })
  if (age < 18) {
    if (life.father.alive) figs.push({ key: 'dad' + life.father.name, age: life.father.age, sex: 'M', alive: true })
    for (const s of life.siblings.filter((x) => x.age >= 0).slice(0, 2)) figs.push({ key: 's' + s.name, age: s.age, sex: s.sex, alive: s.alive })
  } else {
    for (const ch of life.children.filter((c) => c.alive).slice(0, 3)) figs.push({ key: 'c' + ch.name, age: life.birthYear + age - ch.birthYear, sex: ch.sex, alive: true })
  }
  const startX = rural ? 58 : 46
  const gap = 31

  // Всплывающие эффекты на события
  const [fx, setFx] = useState<{ id: number; tone: string } | null>(null)
  const seen = useRef(lastLog?.id ?? 0)
  useEffect(() => {
    if (!lastLog || lastLog.id <= seen.current) return
    seen.current = lastLog.id
    if (lastLog.tone === 'good' || lastLog.tone === 'milestone' || lastLog.tone === 'bad') {
      setFx({ id: lastLog.id, tone: lastLog.tone })
      const id = setTimeout(() => setFx((f) => (f?.id === lastLog.id ? null : f)), 2600)
      return () => clearTimeout(id)
    }
  }, [lastLog])

  const meX = startX + figs.findIndex((f) => f.me) * gap

  return (
    <div className="scene">
      <svg viewBox="0 0 360 200" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden>
        <defs>
          <linearGradient id="sky-day" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.day[0]} />
            <stop offset="1" stopColor={p.day[1]} />
          </linearGradient>
          <linearGradient id="sky-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b1026" />
            <stop offset="1" stopColor="#3b3f7a" />
          </linearGradient>
          <linearGradient id="hill-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.hills[0]} />
            <stop offset="1" stopColor={p.hills[1]} stopOpacity={0.9} />
          </linearGradient>
          <linearGradient id="hill-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.hills[1]} />
            <stop offset="1" stopColor={p.grass} />
          </linearGradient>
          <radialGradient id="sun-glow">
            <stop offset="0" stopColor="#fff7b0" stopOpacity="0.9" />
            <stop offset="1" stopColor="#fff7b0" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="360" height="200" fill="url(#sky-day)" />
        <rect className="sv-night" width="360" height="200" fill="url(#sky-night)" />
        <g className="sv-stars">
          {Array.from({ length: 22 }, (_, i) => (
            <circle key={i} className="sv-twinkle" cx={(i * 53) % 360} cy={(i * 37) % 110} r={i % 3 ? 0.9 : 1.4} fill="#fff" style={{ animationDelay: `-${(i % 5) * 0.5}s` }} />
          ))}
        </g>
        {/* Солнце и луна на одной орбите */}
        <g className="sv-orbit">
          <circle cx={180} cy={70} r={34} fill="url(#sun-glow)" />
          <g className="sv-rays" style={{ transformOrigin: '180px 70px' }}>
            {Array.from({ length: 12 }, (_, i) => (
              <rect key={i} x={179} y={44} width={2} height={7} rx={1} fill="#ffe27a" transform={`rotate(${i * 30} 180 70)`} />
            ))}
          </g>
          <circle cx={180} cy={70} r={13} fill="#ffd60a" />
          <circle cx={176} cy={66} r={5} fill="#fff3a6" opacity={0.7} />
          <g transform="translate(180 402)">
            <circle r={10} fill="#f8fafc" />
            <circle cx={4} cy={-3} r={9} fill="#3b3f7a" opacity={0.0} />
            <circle cx={-3} cy={2} r={2} fill="#e2e8f0" />
            <circle cx={3} cy={-3} r={1.4} fill="#e2e8f0" />
          </g>
        </g>
        <Cloud y={26} scale={0.9} dur={46} delay={4} />
        <Cloud y={52} scale={0.6} dur={62} delay={30} />
        <Cloud y={14} scale={0.5} dur={80} delay={55} />
        {/* Холмы */}
        {/* Птицы */}
        {[0, 1, 2].map((i) => (
          <g key={i} className="sv-bird" style={{ animationDuration: `${26 + i * 7}s`, animationDelay: `-${i * 9}s` }}>
            <path d={`M0 ${40 + i * 12} q4 -4 8 0 q4 -4 8 0`} stroke="#334155" strokeOpacity={0.55} strokeWidth={1.3} fill="none" strokeLinecap="round" className="sv-flap" />
          </g>
        ))}
        <path d="M0 150 C 60 118, 120 132, 180 140 S 300 112, 360 132 V200 H0 Z" fill="url(#hill-far)" />
        <path d="M0 146 C 40 128, 90 128, 140 138" stroke="#fff" strokeOpacity={0.25} strokeWidth={2} fill="none" strokeLinecap="round" />
        <path d="M0 170 C 80 150, 160 160, 230 156 S 320 146, 360 154 V200 H0 Z" fill="url(#hill-near)" />
        {rural ? (
          <>
            <Tree x={30} s={1.1} />
            <Tree x={320} s={0.9} tone="#2fb457" />
            <House />
          </>
        ) : (
          <>
            <City />
            <Tree x={30} s={0.8} />
          </>
        )}
        <rect y={182} width={360} height={18} fill={p.grass} />
        {rural && <path d="M244 182 Q 236 192 226 200 L 262 200 Q 254 192 256 182 Z" fill="#e8d5b0" opacity={0.85} />}
        {Array.from({ length: 14 }, (_, i) => (
          <circle key={i} cx={(i * 29 + 11) % 360} cy={188 + (i % 3) * 4} r={1.6} fill={['#fff', '#ffd60a', '#ff8fab'][i % 3]} opacity={0.9} />
        ))}
        {figs.map((f, i) => (
          <Person key={f.key} f={f} x={startX + i * gap} skin={skin} />
        ))}
        {fx && fx.tone !== 'bad' && (
          <g key={fx.id}>
            {Array.from({ length: 7 }, (_, i) => (
              <text
                key={i}
                className="sv-fx"
                x={meX + (i - 3) * 6}
                y={130}
                fontSize={10 + (i % 3) * 3}
                textAnchor="middle"
                style={{ animationDelay: `${i * 0.12}s`, ['--dx' as string]: `${(i - 3) * 6}px`, transformBox: 'fill-box' }}
              >
                {fx.tone === 'milestone' ? ['✨', '🎉', '⭐'][i % 3] : ['💗', '💛', '💙'][i % 3]}
              </text>
            ))}
          </g>
        )}
        {fx && fx.tone === 'bad' && (
          <g key={fx.id}>
            <g transform={`translate(${meX - 30} 70)`} fill="#64748b" fillOpacity={0.9}>
              <ellipse cx={20} cy={10} rx={20} ry={9} />
              <ellipse cx={36} cy={6} rx={15} ry={10} />
              <ellipse cx={46} cy={12} rx={12} ry={7} />
            </g>
            {Array.from({ length: 10 }, (_, i) => (
              <line key={i} className="sv-rain" x1={meX - 24 + i * 6} y1={88} x2={meX - 26 + i * 6} y2={96} stroke="#93c5fd" strokeWidth={1.5} strokeLinecap="round" style={{ animationDelay: `${(i % 4) * 0.2}s` }} />
            ))}
          </g>
        )}
      </svg>
      <div className="overlay">{children}</div>
    </div>
  )
})
