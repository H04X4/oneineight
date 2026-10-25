import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Check, Dices, ExternalLink, Globe2, HeartHandshake, Megaphone, RefreshCw, ShieldCheck, Sparkles, Users } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { checkChannel, newChallenge, verifyChallenge, type Challenge } from '../api'
import { Globe, LiveFeed, WorldCount, useLiveGlobe } from '../components/Live'
import { LANGS, t, type Lang } from '../i18n'
import { haptic, tg, tgUser } from '../telegram'

const HELLOS = ['Hello', '안녕하세요', 'こんにちは', '你好', 'Xin chào', 'Bonjour', 'สวัสดี', 'Hola', 'Hallo', 'Olá', 'Привет', 'Merhaba', 'Halo', 'Ciao', '您好']

export type Step = 'hello' | 'lang' | 'captcha' | 'channel' | 'welcome'

export function Onboarding({ lang, needCaptcha, needLang, needChannel, start = 'hello', onLang, onCaptcha, onDone }: {
  lang: Lang
  needCaptcha: boolean
  needLang: boolean
  needChannel: boolean
  start?: Step
  onLang: (l: Lang) => Promise<void>
  onCaptcha: () => void
  onDone: () => void
}) {
  const [step, setStep] = useState<Step>(start)
  const order: Step[] = ['hello', 'lang', 'captcha', 'channel', 'welcome']
  const needed: Record<Step, boolean> = { hello: true, lang: needLang, captcha: needCaptcha, channel: needChannel, welcome: true }
  const after = (s: Step): Step => order.slice(order.indexOf(s) + 1).find((x) => needed[x]) ?? 'welcome'
  const next = (s: Step) => {
    haptic.tap()
    setStep(s)
    window.scrollTo({ top: 0 })
  }
  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column', position: 'relative', overflowX: 'clip' }}>
      <div className="blobs">
        <i />
        <i />
        <i />
      </div>
      <AnimatePresence mode="wait">
        {step === 'hello' && (
          <Slide k="hello">
            <Hello onNext={() => next(after('hello'))} cta={needLang ? t('onb.chooseLang') : t('ui.continue')} />
          </Slide>
        )}
        {step === 'lang' && (
          <Slide k="lang">
            <LangPicker value={lang} onPick={onLang} onNext={() => next(after('lang'))} />
          </Slide>
        )}
        {step === 'captcha' && (
          <Slide k="captcha">
            <Captcha
              onPass={() => {
                onCaptcha()
                next(after('captcha'))
              }}
            />
          </Slide>
        )}
        {step === 'channel' && (
          <Slide k="channel">
            <Channel onPass={() => (start === 'channel' ? onDone() : next(after('channel')))} />
          </Slide>
        )}
        {step === 'welcome' && (
          <Slide k="welcome">
            <Welcome onNext={onDone} />
          </Slide>
        )}
      </AnimatePresence>
    </div>
  )
}

function Slide({ k, children }: { k: string; children: ReactNode }) {
  return (
    <motion.div
      key={k}
      className="above"
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -40 }}
      transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
    >
      {children}
    </motion.div>
  )
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <div className="narrow" style={{ width: '100%', padding: '20px 20px calc(24px + var(--safe-bottom))', position: 'sticky', bottom: 0, zIndex: 5 }}>
      {children}
    </div>
  )
}

/** Заголовок экрана: иконка-плитка, крупный текст — всё по левому краю */
function Header({ icon, bg, title, sub }: { icon: ReactNode; bg: string; title: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <motion.div
        initial={{ scale: 0.6, rotate: -12, opacity: 0 }}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14 }}
        style={{ width: 60, height: 60, borderRadius: 18, marginBottom: 18, display: 'grid', placeItems: 'center', background: bg, color: '#fff', boxShadow: '0 10px 26px rgba(0,0,0,.12)' }}
      >
        {icon}
      </motion.div>
      <h1 className="title1" style={{ fontSize: 32 }}>
        {title}
      </h1>
      {sub && <p className="callout secondary mt8">{sub}</p>}
    </div>
  )
}

