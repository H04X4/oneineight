import { motion } from 'framer-motion'
import { Activity, Baby, BookOpen, Briefcase, Check, Circle, CloudRain, FastForward, GitBranch, Globe2, HandHeart, Heart, HeartPulse, Home, Info, Palette, Pause, Play, Scale, Search, Sparkles, Star, Sun, User, Users, Wand2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { beat, findMatch, getBonds, sendBond, type Bond } from '../api'
import { Scene } from '../components/Scene'
import { Avatar, Rings, Segmented, Sheet, Toast } from '../components/ui'
import { COUNTRY_BY_ID, WORLD, cIn, cName, religionName } from '../data/countries'
import { CHOICES, autoPick, chooseOption } from '../engine/choices'
import { addLog, birthCountry, cap, eduName, firstName, fmtMoney, focusDef, focusOptions, homeCountry, placeName, quintileText, year } from '../engine/core'
import { jobTitle } from '../engine/jobs'
import { survivalCurve } from '../engine/mortality'
import { REFLECT_AGES, applyPlanItem, choiceAvailable, endYear, netWorth, peerStatus, resolveAuto, situation, survivalShare, worldIncomePercentile } from '../engine/sim'
import type { ChoiceOption, FocusId, Life, LogEntry } from '../engine/types'
import { fmtNum, t, years, lc } from '../i18n'
import { haptic } from '../telegram'

const SPEEDS = [1, 2, 4, 8, 16]

const FOCUS_ICON: Record<FocusId, ReactNode> = {
  study: <BookOpen size={16} />, friends: <Users size={16} />, home: <Home size={16} />, sport: <Activity size={16} />, hobby: <Palette size={16} />,
  work: <Briefcase size={16} />, balance: <Scale size={16} />, family: <Heart size={16} />, health: <HeartPulse size={16} />, growth: <Sparkles size={16} />,
  jobhunt: <Search size={16} />, rest: <Sun size={16} />, community: <HandHeart size={16} />, grandkids: <Baby size={16} />,
}

interface ActiveChoice {
  id: string
  title: string
  text: string
  fact?: string
  kind: 'big' | 'small'
  options: ChoiceOption[]
}

export function LifeScreen({ life, minutes, pauses, onPausesOff, onSave, onDeath, onExit }: {
  life: Life
  minutes: number
  pauses: boolean
  onPausesOff: () => void
  onSave: (l: Life) => void
  onDeath: (l: Life) => void
  onExit: () => void
}) {
  const [, setVersion] = useState(0)
  const bump = useCallback(() => setVersion((v) => v + 1), [])
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [turbo, setTurbo] = useState(false)
  const [auto, setAuto] = useState(false)
  const [choice, setChoice] = useState<ActiveChoice | null>(null)
  const [reflect, setReflect] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [tab, setTab] = useState<'life' | 'profile' | 'world'>('life')
  const progressRef = useRef<HTMLDivElement>(null)

  // ——— связь с другими игроками ———
  // Серверу хватает возраста с точностью до нескольких лет: шлём раз в 4 года или при переезде
  const lastBeat = useRef<{ age: number; place: string } | null>(null)
  useEffect(() => {
    if (life.dead) return
    const place = `${life.residenceId}:${life.cityIdx}`
    const prev = lastBeat.current
    if (!prev || prev.place !== place || life.age - prev.age >= 4) {
      lastBeat.current = { age: life.age, place }
      beat({ id: life.id, age: life.age, residence: life.residenceId, city: life.cityIdx }).catch(() => {})
    }
    if (!life.partner && life.age >= 18 && life.age <= 50 && life.age % 3 === 0 && !life.flags.match) {
      findMatch({ country: life.residenceId, city: life.cityIdx, sex: life.sex === 'M' ? 'F' : 'M', age: life.age })
        .then((r) => {
          if (r.found && r.match) life.flags.match = JSON.stringify(r.match)
        })
        .catch(() => {})
    }
  }, [life, life.age])

  useEffect(() => {
    const pending = life.flags.bondPending as 'meet' | 'wedding' | undefined
    if (!pending || !life.partner?.lifeId) return
    life.flags.bondPending = ''
    sendBond({ kind: pending, lifeId: life.id, otherLifeId: life.partner.lifeId, country: life.residenceId, city: life.cityIdx }).catch(() => {})
  })

  useEffect(() => {
    const apply = (bs: Bond[]) => {
      let changed = false
      for (const b of bs) {
        if (b.myLife !== life.id || life.dead) continue
        const p = { name: b.name, sex: b.sex, age: b.age >= 18 ? b.age : life.age, alive: true, bond: 80, married: b.kind === 'wedding', years: 0, lifeId: b.lifeId, player: b.player, photo: b.photo }
        if (!life.partner && life.age >= 18) {
          life.partner = p
          addLog(life, { text: t(b.kind === 'wedding' ? 'bond.wedIn' : 'bond.meetIn', { name: b.name, player: b.player }), tone: 'milestone' })
        } else if (life.partner?.lifeId === b.lifeId && b.kind === 'wedding') {
          life.partner.married = true
          addLog(life, { text: t('bond.wedIn', { name: b.name, player: b.player }), tone: 'milestone' })
        } else {
          addLog(life, { text: t('bond.missed', { name: b.name, player: b.player }), tone: 'neutral' })
        }
        changed = true
      }
      if (changed) {
        haptic.ok()
        onSave(life)
        bump()
      }
    }
    const poll = () => !document.hidden && getBonds().then(apply).catch(() => {})
    poll()
    const id = setInterval(poll, 45000)
    return () => clearInterval(id)
  }, [life, onSave, bump])

  const secPerYear = (minutes * 60) / life.expectancy
  const st = useRef({ paused, speed, turbo, auto, modal: false, pauses })
  st.current = { paused, speed, turbo, auto, modal: !!choice || reflect, pauses }

  const showToast = useCallback((s: string) => {
    setToast(s)
    window.setTimeout(() => setToast((x) => (x === s ? null : x)), 2600)
  }, [])

  const openChoice = useCallback((id: string) => {
    const def = CHOICES[id]
    const opts = def.options(life)
    setChoice({
      id,
      kind: def.kind,
      title: typeof def.title === 'function' ? def.title(life) : def.title,
      text: typeof def.text === 'function' ? def.text(life) : def.text,
      fact: def.fact ? t(def.fact) : undefined,
      options: opts,
    })
    setTurbo(false)
    haptic.warn()
  }, [life])

  // Игровой цикл
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    let lastBump = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const dt = Math.min(0.25, (now - last) / 1000)
      last = now
      const s = st.current
      if (life.dead || s.paused || s.modal) return
      const mult = s.turbo ? Math.max(s.speed, 1) * 24 : s.speed
      life.yearFrac += (dt * mult) / secPerYear
      let changed = false
      while (life.plan.length && life.plan[0].at <= life.yearFrac) {
        const item = life.plan.shift()!
        if (item.kind === 'choice') {
          if (!choiceAvailable(life, item.id)) continue
          if (s.auto) {
            const o = resolveAuto(life, item.id)
            showToast(t('life.decidedAuto', { o: o.label }))
            changed = true
            continue
          }
          openChoice(item.id)
          bump()
          return
        }
        if (item.kind === 'reflect') {
          if (!s.pauses || s.auto) continue
          setReflect(true)
          setTurbo(false)
          bump()
          return
        }
        applyPlanItem(life, item)
        changed = true
        if (item.kind === 'death') {
          haptic.heavy()
          onSave(life)
          bump()
          window.setTimeout(() => onDeath(life), 1600)
          return
        }
      }
      if (life.yearFrac >= 1) {
        endYear(life)
        onSave(life)
        changed = true
        if (life.age % 10 === 0) haptic.soft()
      }
      if (progressRef.current) progressRef.current.style.width = `${Math.min(100, life.yearFrac * 100)}%`
      if (changed || now - lastBump > 1000) {
        lastBump = now
        bump()
      }
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [life, secPerYear, openChoice, bump, onSave, onDeath, showToast])

  const pick = (o: ChoiceOption, autoNext = false) => {
    if (!choice) return
    haptic.tap()
    chooseOption(life, choice.id, o, false)
    if (autoNext) setAuto(true)
    setChoice(null)
    onSave(life)
    bump()
  }

  const c = homeCountry(life)
  const bc = birthCountry(life)
  const sx = life.sex === 'M' ? 0 : 1

  return (
    <div className="page" style={{ paddingTop: 0 }}>
      <Toast text={toast} />
      <TopBar
        life={life}
        paused={paused}
        speed={speed}
        auto={auto}
        turbo={turbo}
        secPerYear={secPerYear}
        progressRef={progressRef}
        onPause={() => { haptic.tap(); setPaused((p) => !p) }}
        onSpeed={(s) => { setSpeed(s); setTurbo(false) }}
        onTurbo={() => { haptic.tap(); setPaused(false); setTurbo((x) => !x) }}
        onAuto={() => { haptic.tap(); setAuto((a) => { showToast(!a ? t('life.autoOn') : t('life.auto') + ' ✕'); return !a }) }}
        onExit={() => { onSave(life); onExit() }}
      />

      <div className="life-layout">
        <div className={`col-left stack${tab === 'profile' ? ' show' : ''}`}>
          <ProfileCard life={life} />
          <StatsCard life={life} />
        </div>

        <div className={`col-main stack${tab !== 'life' ? ' hide' : ''}`}>
          <SceneCard life={life} />
          <FocusCard life={life} onPick={(f) => { haptic.select(); life.focus = f; life.autoFocus = false; bump() }} />
          <WalletCard life={life} />
          <Chronicle life={life} onStar={(e) => { e.starred = !e.starred; haptic.select(); bump() }} />
        </div>

        <div className={`col-right stack${tab === 'world' ? ' show' : ''}`}>
          <FamilyCard life={life} />
          <PeersCard life={life} />
          <LifeGrid life={life} />
          <SurvivalCard life={life} />
          <div className="card">
            <div className="title3">{c.flag} {cName(c)}</div>
            <div className="mt12" style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '8px 12px' }}>
              <span className="subhead secondary">{t('cert.le')}</span>
              <span className="subhead num">{fmtNum(c.le[sx], 1)}</span>
              <span className="subhead secondary">{t('cert.u5')}</span>
              <span className="subhead num">{fmtNum(c.u5 / 10, 1)}%</span>
              <span className="subhead secondary">{t('cert.gdp')}</span>
              <span className="subhead num">{fmtMoney(c.gdp, true)}</span>
              <span className="subhead secondary">{t('cert.school')}</span>
              <span className="subhead num">{fmtNum(c.school, 1)}</span>
            </div>
            {bc.id !== c.id && <div className="footnote secondary mt12">{bc.flag} → {c.flag}</div>}
          </div>
        </div>
      </div>

      <nav className="tabbar glass">
        {(
          [
            ['profile', <User size={20} key="u" />, t('life.profile')],
            ['life', <Sun size={20} key="s" />, t('life.tabLife')],
            ['world', <Globe2 size={20} key="g" />, t('life.tabWorld')],
          ] as const
        ).map(([id, icon, label]) => (
          <button key={id} className={tab === id ? 'on' : ''} onClick={() => { haptic.select(); setTab(id); window.scrollTo({ top: 0 }) }}>
            {icon}
            {label}
          </button>
        ))}
      </nav>

      <Sheet open={!!choice} dismissible={false}>
        {choice && (
          <div>
            <div className="hstack between">
              <span className="eyebrow" style={{ color: choice.kind === 'big' ? 'var(--pink)' : 'var(--blue)' }}>
                {t(choice.kind === 'big' ? 'life.decision' : 'life.smallChoice')}
              </span>
              <span className="footnote secondary num">
                {years(life.age)} · {year(life)}
              </span>
            </div>
            <h2 className="title1 mt8">{choice.title}</h2>
            <p className="callout secondary mt8">{choice.text}</p>
            {choice.fact && <div className="fact mt12">{choice.fact}</div>}
            <div className="mt16">
              {choice.options.map((o, i) => (
                <button key={i} className="option" onClick={() => pick(o)}>
                  <span className="n">{i + 1}</span>
                  <span style={{ flex: 1 }}>
                    <span className="headline" style={{ display: 'block' }}>
                      {o.label}
                    </span>
                    {o.hint && <span className="footnote secondary">{o.hint}</span>}
                  </span>
                </button>
              ))}
            </div>
            <button
              className="btn plain block mt12 subhead"
              onClick={() => pick(autoPick(choice.options), true)}
            >
              <Wand2 size={16} /> {t('life.autoDecide')}
            </button>
          </div>
        )}
      </Sheet>

      <ReflectSheet
        open={reflect}
        life={life}
        onClose={(answer) => {
          if (answer !== null) life.reflections.push({ age: life.age, question: t('pause.q' + life.age), answer })
          setReflect(false)
          onSave(life)
          bump()
        }}
        onDisable={() => {
          onPausesOff()
          setReflect(false)
        }}
      />
    </div>
  )
}

