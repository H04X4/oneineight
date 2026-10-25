import { motion } from 'framer-motion'
import { Download, Flower2, Home, RotateCcw, Send, Share2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Avatar } from '../components/ui'
import { COUNTRY_BY_ID, cName } from '../data/countries'
import { fmtPopulation, worldPopulation } from '../data/population'
import { birthCountry, eduName, fmtMoney, homeCountry, year } from '../engine/core'
import { jobTitle, jobTitleOf } from '../engine/jobs'
import { causeText, netWorth, peerStatus } from '../engine/sim'
import type { Life } from '../engine/types'
import { t, years } from '../i18n'
import { shareImage } from '../api'
import { renderLifeCard, topMoments } from '../components/shareCard'
import { haptic, tg } from '../telegram'
import { LifeGrid, SurvivalCard } from './Life'

export function EndScreen({ life, onWords, onAgain, onHome }: { life: Life; onWords: (w: string) => void; onAgain: () => void; onHome: () => void }) {
  const [words, setWords] = useState(life.epitaph ?? '')
  const [saved, setSaved] = useState(!!life.epitaph)
  const c = birthCountry(life)
  const hc = homeCountry(life)
  const age = life.deathAge ?? life.age
  const happiest = useMemo(() => [...life.years].sort((a, b) => b.happiness - a.happiness)[0], [life])
  const moments = useMemo(() => topMoments(life, 10), [life])
  const [preview, setPreview] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [shareMsg, setShareMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const imageRef = useRef<{ data: string; url?: string } | null>(null)

  const image = async () => {
    if (!imageRef.current) {
      const data = await renderLifeCard(life)
      imageRef.current = { data }
      setPreview(data)
    }
    return imageRef.current
  }

  useEffect(() => {
    // Готовим превью заранее, чтобы кнопка срабатывала мгновенно
    const id = window.setTimeout(() => image().catch(() => {}), 600)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const share = async () => {
    haptic.tap()
    setSharing(true)
    setShareMsg(null)
    try {
      const img = await image()
      const caption =
        t('share.caption', { name: life.name, country: `${c.flag} ${cName(c)}`, from: life.birthYear, to: year(life), age: years(age) }) +
        `\n<a href="https://t.me/oneineight_app">1 / ${fmtPopulation(worldPopulation())}</a>`
      const r = await shareImage(img.data, caption)
      img.url = r.url
      const w = tg()
      if (r.preparedId && w?.shareMessage) {
        w.shareMessage(r.preparedId, (sent) => {
          if (sent) {
            haptic.ok()
            setShareMsg({ text: t('end.shareSent'), ok: true })
          }
        })
      } else if (navigator.share) {
        const blob = await (await fetch(img.data)).blob()
        const file = new File([blob], 'life.png', { type: 'image/png' })
        await navigator.share({ files: [file], text: `${life.name} · ${cName(c)} · ${life.birthYear}–${year(life)}` }).catch(() => {})
      } else {
        setShareMsg({ text: t('end.shareFail'), ok: false })
      }
    } catch {
      setShareMsg({ text: t('end.shareFail'), ok: false })
    }
    setSharing(false)
  }

  const download = async () => {
    haptic.tap()
    const img = await image()
    const w = tg()
    if (w?.downloadFile && img.url) {
      w.downloadFile({ url: location.origin + img.url, file_name: `${life.name.replace(/\s+/g, '_')}.png` })
      return
    }
    const a = document.createElement('a')
    a.href = img.data
    a.download = `${life.name.replace(/\s+/g, '_')}.png`
    a.click()
  }
  const lastJob = life.job ? jobTitle(life.job) : life.flags.lastJob ? jobTitleOf(String(life.flags.lastJob), Number(life.flags.lastJobLevel ?? 0)) : t('end.noJob')

  const stats: [string, string][] = [
    [t('end.lived'), years(age)],
    [t('end.expected'), years(Math.round(life.expectancy))],
    [t('end.cause'), causeText(life.deathCause ?? 'cause.old')],
    [t('end.edu'), eduName(life.edu)],
    [t('end.job'), lastJob],
    [t('end.kids'), String(life.children.length)],
    [t('end.wealth'), age >= 16 ? fmtMoney(netWorth(life)) : '—'],
  ]
  if (happiest) stats.push([t('end.happiest'), t('end.happiestV', { age: years(happiest.age), n: happiest.age })])

  return (
    <div className="page narrow" style={{ paddingTop: 32 }}>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
        <div style={{ width: 64, height: 64, borderRadius: 20, display: 'grid', placeItems: 'center', background: 'var(--fill)' }}>
          <Flower2 size={34} color="var(--text-2)" />
        </div>
        <div className="eyebrow mt16">{t('end.title')}</div>
        <h1 className="large-title mt8" style={{ fontSize: 'clamp(34px, 9vw, 52px)' }}>
          {life.name}
        </h1>
        <p className="title3 secondary mt8" style={{ fontWeight: 500 }}>
          {c.flag} {t('end.years', { from: life.birthYear, to: year(life) })}
          {hc.id !== c.id ? ` · ${hc.flag} ${cName(hc)}` : ''}
        </p>
      </motion.div>

      <div className="list mt24">
        {stats.map(([k, v]) => (
          <div className="row" key={k}>
            <span className="grow subhead secondary">{k}</span>
            <span className="subhead" style={{ fontWeight: 600, textAlign: 'right' }}>
              {v}
            </span>
          </div>
        ))}
      </div>

      <div className="mt16">
        <LifeGrid life={life} />
      </div>

      <div className="mt32">
        <h2 className="title2">{t('end.top')}</h2>
        <p className="footnote secondary mt8">{t('end.topSub')}</p>
      </div>
      <div className="moments hidden-scroll">
        {moments.map((e, i) => (
          <motion.div
            key={e.id}
            className={`moment ${e.tone ?? 'neutral'}`}
            initial={{ opacity: 0, y: 24, rotate: i % 2 ? 1.5 : -1.5 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ type: 'spring', stiffness: 160, damping: 18, delay: Math.min(i, 3) * 0.06 }}
          >
            <div className="moment-top">
              <span className="moment-n">{i + 1}</span>
              <span className="moment-icon">{e.tone === 'bad' ? '🌧️' : e.tone === 'good' ? '✨' : e.starred ? '⭐' : '🌟'}</span>
            </div>
            <div className="moment-age num">{e.age}</div>
            <div className="caption" style={{ opacity: 0.85, fontWeight: 600 }}>
              {years(e.age).replace(/^[\d\s,.]+/, '')} · {e.year}
            </div>
            <p className="moment-text">{e.text}</p>
          </motion.div>
        ))}
      </div>

      <div className="card share-card mt24">
        <div className="hstack" style={{ gap: 14, alignItems: 'flex-start' }}>
          <span className="share-ico">
            <Share2 size={22} />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="headline" style={{ display: 'block' }}>
              {t('end.share')}
            </span>
            <span className="subhead secondary">{t('end.shareHint')}</span>
          </span>
        </div>
        {preview && <img src={preview} alt="" className="share-preview mt16" />}
        <div className="hstack mt16" style={{ gap: 8 }}>
          <button className="btn primary lg" style={{ flex: 1 }} disabled={sharing} onClick={share}>
            <Send size={18} /> {t('end.share')}
          </button>
          <button className="btn gray lg" style={{ flex: 'none', width: 56 }} disabled={sharing} onClick={download} aria-label={t('end.download')}>
            <Download size={20} />
          </button>
        </div>
        {shareMsg && <p className="footnote mt8" style={{ color: shareMsg.ok ? 'var(--green)' : 'var(--text-2)', fontWeight: 600 }}>{shareMsg.text}</p>}
      </div>

      {life.reflections.length > 0 && (
        <>
          <div className="section-label">{t('end.reflections')}</div>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {life.reflections.map((r) => (
              <div key={r.age}>
                <div className="footnote secondary">
                  {years(r.age)} · {r.question}
                </div>
                <div className="callout" style={{ fontStyle: 'italic' }}>
                  «{r.answer}»
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-label">{t('end.peers')}</div>
      <div className="list">
        {life.peers.map((p) => {
          const pc = COUNTRY_BY_ID[p.countryId]
          return (
            <div className="row" key={p.name}>
              <Avatar name={p.name} dead />
              <span className="grow">
                <span className="body" style={{ display: 'block' }}>
                  {pc.flag} {p.name}
                </span>
                <span className="footnote secondary">{peerStatus(p, 200)}</span>
              </span>
            </div>
          )
        })}
      </div>

      <div className="mt16">
        <SurvivalCard life={life} />
      </div>

      <div className="section-label">{t('end.words')}</div>
      <div className="card">
        <textarea className="field" rows={3} value={words} placeholder={t('end.wordsPh')} onChange={(e) => { setWords(e.target.value.slice(0, 200)); setSaved(false) }} />
        <button
          className="btn tinted block mt12"
          disabled={!words.trim() || saved}
          onClick={() => {
            haptic.ok()
            onWords(words.trim())
            setSaved(true)
          }}
        >
          {saved ? '✓ ' + t('end.saved') : t('ui.done')}
        </button>
      </div>
      <p className="footnote tertiary mt16">{t('end.helpline')}</p>

      <div style={{ position: 'sticky', bottom: 0, padding: '20px 0 calc(16px + var(--safe-bottom))', background: 'linear-gradient(180deg, transparent, var(--bg) 30%)', display: 'flex', gap: 10 }}>
        <button className="btn gray lg" onClick={onHome} style={{ flex: 'none' }} aria-label={t('end.home')}>
          <Home size={20} />
        </button>
        <button className="btn pink lg" style={{ flex: 1 }} onClick={() => { haptic.heavy(); onAgain() }}>
          <RotateCcw size={18} /> {t('end.again')}
        </button>
      </div>
    </div>
  )
}