function Hello({ onNext, cta }: { onNext: () => void; cta: string }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setI((x) => (x + 1) % HELLOS.length), 1600)
    return () => clearInterval(id)
  }, [])
  const size = Math.min(520, Math.max(320, window.innerWidth * 1.05))
  const { globe, events, stats } = useLiveGlobe()
  return (
    <>
      <div style={{ flex: 1, position: 'relative', minHeight: 520 }}>
        <div className="page" style={{ paddingTop: 36, paddingBottom: 0, position: 'relative', zIndex: 2 }}>
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="pill glass">
            <span style={{ width: 8, height: 8, borderRadius: 9, background: 'var(--pink)' }} /> 1 / <WorldCount />
          </motion.div>
          <div style={{ height: 'clamp(76px, 20vw, 130px)', display: 'flex', alignItems: 'center', marginTop: 10 }}>
            <AnimatePresence mode="wait">
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20, filter: 'blur(10px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, y: -16, filter: 'blur(10px)' }}
                transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
                className="gradient-text"
                style={{ fontFamily: 'var(--display)', fontSize: 'clamp(56px, 16vw, 112px)', fontWeight: 800, letterSpacing: '-0.04em', lineHeight: 1.1, whiteSpace: 'nowrap' }}
              >
                {HELLOS[i]}
              </motion.div>
            </AnimatePresence>
          </div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="callout secondary" style={{ maxWidth: 300 }}>
            {t('live.hint')}
          </motion.p>
        </div>
        <motion.div
          className="hello-globe"
          initial={{ opacity: 0, scale: 0.85, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 60, damping: 16, delay: 0.15 }}
          style={{ right: -size * 0.2, top: 'clamp(170px, 24vh, 250px)' }}
        >
          <Globe size={size} ref={globe} />
        </motion.div>
        <div style={{ position: 'absolute', left: 16, bottom: 6, right: 16, zIndex: 2, maxWidth: 380 }}>
          <LiveFeed events={events} stats={stats} compact />
        </div>
      </div>
      <Footer>
        <motion.button initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }} className="btn primary block lg" onClick={onNext}>
          <Globe2 size={20} /> {cta} <ArrowRight size={18} />
        </motion.button>
      </Footer>
    </>
  )
}