function TopBar(p: {
  life: Life
  paused: boolean
  speed: number
  auto: boolean
  turbo: boolean
  secPerYear: number
  progressRef: React.RefObject<HTMLDivElement | null>
  onPause: () => void
  onSpeed: (s: number) => void
  onTurbo: () => void
  onAuto: () => void
  onExit: () => void
}) {
  const { life } = p
  const c = homeCountry(life)
  return (
    <div className="topbar glass">
      <div className="hstack between" style={{ gap: 12 }}>
        <div className="hstack" style={{ gap: 12, minWidth: 0 }}>
          <div style={{ textAlign: 'center', minWidth: 54 }}>
            <motion.div key={life.age} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="num" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em' }}>
              {life.age}
            </motion.div>
            <div className="caption secondary" style={{ fontWeight: 600 }}>
              {t('life.age')}
            </div>
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="headline" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {c.flag} {life.name}
            </div>
            <div className="footnote secondary num">
              {year(life)} · {t('life.yearIn', { s: fmtNum(p.turbo ? p.secPerYear / (p.speed * 24) : p.secPerYear / p.speed, p.secPerYear / p.speed < 10 ? 1 : 0) })}
            </div>
          </div>
        </div>
        <div className="hstack" style={{ gap: 6, flex: 'none' }}>
          <button className={`icon-btn${p.paused ? ' on' : ''}`} onClick={p.onPause} aria-label={p.paused ? t('life.play') : t('life.pause')}>
            {p.paused ? <Play size={17} fill="currentColor" /> : <Pause size={17} fill="currentColor" />}
          </button>
          <button className="icon-btn" onClick={p.onExit} aria-label={t('life.exit')}>
            <X size={18} />
          </button>
        </div>
      </div>
      <div className="bar mt8" style={{ height: 4 }}>
        <i ref={p.progressRef} style={{ background: 'var(--pink)', width: 0, transition: 'width .12s linear' }} />
      </div>
      <div className="hstack mt8 hidden-scroll" style={{ gap: 8, overflowX: 'auto' }}>
        <div style={{ minWidth: 170, flex: 1, maxWidth: 320 }}>
          <Segmented value={p.speed} options={SPEEDS.map((s) => ({ value: s, label: `${s}×` }))} onChange={p.onSpeed} />
        </div>
        <button className={`btn sm ${p.turbo ? 'primary' : 'gray'}`} onClick={p.onTurbo} style={{ flex: 'none' }} aria-label={t('life.next')}>
          <FastForward size={15} /> <span className="lbl">{t('life.next')}</span>
        </button>
        <button className={`btn sm ${p.auto ? 'primary' : 'gray'}`} onClick={p.onAuto} style={{ flex: 'none' }} aria-label={t('life.auto')}>
          <Wand2 size={15} /> <span className="lbl">{t('life.auto')}</span>
        </button>
      </div>
    </div>
  )
}

