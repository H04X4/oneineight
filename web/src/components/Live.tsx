import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { COUNTRY_BY_ID, cIn } from '../data/countries'
import { fmtPopulation, worldPopulation } from '../data/population'
import { cap } from '../engine/core'
import { t } from '../i18n'
import { Avatar } from './ui'
import { Globe, type GlobeHandle, type PingKind } from './Globe'

/** Сколько людей на Земле прямо сейчас — тикает вживую, ≈2 человека в секунду */
export function WorldCount() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const tick = () => {
      if (ref.current) ref.current.textContent = fmtPopulation(worldPopulation())
    }
    tick()
    const id = window.setInterval(tick, 250)
    return () => clearInterval(id)
  }, [])
  return <span ref={ref} className="num" />
}

export interface LiveEvent {
  id: number
  kind: 'birth' | 'death' | 'visit' | string
  country?: string
  payload?: { age?: number; sex?: string; new?: boolean; name?: string; photo?: string; name2?: string; photo2?: string }
  at: string
}

/** Подписка на поток событий игры (SSE) с автопереподключением */
export function useLive(onEvent?: (e: LiveEvent, fresh: boolean) => void) {
  const [events, setEvents] = useState<LiveEvent[]>([])
  const [stats, setStats] = useState<{ online: number; living: number; lives: number; players: number } | null>(null)
  const cb = useRef(onEvent)
  cb.current = onEvent

  useEffect(() => {
    let es: EventSource | null = null
    let retry = 0
    let closed = false
    const connect = () => {
      es = new EventSource('/api/users/live')
      es.addEventListener('init', (m) => {
        retry = 0
        const list = (JSON.parse((m as MessageEvent).data) as LiveEvent[]) ?? []
        setEvents(list.slice(0, 12))
        list.slice(0, 4).reverse().forEach((e, i) => setTimeout(() => cb.current?.(e, false), 600 + i * 900))
      })
      es.onmessage = (m) => {
        const e = JSON.parse(m.data) as LiveEvent
        setEvents((x) => [e, ...x].slice(0, 12))
        cb.current?.(e, true)
      }
      es.onerror = () => {
        es?.close()
        if (!closed) setTimeout(connect, Math.min(15000, 1000 * 2 ** retry++))
      }
    }
    connect()
    // свёрнутое приложение сервер не опрашивает
    const loadStats = () => !document.hidden && fetch('/api/users/stats').then((r) => r.json()).then(setStats).catch(() => {})
    loadStats()
    const id = setInterval(loadStats, 30000)
    return () => {
      closed = true
      es?.close()
      clearInterval(id)
    }
  }, [])
  return { events, stats }
}

export function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 45) return t('live.now')
  if (s < 3600) return t('live.min', { n: Math.round(s / 60) })
  if (s < 86400) return t('live.hour', { n: Math.round(s / 3600) })
  return t('live.day', { n: Math.round(s / 86400) })
}

export function eventText(e: LiveEvent) {
  const c = e.country ? COUNTRY_BY_ID[e.country] : undefined
  const name = e.payload?.name
  const by = (k: string, p: Record<string, string | number>) => cap(t(name ? k + 'By' : k, { ...p, name: name ?? '' }))
  if (e.kind === 'birth' && c) return { icon: '👶', text: by('live.birth', { where: cIn(c) }), flag: c.flag }
  if (e.kind === 'death' && c) return { icon: '🕯️', text: by('live.death', { where: cIn(c), age: e.payload?.age ?? '' }), flag: c.flag }
  if ((e.kind === 'meet' || e.kind === 'wedding') && name)
    return { icon: e.kind === 'wedding' ? '💍' : '💞', text: cap(t(e.kind === 'wedding' ? 'live.weddingBy' : 'live.meetBy', { name, name2: e.payload?.name2 ?? '?', where: c ? cIn(c) : '' })), flag: c?.flag ?? '' }
  if (e.kind === 'channel_join') return { icon: '📣', text: name ? t('live.channelBy', { name }) : t('live.channel'), flag: '' }
  return { icon: '👋', text: by(e.payload?.new ? 'live.newPlayer' : 'live.visit', {}), flag: '' }
}

/** Аватар игрока из Telegram или эмодзи события */
function EventAvatar({ e, icon }: { e: LiveEvent; icon: string }) {
  const [broken, setBroken] = useState(false)
  const photo = e.payload?.photo
  const name = e.payload?.name
  return (
    <span className="live-avatar">
      {photo && !broken ? (
        <img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : name ? (
        <Avatar name={name} />
      ) : (
        <span className="live-icon">{icon}</span>
      )}
      {(photo || name) && <span className="live-badge">{icon}</span>}
    </span>
  )
}

type Stats = { online: number; living: number; lives: number; players: number } | null

/** Лента последних событий; compact — одна плашка */
export function LiveFeed({ events, stats, compact }: { events: LiveEvent[]; stats: Stats; compact?: boolean }) {
  const [, tick] = useState(0)
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 30000)
    return () => clearInterval(id)
  }, [])
  const list = events.slice(0, compact ? 1 : 3)
  return (
    <div className="live-feed">
      {stats && (
        <div className="hstack footnote secondary" style={{ gap: 12 }}>
          <span className="hstack" style={{ gap: 6 }}>
            <span className="live-dot" /> {t('live.online', { n: stats.online })}
          </span>
          <span>{t('live.living', { n: stats.living })}</span>
        </div>
      )}
      <AnimatePresence initial={false} mode="popLayout">
        {list.map((e) => {
          const x = eventText(e)
          return (
            <motion.div
              key={e.id}
              layout
              initial={{ opacity: 0, y: -10, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className={`live-item${compact ? ' glass' : ''}`}
            >
              <EventAvatar e={e} icon={x.icon} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="subhead" style={{ display: 'block' }}>
                  {x.text} {x.flag}
                </span>
                <span className="caption secondary">{ago(e.at)}</span>
              </span>
            </motion.div>
          )
        })}
      </AnimatePresence>
      {events.length === 0 && !compact && <div className="footnote secondary">{t('live.empty')}</div>}
    </div>
  )
}

/** Глобус, на котором вспыхивают события из игры */
export function useLiveGlobe() {
  const globe = useRef<GlobeHandle>(null)
  const live = useLive((e) => {
    if (e.country && (e.kind === 'birth' || e.kind === 'death')) globe.current?.ping(e.country, e.kind as PingKind)
  })
  return { globe, ...live }
}

export { Globe }