function LangPicker({ value, onPick, onNext }: { value: Lang; onPick: (l: Lang) => Promise<void>; onNext: () => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <>
      <div className="narrow" style={{ width: '100%', padding: '36px 20px 24px', flex: 1 }}>
        <Header icon={<Globe2 size={32} />} bg="linear-gradient(135deg,#5ac8fa,#007aff)" title={t('onb.chooseLang')} sub={t('onb.chooseLangSub')} />
        <div className="mt24" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {LANGS.map((l, i) => {
            const on = value === l.id
            return (
              <motion.button
                key={l.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.025 }}
                whileTap={{ scale: 0.96 }}
                disabled={busy}
                onClick={async () => {
                  haptic.select()
                  setBusy(true)
                  await onPick(l.id)
                  setBusy(false)
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '12px 12px',
                  borderRadius: 16,
                  textAlign: 'left',
                  background: on ? 'var(--blue)' : 'var(--card)',
                  color: on ? '#fff' : 'var(--text)',
                  boxShadow: on ? '0 8px 20px color-mix(in srgb, var(--blue) 35%, transparent)' : 'var(--shadow)',
                  transition: 'background .2s, color .2s',
                }}
              >
                <span style={{ fontSize: 24, lineHeight: 1 }}>{l.flag}</span>
                <span style={{ minWidth: 0 }}>
                  <span className="subhead" style={{ display: 'block', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {l.native}
                  </span>
                  <span className="caption" style={{ opacity: 0.7 }}>
                    {l.english}
                  </span>
                </span>
              </motion.button>
            )
          })}
        </div>
      </div>
      <Footer>
        <button className="btn primary block lg" onClick={onNext} disabled={busy}>
          {t('ui.continue')} <ArrowRight size={18} />
        </button>
      </Footer>
    </>
  )
}

function Captcha({ onPass }: { onPass: () => void }) {
  const [ch, setCh] = useState<Challenge | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [passed, setPassed] = useState(false)
  const [shake, setShake] = useState(0)

  const load = async () => {
    setBusy(true)
    setPicked([])
    try {
      setCh(await newChallenge())
    } catch {
      setMsg({ text: t('ui.error'), bad: true })
    }
    setBusy(false)
  }
  useEffect(() => {
    load()
  }, [])

  const verify = async () => {
    if (!ch) return
    setBusy(true)
    try {
      const r = await verifyChallenge(ch.id, picked)
      if (r.ok) {
        haptic.ok()
        setPassed(true)
        setMsg({ text: t('cap.ok'), bad: false })
        setTimeout(onPass, 900)
        return
      }
      haptic.err()
      setShake((x) => x + 1)
      setMsg({ text: r.retry ? t('cap.wrong') : t('cap.tooMany'), bad: true })
      if (r.retry) setPicked([])
      else await load()
    } catch {
      haptic.err()
      setMsg({ text: t('ui.error'), bad: true })
      await load()
    }
    setBusy(false)
  }

  return (
    <>
      <div className="narrow" style={{ width: '100%', padding: '36px 20px 0', flex: 1 }}>
        <Header
          icon={passed ? <Check size={34} strokeWidth={3} /> : <ShieldCheck size={32} />}
          bg={passed ? 'linear-gradient(135deg,#5be37a,#28b44a)' : 'linear-gradient(135deg,#c084fc,#5856d6)'}
          title={t('onb.captchaTitle')}
          sub={t('onb.captchaSub')}
        />
        <motion.div key={shake} animate={shake ? { x: [0, -10, 9, -6, 4, 0] } : {}} transition={{ duration: 0.45 }} className="card mt24" style={{ padding: 14 }}>
          <div className="headline" style={{ marginBottom: 12, paddingLeft: 2 }}>
            {ch ? t('cap.pick', { what: t('cap.what.' + ch.kind) }) : t('ui.loading')}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {(ch?.tiles ?? Array.from({ length: 9 }, () => '')).map((src, i) => {
              const on = picked.includes(i)
              return (
                <motion.button
                  key={(ch?.id ?? 'x') + i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.03 }}
                  whileTap={{ scale: 0.93 }}
                  disabled={!ch || busy || passed}
                  onClick={() => {
                    haptic.select()
                    setMsg(null)
                    setPicked((p) => (p.includes(i) ? p.filter((x) => x !== i) : [...p, i]))
                  }}
                  style={{ aspectRatio: '1', borderRadius: 16, background: 'var(--card-2)', position: 'relative', overflow: 'hidden', outline: on ? '3px solid var(--blue)' : 'none', outlineOffset: -3 }}
                >
                  {src && <img src={src} alt="" style={{ width: '100%', height: '100%', display: 'block', transform: on ? 'scale(0.86)' : 'none', transition: 'transform .25s cubic-bezier(.2,.8,.2,1)', borderRadius: 12 }} />}
                  {on && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ position: 'absolute', top: 6, left: 6, width: 22, height: 22, borderRadius: 99, background: 'var(--blue)', color: '#fff', display: 'grid', placeItems: 'center' }}>
                      <Check size={14} strokeWidth={3.5} />
                    </motion.span>
                  )}
                </motion.button>
              )
            })}
          </div>
          <div className="hstack between mt12">
            <span className="footnote secondary">{t('cap.selected', { n: picked.length })}</span>
            <button className="btn plain footnote" onClick={load} disabled={busy || passed}>
              <RefreshCw size={15} /> {t('cap.new')}
            </button>
          </div>
        </motion.div>
        <AnimatePresence>
          {msg && (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="subhead mt12" style={{ color: msg.bad ? 'var(--red)' : 'var(--green)', fontWeight: 600 }}>
              {msg.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <Footer>
        <button className="btn primary block lg" onClick={verify} disabled={!ch || busy || picked.length === 0 || passed}>
          {t('cap.verify')}
        </button>
      </Footer>
    </>
  )
}

function Welcome({ onNext }: { onNext: () => void }) {
  const user = tgUser()
  const items = [
    { icon: <Dices size={24} />, bg: 'linear-gradient(135deg,#ff8fab,#ff2d55)', title: t('onb.f1t'), text: t('onb.f1d') },
    { icon: <HeartHandshake size={24} />, bg: 'linear-gradient(135deg,#ffd36b,#ff9500)', title: t('onb.f2t'), text: t('onb.f2d') },
    { icon: <Users size={24} />, bg: 'linear-gradient(135deg,#7dd3fc,#007aff)', title: t('onb.f3t'), text: t('onb.f3d') },
  ]
  return (
    <>
      <div className="narrow" style={{ width: '100%', padding: '36px 20px 0', flex: 1 }}>
        <Header
          icon={<Sparkles size={32} />}
          bg="linear-gradient(135deg,#ff375f,#5e5ce6)"
          title={user?.first_name ? t('onb.welcomeTitle', { name: user.first_name }) : t('onb.welcomeTitleAnon')}
          sub={t('onb.welcomeSub')}
        />
        <div className="mt24" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((it, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22, delay: 0.12 + i * 0.1 }}
              className="card hstack"
              style={{ alignItems: 'flex-start', gap: 14, padding: 16 }}
            >
              <span style={{ width: 44, height: 44, borderRadius: 14, display: 'grid', placeItems: 'center', color: '#fff', background: it.bg, flex: 'none' }}>{it.icon}</span>
              <span>
                <span className="headline" style={{ display: 'block' }}>
                  {it.title}
                </span>
                <span className="subhead secondary">{it.text}</span>
              </span>
            </motion.div>
          ))}
        </div>
        <p className="footnote tertiary mt24">{t('onb.age')}</p>
      </div>
      <Footer>
        <button
          className="btn pink block lg"
          onClick={() => {
            haptic.heavy()
            onNext()
          }}
        >
          {t('onb.letsGo')} <ArrowRight size={18} />
        </button>
      </Footer>
    </>
  )
}