function SceneCard({ life }: { life: Life }) {
  const sit = situation(life).split(' · ')
  return (
    <Scene life={life} age={life.age} lastLog={life.log[0]}>
      <div>
        <div className="subhead" style={{ fontWeight: 700, opacity: 0.95 }}>
          {placeName(life)}
        </div>
        <div className="hstack" style={{ alignItems: 'flex-end', gap: 6 }}>
          <span className="num" style={{ fontFamily: 'var(--display)', fontSize: 64, fontWeight: 300, lineHeight: 0.95, letterSpacing: '-0.05em' }}>
            {life.age}
          </span>
          <span className="headline" style={{ paddingBottom: 6, opacity: 0.95 }}>
            {t('u.years', { n: life.age }).replace(/^[\d\s,.]+/, '')}
          </span>
        </div>
        <div className="footnote" style={{ fontWeight: 600, opacity: 0.95, maxWidth: '62%', marginTop: 2 }}>
          {sit.slice(0, -1).join(' · ') || sit[0]}
        </div>
      </div>
    </Scene>
  )
}

const FOCUS_TINT: Partial<Record<FocusId, string>> = {
  study: '#0a84ff', friends: '#ff9f0a', home: '#30b0c7', sport: '#30d158', hobby: '#bf5af2', work: '#5e5ce6', balance: '#64d2ff',
  family: '#ff375f', health: '#ff453a', growth: '#ffd60a', jobhunt: '#0a84ff', rest: '#ff9f0a', community: '#30d158', grandkids: '#ff6482',
}

