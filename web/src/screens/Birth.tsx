import { motion } from 'framer-motion'
import { Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Globe, type GlobeHandle } from '../components/Globe'
import { REGION_GRADIENT, Story } from '../components/Story'
import { Avatar } from '../components/ui'
import { COUNTRIES, COUNTRY_BY_ID, birthShare, cName, religionName } from '../data/countries'
import { birthCountry, cap, fmtMoney, placeName, pct, quintileText } from '../engine/core'
import { pickWeighted } from '../engine/random'
import { birthStory, peerStatus } from '../engine/sim'
import type { Life } from '../engine/types'
import { dur, fmtNum, t, years, lc } from '../i18n'
import { haptic } from '../telegram'

/**
 * Рождение: глобус раскручивается и останавливается на стране,
 * камера «перелетает» к ней, затем — короткая история о месте.
 */
export function Reveal({ life, onDone }: { life: Life; onDone: () => void }) {
  const target = birthCountry(life)
  const [shown, setShown] = useState(COUNTRIES[0])
  const [phase, setPhase] = useState<'spin' | 'final' | 'fly' | 'story'>('spin')
  const globe = useRef<GlobeHandle>(null)
  const size = Math.min(460, window.innerWidth + 60)

  useEffect(() => {
    globe.current?.focus(target.id, 1500)
    let i = 0
    const total = 24
    let timer = 0
    const tick = () => {
      i++
      if (i >= total) {
        setShown(target)
        setPhase('final')
        haptic.heavy()
        timer = window.setTimeout(() => {
          setPhase('fly')
          timer = window.setTimeout(() => setPhase('story'), 950)
        }, 1500)
        return
      }
      setShown(pickWeighted(COUNTRIES, (c) => c.births))
      haptic.select()
      timer = window.setTimeout(tick, 50 + Math.pow(i / total, 3) * 420)
    }
    timer = window.setTimeout(tick, 300)
    return () => clearTimeout(timer)
  }, [target])

  if (phase === 'story') return <Story life={life} onDone={onDone} />
  const final = phase !== 'spin'
  const fly = phase === 'fly'

  return (
    <div style={{ minHeight: '100dvh', position: 'relative', overflow: 'hidden' }}>
      <div className="blobs">
        <i />
        <i />
        <i />
      </div>
      <motion.div
        className="globe-fade"
        style={{ position: 'absolute', left: '50%', top: '52%', marginLeft: -size / 2, marginTop: -size / 2, width: size }}
        animate={fly ? { scale: 5, opacity: 0 } : { scale: final ? 1.06 : 1, opacity: 1 }}
        transition={fly ? { duration: 1, ease: [0.55, 0, 0.8, 0.4] } : { type: 'spring', stiffness: 80, damping: 14 }}
      >
        <Globe size={size} ambient={false} ref={globe} />
      </motion.div>
      <div className="page above" style={{ paddingTop: 40 }}>
        <div className="eyebrow">{t('reveal.title')}</div>
        <motion.div
          key={shown.id + String(final)}
          initial={{ opacity: 0.3, x: final ? -14 : -4 }}
          animate={fly ? { opacity: 0, y: -30, scale: 1.1 } : { opacity: 1, x: 0 }}
          transition={final ? { type: 'spring', stiffness: 240, damping: 16 } : { duration: 0.08 }}
          style={{ marginTop: 14, transformOrigin: 'left' }}
        >
          <div style={{ fontSize: final ? 72 : 52, lineHeight: 1.1, transition: 'font-size .35s cubic-bezier(.2,.8,.2,1)' }}>{shown.flag}</div>
          <div className="large-title" style={{ marginTop: 6, fontSize: 'clamp(40px, 11vw, 76px)', maxWidth: 520 }}>
            {cName(shown)}
          </div>
        </motion.div>
        <motion.div className="pill glass mt16 num" initial={{ opacity: 0, y: 8 }} animate={{ opacity: final && !fly ? 1 : 0, y: final ? 0 : 8 }}>
          🎲 {t('reveal.prob', { p: pct(birthShare(target) * 100, 2) })}
        </motion.div>
      </div>
      <motion.div className="fly-veil" style={{ background: REGION_GRADIENT[target.region] }} initial={{ opacity: 0 }} animate={{ opacity: fly ? 1 : 0 }} transition={{ duration: 0.85, ease: 'easeIn' }} />
    </div>
  )
}


