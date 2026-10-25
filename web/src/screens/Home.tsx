import { AnimatePresence, motion } from 'framer-motion'
import { BarChart3, ChevronRight, Flower2, Globe2, Play, Settings2, Shield } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Globe, LiveFeed, WorldCount, useLiveGlobe } from '../components/Live'
import { AdminPanel } from './Admin'
import { Avatar } from '../components/ui'
import { COUNTRIES, COUNTRY_BY_ID, birthShare, cName } from '../data/countries'
import { pct } from '../engine/core'
import type { Life } from '../engine/types'
import { fmtNum, t, years } from '../i18n'
import type { MemorialEntry } from '../store'
import { haptic } from '../telegram'

type Tab = 'world' | 'lives' | 'data' | 'admin'

export function Home({ saved, memorial, admin, onBorn, onContinue, onSettings }: {
  saved: Life | null
  memorial: MemorialEntry[]
  admin?: boolean
  onBorn: () => void
  onContinue: () => void
  onSettings: () => void
}) {
  const [tab, setTab] = useState<Tab>('world')
  const go = (x: Tab) => {
    haptic.select()
    setTab(x)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  return (
    <div style={{ position: 'relative', minHeight: '100dvh' }}>
      <div className="blobs">
        <i />
        <i />
        <i />
      </div>
      <div className="page above" style={{ paddingBottom: 180 }}>
        <div className="hstack between">
          <span className="pill glass">
            <span className="live-dot" style={{ background: 'var(--pink)' }} /> 1 / <WorldCount />
          </span>
          <button className="icon-btn glass" onClick={onSettings} aria-label={t('ui.settings')}>
            <Settings2 size={18} />
          </button>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}>
            {tab === 'world' && <WorldTab saved={saved} onContinue={onContinue} />}
            {tab === 'lives' && <LivesTab saved={saved} memorial={memorial} onContinue={onContinue} />}
            {tab === 'data' && <DataTab />}
            {tab === 'admin' && admin && <AdminPanel />}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className={`dock${admin ? ' compact' : ''}`}>
        <nav className="dock-tabs glass">
          {(
            [
              ['world', <Globe2 size={21} key="w" />, t('home.tabWorld')],
              ['lives', <Flower2 size={21} key="l" />, t('home.tabLives')],
              ['data', <BarChart3 size={21} key="d" />, t('home.tabData')],
              ...(admin ? [['admin', <Shield size={21} key="a" />, t('home.tabAdmin')] as const] : []),
            ] as const
          ).map(([id, icon, label]) => (
            <button key={id} className={tab === id ? 'on' : ''} onClick={() => go(id as Tab)}>
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <motion.button
          whileTap={{ scale: 0.95 }}
          className="dock-born"
          onClick={() => {
            haptic.heavy()
            onBorn()
          }}
        >
          <Play size={18} fill="currentColor" />
          <span>{t('home.born')}</span>
        </motion.button>
      </div>
    </div>
  )
}

function WorldTab({ saved, onContinue }: { saved: Life | null; onContinue: () => void }) {
  const [since, setSince] = useState(0)
  const { globe, events, stats } = useLiveGlobe()
  const globeSize = Math.min(420, window.innerWidth - 32)
  useEffect(() => {
    const t0 = performance.now()
    const id = setInterval(() => setSince((performance.now() - t0) / 1000), 250)
    return () => clearInterval(id)
  }, [])
  return (
    <div className="home-hero">
      <div>
        <h1 className="large-title" style={{ marginTop: 'clamp(20px, 5vw, 56px)', fontSize: 'clamp(44px, 10vw, 84px)' }}>
          <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 10, delay: 0.15 }} style={{ color: 'var(--pink)', display: 'inline-block' }}>
            {t('app.title1')}
          </motion.span>{' '}
          {t('app.title2')}
        </h1>
        <p className="callout secondary mt12" style={{ maxWidth: 560 }}>
          {t('app.tagline')}
        </p>
        <div className="hstack mt24" style={{ gap: 28 }}>
          <Counter value={Math.floor(since * 4.3)} label={t('home.bornSince')} color="var(--pink)" />
          <Counter value={Math.floor(since * 2.0)} label={t('home.diedSince')} />
        </div>
        {saved && <ContinueCard saved={saved} onContinue={onContinue} />}
      </div>
      <div className="home-globe">
        <div className="globe-fade">
          <Globe size={globeSize} ref={globe} />
        </div>
        <div className="card glass" style={{ padding: 14, marginTop: -globeSize * 0.12, position: 'relative' }}>
          <div className="headline" style={{ marginBottom: 10 }}>
            {t('live.title')}
          </div>
          <LiveFeed events={events} stats={stats} />
        </div>
      </div>
    </div>
  )
}

function ContinueCard({ saved, onContinue }: { saved: Life; onContinue: () => void }) {
  const c = COUNTRY_BY_ID[saved.residenceId]
  return (
    <motion.button whileTap={{ scale: 0.98 }} className="card hstack mt24" onClick={onContinue} style={{ width: '100%', textAlign: 'left', gap: 14, padding: 16 }}>
      <Avatar name={saved.name} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="headline" style={{ display: 'block' }}>
          {t('home.continue')}
        </span>
        <span className="footnote secondary">{t('home.continueSub', { name: saved.name, age: years(saved.age), country: `${c.flag} ${cName(c)}` })}</span>
      </span>
      <ChevronRight size={20} color="var(--text-3)" />
    </motion.button>
  )
}

function LivesTab({ saved, memorial, onContinue }: { saved: Life | null; memorial: MemorialEntry[]; onContinue: () => void }) {
  return (
    <div style={{ maxWidth: 640 }}>
      <h1 className="title1 mt24">{t('home.memorial')}</h1>
      {saved && <ContinueCard saved={saved} onContinue={onContinue} />}
      {memorial.length === 0 ? (
        <div className="card mt16" style={{ padding: 24 }}>
          <div style={{ fontSize: 40 }}>🕯️</div>
          <p className="callout secondary mt8" style={{ marginBottom: 0 }}>
            {t('home.memorialEmpty')}
          </p>
        </div>
      ) : (
        <div className="mt16" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {memorial.slice(0, 40).map((m, i) => {
            const c = COUNTRY_BY_ID[m.countryId]
            return (
              <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.04 }} className="card hstack" style={{ gap: 14, padding: 14, alignItems: 'flex-start' }}>
                <Avatar name={m.name} dead />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="headline" style={{ display: 'block' }}>
                    {m.name}
                  </span>
                  <span className="footnote secondary">{t('home.memorialRow', { years: `${m.birthYear}–${m.deathYear}`, country: `${c.flag} ${cName(c)}`, age: years(m.age) })}</span>
                  {m.epitaph && (
                    <span className="subhead" style={{ display: 'block', fontStyle: 'italic', marginTop: 6 }}>
                      «{m.epitaph}»
                    </span>
                  )}
                </span>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function DataTab() {
  const top = useMemo(() => [...COUNTRIES].sort((a, b) => b.births - a.births).slice(0, 10), [])
  const topShare = top.reduce((s, c) => s + birthShare(c), 0)
  const maxShare = birthShare(top[0])
  return (
    <div style={{ maxWidth: 640 }}>
      <h1 className="title1 mt24">{t('home.ifBorn')}</h1>
      <p className="footnote secondary mt8">{t('home.ifBornSub')}</p>
      <div className="card mt16">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {top.map((c, i) => (
            <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '28px 1fr 60px', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 20 }}>{c.flag}</span>
              <span>
                <span className="subhead" style={{ display: 'block', marginBottom: 5 }}>
                  {cName(c)}
                </span>
                <span className="bar" style={{ display: 'block' }}>
                  <motion.i initial={{ width: 0 }} animate={{ width: `${(birthShare(c) / maxShare) * 100}%` }} transition={{ delay: 0.08 + i * 0.05, duration: 0.9, ease: [0.2, 0.8, 0.2, 1] }} style={{ background: i === 0 ? 'var(--pink)' : 'var(--blue)' }} />
                </span>
              </span>
              <span className="subhead num" style={{ textAlign: 'right', fontWeight: 600 }}>
                {pct(birthShare(c) * 100)}
              </span>
            </div>
          ))}
          <div className="hstack between footnote secondary" style={{ paddingLeft: 38 }}>
            <span>{t('home.others', { n: COUNTRIES.length - top.length })}</span>
            <span className="num">{pct((1 - topShare) * 100)}</span>
          </div>
        </div>
      </div>
      <h2 className="title2 mt32">{t('home.how')}</h2>
      <div className="mt12" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[
          ['🎲', 'home.how1'],
          ['🧭', 'home.how2'],
          ['⏸️', 'home.how3'],
        ].map(([e, k]) => (
          <div key={k} className="card hstack" style={{ gap: 14, alignItems: 'flex-start', padding: 16 }}>
            <span style={{ fontSize: 24 }}>{e}</span>
            <span className="subhead">{t(k)}</span>
          </div>
        ))}
      </div>
      <p className="footnote tertiary mt24">
        {t('home.sources')} · {t('home.lessonLink')}
      </p>
    </div>
  )
}

function Counter({ value, label, color }: { value: number; label: string; color?: string }) {
  return (
    <div>
      <div className="num" style={{ fontFamily: 'var(--display)', fontSize: 40, fontWeight: 800, letterSpacing: '-0.03em', color: color ?? 'var(--text)', lineHeight: 1 }}>
        {fmtNum(value)}
      </div>
      <div className="footnote secondary" style={{ maxWidth: 170, marginTop: 6 }}>
        {label}
      </div>
    </div>
  )
}
