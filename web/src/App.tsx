import { AnimatePresence } from 'framer-motion'
import { Check, Globe2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { checkChannel, getProfile, login, postLife, saveProfile, startLife, type Session } from './api'
import { Splash } from './components/Splash'
import { Page, Segmented, Sheet } from './components/ui'
import { COUNTRIES, COUNTRY_BY_ID, cName } from './data/countries'
import { setCurrency, type Currency } from './engine/core'
import { SAVE_VERSION, createLife } from './engine/sim'
import type { Life } from './engine/types'
import { LANGS, detectLang, setLang, t, type Lang } from './i18n'
import { Certificate, Reveal } from './screens/Birth'
import { EndScreen } from './screens/End'
import { Home } from './screens/Home'
import { LifeScreen } from './screens/Life'
import { Onboarding } from './screens/Onboarding'
import { addMemorial, loadLife, loadMemorial, loadPrefs, resetAll, saveLife, savePrefs, type Prefs } from './store'
import { haptic, initTelegram, tg } from './telegram'

type Screen = 'boot' | 'onboarding' | 'home' | 'reveal' | 'cert' | 'life' | 'end'

export default function App() {
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs())
  const [lang, setLangState] = useState<Lang>(() => prefs.lang ?? detectLang())
  const [screen, setScreen] = useState<Screen>('boot')
  const [session, setSession] = useState<Session | null>(null)
  const [bootError, setBootError] = useState(false)
  const [life, setLife] = useState<Life | null>(null)
  const [saved, setSaved] = useState<Life | null>(() => loadLife(SAVE_VERSION))
  const [memorial, setMemorial] = useState(() => loadMemorial())
  const [settings, setSettings] = useState(false)
  const [needChannel, setNeedChannel] = useState(false)
  const [splash, setSplash] = useState(true)

  const setPrefs = useCallback((p: Prefs) => {
    setPrefsState(p)
    savePrefs(p)
    saveProfile({ lang: p.lang, currency: p.currency, minutes: p.minutes, myCountry: p.myCountry, onboarded: p.onboarded }).catch(() => {})
  }, [])

  const changeLang = useCallback(
    async (l: Lang) => {
      await setLang(l)
      setLangState(l)
      setPrefs({ ...prefs, lang: l })
    },
    [prefs, setPrefs],
  )

  // Запуск: тема, язык, сессия
  const boot = useCallback(async () => {
    setBootError(false)
    initTelegram((dark) => {
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    })
    setCurrency(prefs.currency)
    await setLang(lang)
    try {
      const s = await login()
      setSession(s)
      let p = prefs
      // Язык, выбранный в боте, не спрашиваем повторно
      if (s.lang && !prefs.lang && LANGS.some((x) => x.id === s.lang)) {
        await setLang(s.lang as Lang)
        setLangState(s.lang as Lang)
        p = { ...p, lang: s.lang as Lang }
      }
      if (s.captcha) {
        const remote = await getProfile().catch(() => null)
        if (remote?.lang && !prefs.lang) {
          await setLang(remote.lang as Lang)
          setLangState(remote.lang as Lang)
          p = { ...p, lang: remote.lang as Lang }
        }
        if (remote?.onboarded) p = { ...p, onboarded: true }
      }
      if (p !== prefs) {
        setPrefsState(p)
        savePrefs(p)
      }
      // Подписка на канал обязательна для игроков из Telegram
      let channel = false
      if (s.user.telegram) channel = await checkChannel().then((r) => !r.subscribed).catch(() => false)
      setNeedChannel(channel)
      setScreen(p.onboarded && s.captcha && !channel ? 'home' : 'onboarding')
    } catch {
      setBootError(true)
    }
  }, [lang, prefs])

  useEffect(() => {
    boot()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Кнопка «Назад» в Telegram
  useEffect(() => {
    const w = tg()
    if (!w?.BackButton) return
    const back = () => {
      haptic.tap()
      if (screen === 'life' && life) saveLife(life)
      setSaved(loadLife(SAVE_VERSION))
      setScreen('home')
    }
    if (['cert', 'life', 'end'].includes(screen)) {
      w.BackButton.show()
      w.BackButton.onClick(back)
    } else w.BackButton.hide()
    return () => w.BackButton?.offClick(back)
  }, [screen, life])

  const born = () => {
    const l = createLife()
    startLife({ id: l.id, name: l.name, countryId: l.countryId, sex: l.sex, birthYear: l.birthYear, expectancy: l.expectancy }).catch(() => {})
    saveLife(null)
    setSaved(null)
    setLife(l)
    setScreen('reveal')
    window.scrollTo({ top: 0 })
  }

  const finish = (l: Life) => {
    saveLife(null)
    setSaved(null)
    const entry = {
      id: l.id,
      name: l.name,
      countryId: l.countryId,
      flag: COUNTRY_FLAG(l.countryId),
      birthYear: l.birthYear,
      deathYear: l.birthYear + l.age,
      age: l.deathAge ?? l.age,
      cause: l.deathCause ?? '',
    }
    addMemorial(entry)
    setMemorial(loadMemorial())
    postLife({ ...entry, residence: l.residenceId, expectancy: l.expectancy, edu: l.edu, kids: l.children.length }).catch(() => {})
    setScreen('end')
    window.scrollTo({ top: 0 })
  }

  // Заставка лежит поверх и растворяется, когда приложение готово
  const overlay = splash && <Splash lang={lang} ready={screen !== 'boot' || bootError} onGone={() => setSplash(false)} />

  if (bootError)
    return (
      <div className="app" style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh', padding: 24 }}>
        {overlay}
        <div className="center">
          <p className="title3">{t('ui.error')}</p>
          <button className="btn primary mt16" onClick={boot}>
            <RefreshCw size={18} /> {t('ui.retry')}
          </button>
        </div>
      </div>
    )

  if (screen === 'boot') return <div className="app">{overlay}</div>

  const secondsPerYear = life ? (prefs.minutes * 60) / life.expectancy : 0

  return (
    <div className="app">
      {overlay}
      <AnimatePresence mode="wait">
        {screen === 'onboarding' && (
          <Page k="onb">
            <Onboarding
              lang={lang}
              needCaptcha={!session?.captcha}
              needLang={!prefs.lang}
              needChannel={needChannel}
              start={prefs.onboarded && session?.captcha && needChannel ? 'channel' : 'hello'}
              onLang={changeLang}
              onCaptcha={() => setSession((s) => (s ? { ...s, captcha: true } : s))}
              onDone={() => {
                setPrefs({ ...prefs, lang, onboarded: true })
                setNeedChannel(false)
                setScreen('home')
              }}
            />
          </Page>
        )}
        {screen === 'home' && (
          <Page k={'home' + lang}>
            <Home
              admin={!!session?.admin}
              saved={saved}
              memorial={memorial}
              onBorn={born}
              onContinue={() => {
                if (!saved) return
                setLife(saved)
                setScreen('life')
              }}
              onSettings={() => setSettings(true)}
            />
          </Page>
        )}
        {screen === 'reveal' && life && (
          <Page k="reveal">
            <Reveal life={life} onDone={() => setScreen('cert')} />
          </Page>
        )}
        {screen === 'cert' && life && (
          <Page k="cert">
            <Certificate life={life} myCountry={prefs.myCountry} secondsPerYear={secondsPerYear} onStart={() => { saveLife(life); setScreen('life'); window.scrollTo({ top: 0 }) }} />
          </Page>
        )}
        {screen === 'life' && life && (
          <Page k={'life' + life.id}>
            <LifeScreen
              life={life}
              minutes={prefs.minutes}
              pauses={prefs.pauses}
              onPausesOff={() => setPrefs({ ...prefs, pauses: false })}
              onSave={(l) => saveLife(l)}
              onDeath={finish}
              onExit={() => {
                setSaved(loadLife(SAVE_VERSION))
                setScreen('home')
              }}
            />
          </Page>
        )}
        {screen === 'end' && life && (
          <Page k={'end' + life.id}>
            <EndScreen
              life={life}
              onWords={(w) => {
                life.epitaph = w
                const list = loadMemorial()
                const m = list.find((x) => x.id === life.id)
                if (m) {
                  m.epitaph = w
                  localStorage.setItem('1in8b.memorial', JSON.stringify(list))
                  setMemorial(list)
                }
              }}
              onAgain={born}
              onHome={() => setScreen('home')}
            />
          </Page>
        )}
      </AnimatePresence>

      <Sheet open={settings} onClose={() => setSettings(false)}>
        <div className="hstack between">
          <h2 className="title2">{t('set.title')}</h2>
          <button className="btn plain" onClick={() => setSettings(false)}>
            {t('ui.done')}
          </button>
        </div>
        <div className="section-label" style={{ paddingLeft: 4 }}>
          <span className="hstack">
            <Globe2 size={14} /> {t('set.lang')}
          </span>
        </div>
        <div className="list" style={{ background: 'var(--card-2)' }}>
          {LANGS.map((l) => (
            <button key={l.id} className="row" onClick={() => { haptic.select(); changeLang(l.id) }}>
              <span style={{ fontSize: 22 }}>{l.flag}</span>
              <span className="grow body">{l.native}</span>
              {lang === l.id && <Check size={18} color="var(--blue)" strokeWidth={3} />}
            </button>
          ))}
        </div>
        <div className="section-label" style={{ paddingLeft: 4 }}>{t('home.length')}</div>
        <Segmented value={prefs.minutes} options={[5, 15, 30, 60].map((m) => ({ value: m, label: t('home.min', { n: m }) }))} onChange={(m) => setPrefs({ ...prefs, minutes: m })} />
        <div className="section-foot" style={{ paddingLeft: 4 }}>{t('home.lengthHint')}</div>
        <div className="section-label" style={{ paddingLeft: 4 }}>{t('home.myCountry')}</div>
        <div className="list" style={{ background: 'var(--card-2)' }}>
          <label className="row">
            <span className="grow body">{t('home.myCountry')}</span>
            <select value={prefs.myCountry} onChange={(e) => setPrefs({ ...prefs, myCountry: e.target.value })} style={{ border: 0, background: 'transparent', textAlign: 'right', maxWidth: '55%', appearance: 'none', color: 'var(--blue)', fontSize: 17 }}>
              <option value="">{t('home.noCountry')}</option>
              {[...COUNTRIES].sort((a, b) => cName(a).localeCompare(cName(b))).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.flag} {cName(c)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="section-foot" style={{ paddingLeft: 4 }}>{t('home.myCountryHint')}</div>
        <div className="section-label" style={{ paddingLeft: 4 }}>{t('set.currency')}</div>
        <Segmented
          value={prefs.currency}
          options={[
            { value: 'rub' as Currency, label: t('home.currencyRub') },
            { value: 'usd' as Currency, label: t('home.currencyUsd') },
          ]}
          onChange={(c) => {
            setCurrency(c)
            setPrefs({ ...prefs, currency: c })
          }}
        />
        <div className="list mt16" style={{ background: 'var(--card-2)' }}>
          <label className="row">
            <span className="grow body">{t('set.pauses')}</span>
            <input type="checkbox" checked={prefs.pauses} onChange={(e) => setPrefs({ ...prefs, pauses: e.target.checked })} style={{ width: 22, height: 22, accentColor: 'var(--green)' }} />
          </label>
        </div>
        <button
          className="btn gray block mt16"
          style={{ color: 'var(--red)' }}
          onClick={() => {
            if (!window.confirm(t('set.resetConfirm'))) return
            resetAll()
            setSaved(null)
            setMemorial([])
            setSettings(false)
          }}
        >
          {t('set.reset')}
        </button>
      </Sheet>
    </div>
  )
}

const COUNTRY_FLAG = (id: string) => COUNTRY_BY_ID[id]?.flag ?? ''