function FocusCard({ life, onPick }: { life: Life; onPick: (f: FocusId) => void }) {
  const opts = focusOptions(life)
  return (
    <div className="card">
      <div className="card-title">
        <span className="title3">{t('life.focus')}</span>
      </div>
      {opts.length === 0 ? (
        <p className="subhead secondary" style={{ margin: 0 }}>
          {t('life.focusBaby')}
        </p>
      ) : (
        <>
          <div className="footnote secondary" style={{ marginTop: -6, marginBottom: 12 }}>
            {t('focus.choose')}
          </div>
          <div className="focus-grid">
            {opts.map((f) => {
              const d = focusDef(f)
              const on = life.focus === f
              const tint = FOCUS_TINT[f] ?? '#0a84ff'
              return (
                <motion.button key={f} whileTap={{ scale: 0.96 }} className={`focus-tile${on ? ' on' : ''}`} style={{ ['--tint' as string]: tint }} onClick={() => onPick(f)}>
                  <span className="focus-ico">{FOCUS_ICON[f]}</span>
                  <span className="focus-txt">
                    <span className="focus-t ell">{d.label}</span>
                    <span className="focus-h ell">{d.hint}</span>
                  </span>
                  {on && (
                    <motion.span layoutId="focus-check" className="focus-check">
                      <Check size={12} strokeWidth={3.5} />
                    </motion.span>
                  )}
                </motion.button>
              )
            })}
          </div>
          <p className="footnote secondary mt12" style={{ marginBottom: 0 }}>
            {t('life.focusHint')}
          </p>
        </>
      )}
    </div>
  )
}