export function Certificate({ life, myCountry, secondsPerYear, onStart }: { life: Life; myCountry: string; secondsPerYear: number; onStart: () => void }) {
  const c = birthCountry(life)
  const mine = myCountry ? COUNTRY_BY_ID[myCountry] : null
  const sx = life.sex === 'M' ? 0 : 1
  const share = birthShare(c)
  const fields: [string, string][] = [
    [t('cert.sex'), t(life.sex === 'M' ? 'cert.male' : 'cert.female')],
    [t('cert.country'), `${c.flag} ${cName(c)}`],
    [t('cert.place'), placeName(life)],
    [t('cert.family'), quintileText(life.quintile)],
    [t('cert.parentsAge'), t('cert.parentsAgeV', { m: life.mother.age, f: life.father.age })],
    [t('cert.parentsJob'), `${cap(t('pjob.' + life.mother.job))} · ${t('pjob.' + life.father.job)}`],
    [t('cert.religion'), religionName(life.religion)],
    [t('cert.le'), years(Math.round(c.le[sx] * 10) / 10)],
    [t('cert.u5'), pct(c.u5 / 10)],
    [t('cert.gdp'), fmtMoney(c.gdp)],
  ]
  const no = `${c.id}-${life.birthYear}-${life.id.toUpperCase().slice(0, 7)}`

  return (
    <div className="page narrow" style={{ paddingTop: 24 }}>
      <motion.div initial={{ opacity: 0, y: 30, rotateX: 12 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} style={{ borderRadius: 26, overflow: 'hidden', boxShadow: 'var(--shadow-lg)', background: 'var(--card)' }}>
        <div style={{ background: REGION_GRADIENT[c.region], color: '#fff', padding: '18px 20px 22px' }}>
          <div className="hstack between">
            <span className="footnote" style={{ fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', opacity: 0.9 }}>
              {t('cert.title')}
            </span>
            <span className="caption" style={{ fontFamily: 'var(--mono)', opacity: 0.85 }}>
              {no}
            </span>
          </div>
          <div className="hstack mt16" style={{ gap: 14 }}>
            <span style={{ fontSize: 46, lineHeight: 1 }}>{c.flag}</span>
            <div>
              <div className="caption" style={{ opacity: 0.85, textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>
                {t('cert.name')}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.1 }}>{life.name}</div>
            </div>
          </div>
        </div>
        <div style={{ padding: 20 }}>
          <p className="callout" style={{ margin: 0 }}>
            {birthStory(life)}
          </p>
          <div className="mt16" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
            {fields.map(([k, v]) => (
              <div key={k}>
                <div className="caption secondary" style={{ textTransform: 'uppercase', letterSpacing: '0.03em', fontWeight: 600 }}>
                  {k}
                </div>
                <div className="subhead" style={{ fontWeight: 600 }}>
                  {v}
                </div>
              </div>
            ))}
          </div>
          <div className="fact mt16">{t('cert.odds', { p: pct(share * 100, 2), n: fmtNum(Math.round(1 / share)) })}</div>
          <div style={{ borderTop: '1.5px dashed var(--sep)', margin: '18px -20px 0' }} />
          <div className="caption mt12" style={{ fontFamily: 'var(--mono)', color: 'var(--text-3)', wordBreak: 'break-all', lineHeight: 1.5 }}>
            P&lt;{c.id}{life.last.toUpperCase().replace(/[^A-Z]/g, '')}&lt;&lt;{life.first.toUpperCase().replace(/[^A-Z]/g, '')}&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;
            <br />
            {String(life.birthYear).slice(2)}
            {String(life.birthMonth + 1).padStart(2, '0')}01{life.sex}{c.id}&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;
          </div>
        </div>
      </motion.div>

      {mine && mine.id !== c.id && (
        <>
          <div className="section-label">{t('cert.compare')}</div>
          <div className="list">
            <div className="row">
              <span className="grow" />
              <span className="footnote secondary" style={{ width: 96, textAlign: 'right' }}>
                {mine.flag} {t('cert.you')}
              </span>
              <span className="footnote secondary" style={{ width: 96, textAlign: 'right' }}>
                {c.flag} {t('cert.them')}
              </span>
            </div>
            {(
              [
                [t('cert.le'), years(mine.le[sx]), years(c.le[sx])],
                [t('cert.u5'), pct(mine.u5 / 10), pct(c.u5 / 10)],
                [t('cert.school'), dur(mine.school), dur(c.school)],
                [t('cert.gdp'), fmtMoney(mine.gdp, true), fmtMoney(c.gdp, true)],
              ] as const
            ).map(([k, a, b]) => (
              <div className="row" key={k}>
                <span className="grow subhead">{k}</span>
                <span className="subhead num" style={{ width: 96, textAlign: 'right' }}>
                  {a}
                </span>
                <span className="subhead num" style={{ width: 96, textAlign: 'right', fontWeight: 600 }}>
                  {b}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-label">{t('cert.peers')}</div>
      <div className="list">
        {life.peers.map((p) => {
          const pc = COUNTRY_BY_ID[p.countryId]
          return (
            <div className="row" key={p.name}>
              <Avatar name={p.name} />
              <span className="grow">
                <span className="body" style={{ display: 'block' }}>
                  {p.name}
                </span>
                <span className="footnote secondary">
                  {pc.flag} {cName(pc)} · {t(p.sex === 'M' ? 'cert.male' : 'cert.female')} · {lc(quintileText(p.quintile))} · {peerStatus(p, 0)}
                </span>
              </span>
            </div>
          )
        })}
      </div>
      <div className="section-foot">{t('cert.peersSub')}</div>

      <div style={{ position: 'sticky', bottom: 0, padding: '20px 0 calc(16px + var(--safe-bottom))', background: 'linear-gradient(180deg, transparent, var(--bg) 30%)' }}>
        <button className="btn primary block lg" onClick={() => { haptic.heavy(); onStart() }}>
          <Play size={18} fill="currentColor" /> {t('cert.start')}
        </button>
        <p className="footnote secondary center mt8">{t('cert.timeHint', { s: fmtNum(secondsPerYear, 0) })}</p>
      </div>
    </div>
  )
}
