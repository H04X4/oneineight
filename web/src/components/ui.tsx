import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, type ReactNode } from 'react'
import { haptic } from '../telegram'

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void }) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value))
  return (
    <div className="segmented" role="tablist">
      <motion.div
        className="thumb"
        initial={false}
        animate={{ left: `calc(${(idx * 100) / options.length}% + 2px)`, width: `calc(${100 / options.length}% - 4px)` }}
        transition={{ type: 'spring', stiffness: 500, damping: 38 }}
        style={{ top: 2, bottom: 2, right: 'auto' }}
      />
      {options.map((o) => (
        <button
          key={String(o.value)}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => {
            if (o.value !== value) haptic.select()
            onChange(o.value)
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, children, dismissible = true }: { open: boolean; onClose?: () => void; children: ReactNode; dismissible?: boolean }) {
  useEffect(() => {
    if (!open || !dismissible) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, dismissible, onClose])
  const desktop = typeof window !== 'undefined' && window.innerWidth >= 720
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => dismissible && onClose?.()}
          />
          <motion.div
            className="sheet"
            role="dialog"
            aria-modal="true"
            initial={desktop ? { opacity: 0, scale: 0.94, y: '-46%' } : { y: '100%' }}
            animate={desktop ? { opacity: 1, scale: 1, y: '-50%' } : { y: 0 }}
            exit={desktop ? { opacity: 0, scale: 0.96, y: '-48%' } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            drag={!desktop && dismissible ? 'y' : false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 120) onClose?.()
            }}
          >
            <div className="grabber" />
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export interface RingSpec {
  value: number
  color: string
  label: string
}

/** Кольца в духе Apple Watch */
export function Rings({ rings, size = 132 }: { rings: RingSpec[]; size?: number }) {
  const stroke = size * 0.095
  const gap = stroke * 0.22
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)', flex: 'none' }} aria-hidden>
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + gap)
        const c = 2 * Math.PI * radius
        return (
          <g key={r.label}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.color} strokeOpacity={0.2} strokeWidth={stroke} />
            <motion.circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={r.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={c}
              initial={false}
              animate={{ strokeDashoffset: c * (1 - Math.max(0.01, Math.min(1, r.value / 100))) }}
              transition={{ type: 'spring', stiffness: 60, damping: 18 }}
            />
          </g>
        )
      })}
    </svg>
  )
}

export function Row({ icon, iconBg, title, sub, value, onClick, chevron }: { icon?: ReactNode; iconBg?: string; title: ReactNode; sub?: ReactNode; value?: ReactNode; onClick?: () => void; chevron?: boolean }) {
  const inner = (
    <>
      {icon && (
        <span className="row-icon" style={{ background: iconBg }}>
          {icon}
        </span>
      )}
      <span className="grow">
        <span className="body" style={{ display: 'block' }}>
          {title}
        </span>
        {sub && (
          <span className="footnote secondary" style={{ display: 'block' }}>
            {sub}
          </span>
        )}
      </span>
      {value !== undefined && <span className="value">{value}</span>}
      {chevron && (
        <svg className="chev" width="8" height="14" viewBox="0 0 8 14">
          <path d="M1 1l6 6-6 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </>
  )
  if (onClick)
    return (
      <button className={`row${icon ? ' with-icon' : ''}`} onClick={onClick}>
        {inner}
      </button>
    )
  return <div className={`row${icon ? ' with-icon' : ''}`}>{inner}</div>
}

export function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase()
}

const AVATAR_GRADIENTS = [
  ['#ff9a9e', '#f6416c'],
  ['#a1c4fd', '#3f7cf5'],
  ['#84fab0', '#2bb673'],
  ['#fbc2eb', '#a66cff'],
  ['#ffd26f', '#ff8a00'],
  ['#8fd3f4', '#3aa0c8'],
]

export function Avatar({ name, size, dead }: { name: string; size?: 'lg'; dead?: boolean }) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const [a, b] = AVATAR_GRADIENTS[h % AVATAR_GRADIENTS.length]
  return (
    <span className={`avatar${size ? ' ' + size : ''}${dead ? ' dead' : ''}`} style={{ background: `linear-gradient(180deg, ${a}, ${b})` }}>
      {initials(name)}
    </span>
  )
}

export function Toast({ text }: { text: string | null }) {
  return (
    <AnimatePresence>
      {text && (
        <motion.div className="toast glass" initial={{ y: -40, opacity: 0, x: '-50%' }} animate={{ y: 0, opacity: 1, x: '-50%' }} exit={{ y: -40, opacity: 0, x: '-50%' }} transition={{ type: 'spring', stiffness: 400, damping: 32 }}>
          {text}
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function Page({ children, k }: { children: ReactNode; k: string }) {
  return (
    <motion.div key={k} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  )
}