function Channel({ onPass }: { onPass: () => void }) {
  const [info, setInfo] = useState<{ channel: string; url: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const passed = useRef(false)

  const check = async (silent = false) => {
    if (passed.current) return
    setBusy(true)
    try {
      const r = await checkChannel()
      setInfo({ channel: r.channel, url: r.url })
      if (r.subscribed) {
        passed.current = true
        haptic.ok()
        setMsg({ text: t('onb.channelOk'), ok: true })
        setTimeout(onPass, 700)
      } else if (!silent) {
        haptic.err()
        setMsg({ text: t('onb.channelNo'), ok: false })
      }
    } catch {
      if (!silent) setMsg({ text: t('ui.error'), ok: false })
    }
    setBusy(false)
  }

  useEffect(() => {
    check(true)
    // Вернулись из канала — проверяем сами
    const onShow = () => document.visibilityState === 'visible' && check(true)
    document.addEventListener('visibilitychange', onShow)
    const w = tg()
    w?.onEvent('activated', () => check(true))
    return () => document.removeEventListener('visibilitychange', onShow)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const open = () => {
    if (!info) return
    haptic.tap()
    const w = tg()
    if (w?.openTelegramLink) w.openTelegramLink(info.url)
    else window.open(info.url, '_blank')
  }

  const name = info?.channel ?? '@oneineightb'
  return (
    <>
      <div className="narrow" style={{ width: '100%', padding: '36px 20px 24px', flex: 1 }}>
        <Header icon={<Megaphone size={30} />} bg="linear-gradient(135deg,#5ac8fa,#0a84ff)" title={t('onb.channelTitle')} sub={t('onb.channelSub')} />
        <motion.button whileTap={{ scale: 0.98 }} onClick={open} className="card hstack mt24" style={{ width: '100%', gap: 14, padding: 16, textAlign: 'left' }}>
          <span style={{ width: 54, height: 54, borderRadius: 999, flex: 'none', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontFamily: 'var(--display)', background: 'linear-gradient(135deg,#ff375f,#5e5ce6)', boxShadow: '0 8px 20px rgba(255,55,95,.3)' }}>
            1/8
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="headline" style={{ display: 'block' }}>
              1 / 8 000 000 000
            </span>
            <span className="subhead" style={{ color: 'var(--blue)' }}>
              {name}
            </span>
          </span>
          <ExternalLink size={20} color="var(--blue)" />
        </motion.button>
        <button className="btn tinted block lg mt12" onClick={open}>
          <Megaphone size={18} /> {t('onb.channelOpen', { channel: name })}
        </button>
        <AnimatePresence>
          {msg && (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="subhead mt12" style={{ color: msg.ok ? 'var(--green)' : 'var(--red)', fontWeight: 600 }}>
              {msg.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <Footer>
        <button className="btn primary block lg" disabled={busy} onClick={() => check(false)}>
          <Check size={18} /> {t('onb.channelCheck')}
        </button>
      </Footer>
    </>
  )
}