function WalletCard({ life }: { life: Life }) {
  const entries = life.ledger ?? []
  const lastAge = entries.find((e) => e.text === t('ledger.living'))?.age ?? life.age - 1
  const yearRows = entries.filter((e) => e.age === lastAge)
  const inc = yearRows.filter((e) => e.amount > 0).reduce((s, e) => s + e.amount, 0)
  const exp = yearRows.filter((e) => e.amount < 0).reduce((s, e) => s + e.amount, 0)
  const net = netWorth(life)
  return (
    <div className="card wallet">
      <div className="card-title">
        <span className="title3">{t('wallet.title')}</span>
        {life.ownsHome && <span className="pill">🏠 {t('life.ownHome')}</span>}
      </div>
      {life.age < 16 ? (
        <p className="subhead secondary" style={{ margin: 0 }}>
          {t('life.livesWithParents')} · {quintileText(life.quintile)}
        </p>
      ) : (
        <>
          <div className="wallet-hero">
            <div>
              <div className="footnote secondary">{t('wallet.balance')}</div>
              <div className="wallet-sum num" style={{ color: life.wealth < 0 ? 'var(--red)' : 'var(--text)' }}>
                {fmtMoney(life.wealth)}
              </div>
              {Math.abs(net - life.wealth) > 1 && (
                <div className="footnote secondary">
                  {t('wallet.net')}: {fmtMoney(net, true)}
                </div>
              )}
            </div>
          </div>
          {yearRows.length > 0 && (
            <div className="wallet-year">
              <div>
                <div className="caption secondary">{t('wallet.income')} · {t('wallet.year', { age: years(lastAge) })}</div>
                <div className="headline num" style={{ color: 'var(--green)' }}>
                  +{fmtMoney(inc, true)}
                </div>
              </div>
              <div>
                <div className="caption secondary">{t('wallet.spent')}</div>
                <div className="headline num" style={{ color: 'var(--red)' }}>
                  {fmtMoney(exp, true)}
                </div>
              </div>
            </div>
          )}
          <div className="footnote secondary mt12" style={{ fontWeight: 600 }}>
            {t('wallet.history')}
          </div>
          {entries.length === 0 ? (
            <p className="subhead secondary">{t('wallet.empty')}</p>
          ) : (
            <div className="ledger">
              {entries.slice(0, 8).map((e) => (
                <div key={e.id} className="ledger-row">
                  <span className={`ledger-dot ${e.amount > 0 ? 'in' : 'out'}`}>{e.amount > 0 ? '↓' : '↑'}</span>
                  <span className="ledger-text ell">{e.text}</span>
                  <span className="ledger-amt num" style={{ color: e.amount > 0 ? 'var(--green)' : 'var(--text)' }}>
                    {e.amount > 0 ? '+' : ''}
                    {fmtMoney(e.amount, true)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const TONE_ICON: Record<string, { icon: ReactNode; bg: string }> = {
  milestone: { icon: <Star size={15} fill="currentColor" />, bg: 'linear-gradient(135deg,#8b8aff,#5e5ce6)' },
  good: { icon: <Sparkles size={15} />, bg: 'linear-gradient(135deg,#5be37a,#28b44a)' },
  bad: { icon: <CloudRain size={15} />, bg: 'linear-gradient(135deg,#ffb15c,#ff6b3d)' },
  decision: { icon: <GitBranch size={15} />, bg: 'linear-gradient(135deg,#5ac8fa,#0a84ff)' },
  neutral: { icon: <Circle size={8} fill="currentColor" />, bg: 'var(--fill-2)' },
}

function Chronicle({ life, onStar }: { life: Life; onStar: (e: LogEntry) => void }) {
  const [limit, setLimit] = useState(14)
  // Анимируем только строки, появившиеся после прошлой отрисовки
  const seen = useRef(life.log[0]?.id ?? 0)
  const prev = seen.current
  useEffect(() => {
    seen.current = life.log[0]?.id ?? 0
  })
  // Группы по возрасту: новые сверху
  const groups: { age: number; year: number; items: LogEntry[] }[] = []
  for (const e of life.log) {
    const g = groups[groups.length - 1]
    if (g && g.age === e.age) g.items.push(e)
    else groups.push({ age: e.age, year: e.year, items: [e] })
  }
  return (
    <div className="card">
      <div className="card-title" style={{ marginBottom: 4 }}>
        <span className="title3">{t('life.chronicle')}</span>
        <span className="footnote secondary">{t('life.chronicleHint')}</span>
      </div>
      {groups.slice(0, limit).map((g) => (
        <section key={g.age} className="tl-section">
          <div className="tl-head">
            <span className="tl-age num">{g.age}</span>
            <span className="footnote secondary">
              {t('u.years', { n: g.age }).replace(/^[\d\s,.]+/, '')} · {g.year}
            </span>
          </div>
          {g.items.map((e) => {
            const tone = TONE_ICON[e.tone ?? 'neutral'] ?? TONE_ICON.neutral
            return (
              <div key={e.id} className={`tl-item ${e.tone ?? 'neutral'}${e.id > prev ? ' enter' : ''}`} onClick={() => onStar(e)}>
                <span className="tl-ico" style={{ background: tone.bg }}>
                  {tone.icon}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span className="tl-text">{e.text}</span>
                  {e.fact && (
                    <span className="tl-fact">
                      <Info size={12} style={{ flex: 'none', marginTop: 2 }} /> {e.fact}
                    </span>
                  )}
                  {e.money ? (
                    <span className="tl-money" style={{ color: e.money > 0 ? 'var(--green)' : 'var(--red)' }}>
                      {e.money > 0 ? '+' : ''}
                      {fmtMoney(e.money, true)}
                    </span>
                  ) : null}
                </span>
                <span className={`tl-star${e.starred ? ' on' : ''}`}>
                  <Star size={16} fill={e.starred ? 'currentColor' : 'none'} />
                </span>
              </div>
            )
          })}
        </section>
      ))}
      {groups.length > limit && (
        <button className="btn gray block mt12" onClick={() => setLimit((x) => x + 20)}>
          {t('life.more')}
        </button>
      )}
    </div>
  )
}

function ProfileCard({ life }: { life: Life }) {
  const c = birthCountry(life)
  const rows: [string, string][] = [
    [t('cert.sex'), t(life.sex === 'M' ? 'cert.male' : 'cert.female')],
    [t('cert.country'), `${c.flag} ${cName(c)}`],
    [t('life.residence'), placeName(life)],
    [t('cert.religion'), religionName(life.religion)],
    [t('cert.family'), quintileText(life.quintile)],
    [t('life.edu'), life.inSchool ? t('edu.inSchool', { level: lc(eduName(life.edu === 'none' ? 'primary' : life.edu === 'primary' ? 'secondary' : 'high')) }) : eduName(life.edu)],
  ]
  if (life.job) rows.push([t('life.job'), jobTitle(life.job)])
  if (life.temperament) rows.push([t('life.temperament'), t('temp.' + life.temperament)])
  rows.push([t('life.talent'), t(life.talent)])
  if (life.hobby) rows.push([t('life.hobby'), t('life.hobbyLv', { h: t('hobby.' + life.hobby), n: Math.floor(life.hobbyLevel) })])
  return (
    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="hstack" style={{ gap: 14, padding: 18 }}>
        <Avatar name={life.name} size="lg" />
        <div style={{ minWidth: 0 }}>
          <div className="title2" style={{ overflowWrap: 'anywhere' }}>{life.name}</div>
          <div className="subhead secondary">
            {life.birthYear} · {c.flag} {cName(c)}
          </div>
        </div>
      </div>
      <div className="kv-list">
        {rows.map(([k, v]) => (
          <div key={k} className="kv-row">
            <span className="kv-k">{k}</span>
            <span className="kv-v">{v}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatsCard({ life }: { life: Life }) {
  const items = [
    { k: 'health', v: life.stats.health, c: 'var(--ring-health)' },
    { k: 'happiness', v: life.stats.happiness, c: 'var(--ring-happy)' },
    { k: 'knowledge', v: life.stats.knowledge, c: 'var(--ring-know)' },
    { k: 'relations', v: life.stats.relations, c: 'var(--ring-rel)' },
  ]
  return (
    <div className="card" style={{ padding: 20 }}>
      <div className="title3">{t('life.stats')}</div>
      <div className="stats-wrap">
        <Rings rings={items.map((i) => ({ value: i.v, color: i.c, label: i.k }))} size={132} />
        <div className="stats-list">
          {items.map((i) => (
            <div key={i.k} className="stat-row">
              <div className="hstack between">
                <span className="subhead" style={{ fontWeight: 600 }}>
                  {t('stat.' + i.k)}
                </span>
                <span className="num headline" style={{ color: i.c }}>
                  {Math.round(i.v)}
                </span>
              </div>
              <div className="bar" style={{ height: 6, marginTop: 6 }}>
                <i style={{ width: `${i.v}%`, background: i.c, transition: 'width .8s cubic-bezier(.2,.8,.2,1)' }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function FamilyCard({ life }: { life: Life }) {
  const people: { role: string; name: string; sub: string; alive: boolean }[] = [
    { role: t('life.mother'), name: life.mother.name, sub: life.mother.alive ? years(life.mother.age) : t('life.deceased'), alive: life.mother.alive },
    { role: t('life.father'), name: life.father.name, sub: life.father.alive ? years(life.father.age) : t('life.deceased'), alive: life.father.alive },
  ]
  if (life.partner) people.push({ role: t(life.partner.married ? 'life.spouse' : 'life.partner'), name: life.partner.name, sub: years(life.partner.age), alive: true })
  for (const s of life.siblings) people.push({ role: t('life.siblings'), name: s.name, sub: s.age >= 0 ? years(Math.max(0, s.age)) : '', alive: s.alive })
  for (const ch of life.children) people.push({ role: t('life.children'), name: ch.name, sub: ch.alive ? years(year(life) - ch.birthYear) : t('life.deceased'), alive: ch.alive })
  return (
    <div className="card">
      <div className="title3">{t('life.family')}</div>
      <div className="mt12" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {people.map((p, i) => (
          <div key={i} className="hstack" style={{ gap: 12 }}>
            <Avatar name={p.name} dead={!p.alive} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="subhead" style={{ fontWeight: 600 }}>
                {firstName(p.name, life.nameSet)}
              </div>
              <div className="footnote secondary">
                {p.role} · {p.sub}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function PeersCard({ life }: { life: Life }) {
  return (
    <div className="card">
      <div className="title3">{t('life.peers')}</div>
      <div className="mt12" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {life.peers.map((p) => {
          const pc = COUNTRY_BY_ID[p.countryId]
          const dead = life.age > p.deathAge
          return (
            <div key={p.name} className="hstack" style={{ gap: 12 }}>
              <span style={{ fontSize: 26, filter: dead ? 'grayscale(1)' : 'none', opacity: dead ? 0.5 : 1 }}>{pc.flag}</span>
              <div style={{ minWidth: 0 }}>
                <div className="subhead" style={{ fontWeight: 600 }}>
                  {p.name}
                </div>
                <div className="footnote secondary">{peerStatus(p, life.age)}</div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function LifeGrid({ life }: { life: Life }) {
  const exp = Math.round(life.expectancy)
  const total = Math.max(80, Math.ceil((Math.max(exp, life.age) + 1) / 10) * 10)
  const byAge = new Map(life.years.map((y) => [y.age, y]))
  return (
    <div className="card">
      <div className="title3">{t('life.grid')}</div>
      <div className="life-grid mt12">
        {Array.from({ length: total }, (_, a) => {
          const y = byAge.get(a)
          const now = a === life.age && !life.dead
          const hue = y ? Math.round(y.happiness) : 0
          const bg = y ? `color-mix(in srgb, var(--green) ${Math.max(18, hue)}%, var(--fill))` : now ? 'var(--pink)' : undefined
          return <div key={a} className={`life-cell${a === exp ? ' exp' : ''}${now ? ' now' : ''}`} style={{ background: bg }} title={String(a)} />
        })}
      </div>
      <div className="footnote secondary mt12">{t('life.gridHint', { le: fmtNum(life.expectancy, 1) })}</div>
    </div>
  )
}

export function SurvivalCard({ life }: { life: Life }) {
  const c = birthCountry(life)
  const sx = life.sex === 'M' ? 0 : 1
  const curve = useMemo(() => survivalCurve(c.u5, c.le[sx]), [c, sx])
  const world = useMemo(() => survivalCurve(WORLD.u5, WORLD.le[sx]), [sx])
  const W = 300
  const H = 150
  const path = (arr: number[]) => arr.slice(0, 101).map((v, i) => `${i ? 'L' : 'M'}${(i / 100) * W},${H - v * H}`).join(' ')
  const age = Math.min(100, life.age)
  const share = survivalShare(life)
  return (
    <div className="card">
      <div className="title3">{t('life.survival')}</div>
      <div className="footnote secondary">{t('life.survivalHint')}</div>
      <svg viewBox={`-4 -6 ${W + 8} ${H + 22}`} style={{ width: '100%', marginTop: 12, overflow: 'visible' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={0} x2={W} y1={H - g * H} y2={H - g * H} stroke="var(--sep)" strokeWidth={0.6} />
        ))}
        {[0, 20, 40, 60, 80, 100].map((a) => (
          <text key={a} x={(a / 100) * W} y={H + 14} fontSize={9} fill="var(--text-3)" textAnchor="middle">
            {a}
          </text>
        ))}
        <path d={path(world)} fill="none" stroke="var(--text-3)" strokeWidth={1.5} strokeDasharray="4 3" />
        <path d={`${path(curve)} L${W},${H} L0,${H} Z`} fill="color-mix(in srgb, var(--pink) 12%, transparent)" />
        <path d={path(curve)} fill="none" stroke="var(--pink)" strokeWidth={2.2} />
        <circle cx={(age / 100) * W} cy={H - share * H} r={5} fill="var(--pink)" stroke="var(--card)" strokeWidth={2} />
      </svg>
      <div className="hstack between footnote mt8">
        <span style={{ color: 'var(--pink)', fontWeight: 600 }}>
          {c.flag} {t('life.alivePct', { p: Math.round(share * 100) })}
        </span>
        <span className="secondary">┄ {t('life.world')}</span>
      </div>
    </div>
  )
}

function ReflectSheet({ open, life, onClose, onDisable }: { open: boolean; life: Life; onClose: (answer: string | null) => void; onDisable: () => void }) {
  const [text, setText] = useState('')
  useEffect(() => {
    if (open) setText('')
  }, [open])
  const a = life.age
  const c = birthCountry(life)
  const ctx: string[] = []
  if (a === 5) ctx.push(cap(t(life.sex === 'F' ? 'pause.ctx5f' : 'pause.ctx5', { country: cIn(c), p: fmtNum(c.u5 / 10, 1), name: life.first })))
  if (a === 15) ctx.push(t('pause.ctx15', { peers: life.peers.map((p) => `${firstName(p.name, COUNTRY_BY_ID[p.countryId].names)} (${COUNTRY_BY_ID[p.countryId].flag}): ${peerStatus(p, a)}`).join('; ') }))
  if (a === 30 && life.income > 0) ctx.push(t('pause.ctx30', { p: worldIncomePercentile(life.income) }))
  if (a >= 50) ctx.push(t('pause.ctxAlive', { p: Math.round(survivalShare(life) * 100) }))
  return (
    <Sheet open={open && REFLECT_AGES.includes(a)} dismissible={false}>
      <div className="hstack between">
        <span className="eyebrow" style={{ color: 'var(--teal)' }}>
          {t('life.pause')}
        </span>
        <span className="footnote secondary num">{year(life)}</span>
      </div>
      <h2 className="title1 mt8">{t('life.pauseTitle', { name: life.first, age: years(a), n: a })}</h2>
      {ctx.map((s, i) => (
        <div key={i} className="fact mt12">
          {s}
        </div>
      ))}
      <p className="title3 mt16" style={{ fontWeight: 600 }}>
        {t('pause.q' + a)}
      </p>
      <textarea className="field mt12" rows={3} value={text} placeholder={t('life.pausePlaceholder')} onChange={(e) => setText(e.target.value.slice(0, 280))} />
      <button className="btn primary block mt12" onClick={() => onClose(text.trim() || null)}>
        {t('life.pauseWrite')}
      </button>
      <button className="btn gray block mt8" onClick={() => onClose(null)}>
        {t('life.pauseKeep')}
      </button>
      <button className="btn plain block mt8 footnote" onClick={onDisable}>
        {t('life.pauseDisable')}
      </button>
    </Sheet>
  )
}
