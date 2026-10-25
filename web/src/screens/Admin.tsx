import { AnimatePresence, motion } from 'framer-motion'
import { Activity, ArrowDownRight, ArrowUpRight, Gamepad2, Megaphone, Minus, RefreshCw, Rss, Users, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { getAdmin } from '../api'
import { ago, eventText, type LiveEvent } from '../components/Live'
import { Avatar } from '../components/ui'
import { COUNTRY_BY_ID, cName } from '../data/countries'
import { fmtNum, getIntl, t } from '../i18n'
import { haptic } from '../telegram'

type KV = { key: string; count: number }
type Counts = { today: number; yesterday: number; week: number; uniqueToday: number; uniqueYesterday: number; total: number }

interface AdminData {
  users: number
  telegram: number
  guests: number
  newToday: number
  newYesterday: number
  new7d: number
  online: number
  active24h: number
  channelMembers: number
  channel: string
  events: Record<string, Counts>
  lives: number
  livesFinished: number
  livesInProgress: number
  avgDeathAge: number
  avgExpectancy: number
  dailyUsers: KV[]
  dailyVisits: KV[]
  dailyJoins: KV[]
  hourly: KV[]
  countries: KV[]
  causes: KV[]
  langs: KV[]
  deathAges: KV[]
  recent: LiveEvent[]
}

type Sec = 'overview' | 'people' | 'channel' | 'game' | 'feed'
type Row = { label: string; icon: string; today: number; yesterday: number }

const zero: Counts = { today: 0, yesterday: 0, week: 0, uniqueToday: 0, uniqueYesterday: 0, total: 0 }
const SECS: { id: Sec; icon: LucideIcon; color: string }[] = [
  { id: 'overview', icon: Activity, color: 'var(--pink)' },
  { id: 'people', icon: Users, color: 'var(--blue)' },
  { id: 'channel', icon: Megaphone, color: 'var(--indigo)' },
  { id: 'game', icon: Gamepad2, color: 'var(--orange)' },
  { id: 'feed', icon: Rss, color: 'var(--green)' },
]
const SEC_KEY = '1in8b.adminSec'

export function AdminPanel() {
  const [d, setD] = useState<AdminData | null>(null)
  const [busy, setBusy] = useState(false)
  const [at, setAt] = useState<Date | null>(null)
  const [sec, setSecState] = useState<Sec>(() => {
    try {
      return (sessionStorage.getItem(SEC_KEY) as Sec) || 'overview'
    } catch {
      return 'overview'
    }
  })
  const setSec = (s: Sec) => {
    haptic.select()
    setSecState(s)
    try {
      sessionStorage.setItem(SEC_KEY, s)
    } catch {
      /* не страшно */
    }
  }

  const load = useCallback(async () => {
    setBusy(true)
    try {
      setD((await getAdmin()) as unknown as AdminData)
      setAt(new Date())
    } catch {
      // оставляем прошлые данные
    }
    setBusy(false)
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, 30000)
    return () => clearInterval(id)
  }, [load])

  return (
    <div style={{ maxWidth: 760 }}>
      <div className="hstack between mt24">
        <div style={{ minWidth: 0 }}>
          <h1 className="title1">{t('admin.title')}</h1>
          <div className="footnote secondary ell">
            {at ? t('admin.updated', { time: at.toLocaleTimeString(getIntl(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }) }) : t('ui.loading')}
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={() => {
            haptic.tap()
            load()
          }}
          aria-label="refresh"
        >
          <RefreshCw size={17} className={busy ? 'spin' : ''} />
        </button>
      </div>

      <div className="admin-tabs">
        <div className="sec-tabs glass" role="tablist">
          {SECS.map((s) => {
            const Icon = s.icon
            const on = sec === s.id
            return (
              <button key={s.id} role="tab" aria-selected={on} className={on ? 'on' : ''} style={on ? { color: s.color } : undefined} onClick={() => setSec(s.id)}>
                {on && <motion.i layoutId="sec-thumb" className="sec-thumb" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <Icon size={18} strokeWidth={2.1} />
                <span>{t('admin.sec.' + s.id)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {!d ? (
        <div className="mt24 subhead secondary hstack" style={{ gap: 8 }}>
          <RefreshCw size={16} className="spin" /> {t('ui.loading')}
        </div>
      ) : (
        <AnimatePresence mode="wait">
          <motion.div key={sec} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
            <SecHead sec={sec} sub={sec === 'channel' ? t('admin.sec.channelSub', { channel: d.channel }) : t('admin.sec.' + sec + 'Sub')} />
            {sec === 'overview' && <Overview d={d} />}
            {sec === 'people' && <People d={d} />}
            {sec === 'channel' && <Channel d={d} />}
            {sec === 'game' && <Game d={d} />}
            {sec === 'feed' && <Feed d={d} />}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  )
}

const evOf = (d: AdminData) => (k: string) => d.events?.[k] ?? zero

/* ——— разделы ——— */

function Overview({ d }: { d: AdminData }) {
  const ev = evOf(d)
  return (
    <>
      <div className="admin-hero mt12">
        <div className="hstack" style={{ gap: 8 }}>
          <span className="live-dot" style={{ background: '#fff' }} />
          <span className="footnote" style={{ fontWeight: 600, opacity: 0.9 }}>
            {t('admin.online')}
          </span>
        </div>
        <div className="hero-num num">{fmtNum(d.online)}</div>
        <div className="hero-stats">
          <HeroStat label={t('admin.short.visitors')} value={ev('visit').uniqueToday} />
          <HeroStat label={t('admin.short.new')} value={d.newToday} />
          <HeroStat label={t('admin.short.joined')} value={ev('channel_join').today} plus />
        </div>
      </div>
      <Compare
        rows={[
          { label: t('admin.newUsers'), icon: '🆕', today: d.newToday, yesterday: d.newYesterday },
          { label: t('admin.visitors'), icon: '👥', today: ev('visit').uniqueToday, yesterday: ev('visit').uniqueYesterday },
          { label: t('admin.visits'), icon: '👀', today: ev('visit').today, yesterday: ev('visit').yesterday },
          { label: t('admin.joins'), icon: '📣', today: ev('channel_join').today, yesterday: ev('channel_join').yesterday },
          { label: t('admin.births'), icon: '👶', today: ev('birth').today, yesterday: ev('birth').yesterday },
          { label: t('admin.deaths'), icon: '🕯️', today: ev('death').today, yesterday: ev('death').yesterday },
        ]}
      />
      <div className="mt12">
        <Spark title={t('admin.hourly')} data={d.hourly} />
      </div>
    </>
  )
}

function People({ d }: { d: AdminData }) {
  const ev = evOf(d)
  return (
    <>
      <div className="kpi-grid mt12">
        <Kpi label={t('admin.players')} value={d.users} sub={t('admin.tgGuests', { tg: d.telegram, guests: d.guests })} accent="var(--blue)" />
        <Kpi label={t('admin.active24')} value={d.active24h} accent="var(--green)" />
        <Kpi label={t('admin.new7d')} value={d.new7d} today={d.newToday} yesterday={d.newYesterday} />
        <Kpi label={t('admin.captcha')} value={ev('captcha').today} today={ev('captcha').today} yesterday={ev('captcha').yesterday} />
      </div>
      <Compare
        rows={[
          { label: t('admin.newUsers'), icon: '🆕', today: d.newToday, yesterday: d.newYesterday },
          { label: t('admin.visitors'), icon: '👥', today: ev('visit').uniqueToday, yesterday: ev('visit').uniqueYesterday },
          { label: t('admin.visits'), icon: '👀', today: ev('visit').today, yesterday: ev('visit').yesterday },
          { label: t('admin.botStarts'), icon: '🤖', today: ev('bot_start').today, yesterday: ev('bot_start').yesterday },
        ]}
      />
      <div className="admin-grid mt12">
        <Bars title={t('admin.daily')} data={d.dailyUsers} color="var(--pink)" />
        <Bars title={t('admin.dailyVisits')} data={d.dailyVisits} color="var(--blue)" />
      </div>
      <div className="card mt12">
        <Ranked data={d.langs} title={t('admin.langs')} color="var(--blue)" />
      </div>
    </>
  )
}

function Channel({ d }: { d: AdminData }) {
  const ev = evOf(d)
  const joins = ev('channel_join')
  const leaves = ev('channel_leave')
  const net = joins.week - leaves.week
  return (
    <>
      <div className="admin-hero channel mt12">
        <div className="footnote" style={{ fontWeight: 600, opacity: 0.9 }}>
          {t('admin.channelSubs')}
        </div>
        <div className="hero-num num">{fmtNum(d.channelMembers)}</div>
        <div className="footnote" style={{ opacity: 0.85 }}>
          {d.channel}
        </div>
        <div className="hero-stats">
          <HeroStat label={t('admin.short.joined')} value={joins.today} plus />
          <HeroStat label={t('admin.short.left')} value={leaves.today} />
          <HeroStat label={t('admin.short.week')} value={net} plus />
        </div>
      </div>
      <Compare
        rows={[
          { label: t('admin.joins'), icon: '📣', today: joins.today, yesterday: joins.yesterday },
          { label: t('admin.leaves'), icon: '🚪', today: leaves.today, yesterday: leaves.yesterday },
          { label: t('admin.botStarts'), icon: '🤖', today: ev('bot_start').today, yesterday: ev('bot_start').yesterday },
        ]}
      />
      <div className="mt12">
        <Bars title={t('admin.dailyJoins')} data={d.dailyJoins} color="var(--indigo)" />
      </div>
    </>
  )
}

function Game({ d }: { d: AdminData }) {
  const ev = evOf(d)
  return (
    <>
      <div className="kpi-grid mt12">
        <Kpi label={t('admin.lives')} value={d.lives} sub={`${fmtNum(d.livesInProgress)} ${t('admin.inProgress')}`} accent="var(--orange)" />
        <Kpi label={t('admin.short.deathAge')} value={d.avgDeathAge} digits={1} sub={t('admin.expected', { n: fmtNum(d.avgExpectancy, 1) })} />
        <Kpi label={t('admin.weddings')} value={ev('wedding').total} sub={t('admin.forWeek', { n: ev('wedding').week })} accent="var(--pink)" />
        <Kpi label={t('admin.shares')} value={ev('share').total} sub={t('admin.forWeek', { n: ev('share').week })} />
      </div>
      <Compare
        rows={[
          { label: t('admin.births'), icon: '👶', today: ev('birth').today, yesterday: ev('birth').yesterday },
          { label: t('admin.deaths'), icon: '🕯️', today: ev('death').today, yesterday: ev('death').yesterday },
          { label: t('admin.weddings'), icon: '💍', today: ev('wedding').today, yesterday: ev('wedding').yesterday },
          { label: t('admin.shares'), icon: '📤', today: ev('share').today, yesterday: ev('share').yesterday },
        ]}
      />
      <div className="admin-grid mt12">
        <div className="card">
          <Ranked data={d.countries} title={t('admin.countries')} color="var(--orange)" label={(k) => `${COUNTRY_BY_ID[k]?.flag ?? ''} ${COUNTRY_BY_ID[k] ? cName(COUNTRY_BY_ID[k]) : k}`} />
        </div>
        <div className="card">
          <Ranked data={d.causes} title={t('admin.causes')} color="var(--indigo)" label={(k) => t(k)} />
        </div>
        <div className="card">
          <Ranked data={d.deathAges} title={t('admin.deathAges')} color="var(--teal)" />
        </div>
      </div>
    </>
  )
}

function Feed({ d }: { d: AdminData }) {
  const list = d.recent ?? []
  return (
    <div className="card mt12" style={{ padding: '4px 16px' }}>
      {list.length === 0 && <div className="footnote secondary" style={{ padding: '14px 0' }}>—</div>}
      {list.map((e) => {
        const x = eventText(e)
        return (
          <div key={e.id} className="feed-row">
            {e.payload?.photo ? <img src={e.payload.photo} alt="" className="admin-ava" referrerPolicy="no-referrer" /> : e.payload?.name ? <Avatar name={e.payload.name} /> : <span className="live-icon">{x.icon}</span>}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="subhead clamp2">
                {x.text} {x.flag}
              </span>
              <span className="caption secondary hstack" style={{ gap: 6 }}>
                <span className="tag">
                  {x.icon} {e.kind}
                </span>
                {ago(e.at)}
              </span>
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ——— кирпичики ——— */

function SecHead({ sec, sub }: { sec: Sec; sub: string }) {
  const s = SECS.find((x) => x.id === sec)!
  const Icon = s.icon
  return (
    <div className="admin-sec-head">
      <span className="admin-sec-ico" style={{ background: s.color }}>
        <Icon size={20} strokeWidth={2.2} />
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="title2" style={{ display: 'block' }}>
          {t('admin.sec.' + sec)}
        </span>
        <span className="footnote secondary ell" style={{ display: 'block' }}>
          {sub}
        </span>
      </span>
    </div>
  )
}

function HeroStat({ label, value, plus }: { label: string; value: number; plus?: boolean }) {
  return (
    <div>
      <div className="hero-stat-num num">
        {plus && value > 0 ? '+' : ''}
        {fmtNum(value)}
      </div>
      <div className="caption ell" style={{ opacity: 0.85 }}>
        {label}
      </div>
    </div>
  )
}

function Kpi({ label, value, sub, accent, digits = 0, today, yesterday }: { label: string; value: number; sub?: string; accent?: string; digits?: number; today?: number; yesterday?: number }) {
  return (
    <motion.div className="card kpi" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}>
      <div className="footnote secondary ell">{label}</div>
      <div className="big-num num" style={{ color: accent }}>
        {fmtNum(value, digits)}
      </div>
      {today !== undefined && yesterday !== undefined ? (
        <div className="caption ell hstack" style={{ gap: 4 }}>
          <Delta a={today} b={yesterday} />
          <span className="secondary">{t('admin.vsYesterday', { a: today, b: yesterday })}</span>
        </div>
      ) : (
        sub && <div className="caption secondary ell">{sub}</div>
      )}
    </motion.div>
  )
}

function Compare({ rows }: { rows: Row[] }) {
  return (
    <div className="card mt12" style={{ padding: 0, overflow: 'hidden' }}>
      <div className="cmp-head">
        <span>{t('admin.todayVsYesterday')}</span>
        <span>{t('admin.today')}</span>
        <span>{t('admin.yesterday')}</span>
      </div>
      {rows.map((r, i) => (
        <motion.div key={r.label} className="cmp-row" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
          <span className="cmp-label">
            <span className="cmp-ico">{r.icon}</span>
            <span className="ell">{r.label}</span>
          </span>
          <span className="cmp-today num">
            {fmtNum(r.today)}
            <Delta a={r.today} b={r.yesterday} />
          </span>
          <span className="cmp-yest num">{fmtNum(r.yesterday)}</span>
        </motion.div>
      ))}
    </div>
  )
}

function Delta({ a, b }: { a: number; b: number }) {
  if (a === b) return <Minus size={13} className="delta flat" />
  return a > b ? <ArrowUpRight size={14} className="delta up" /> : <ArrowDownRight size={14} className="delta down" />
}

function Card({ title, total, children }: { title: string; total: number; children: ReactNode }) {
  return (
    <div className="card">
      <div className="hstack between" style={{ gap: 8 }}>
        <span className="headline ell">{title}</span>
        <span className="footnote secondary num">{fmtNum(total)}</span>
      </div>
      {children}
    </div>
  )
}

function Bars({ title, data, color }: { title: string; data: KV[]; color: string }) {
  const max = Math.max(1, ...data.map((x) => x.count))
  const W = 300
  const H = 110
  const bw = W / Math.max(1, data.length)
  return (
    <Card title={title} total={data.reduce((s, x) => s + x.count, 0)}>
      <svg viewBox={`0 -16 ${W} ${H + 34}`} style={{ width: '100%', marginTop: 10 }}>
        {data.map((x, i) => {
          const h = (x.count / max) * H
          const last = i === data.length - 1
          return (
            <g key={x.key}>
              <motion.rect
                x={i * bw + 2}
                width={bw - 4}
                rx={4}
                initial={{ y: H, height: 0 }}
                animate={{ y: H - Math.max(2, h), height: Math.max(2, h) }}
                transition={{ delay: i * 0.02, type: 'spring', stiffness: 160, damping: 20 }}
                fill={color}
                opacity={last ? 1 : 0.55}
              />
              {((i % 3 === 0 && i < data.length - 2) || last) && (
                <text x={i * bw + bw / 2} y={H + 14} fontSize={8.5} textAnchor="middle" fill="var(--text-3)">
                  {x.key}
                </text>
              )}
              {last && x.count > 0 && (
                <text x={i * bw + bw / 2} y={H - Math.max(2, h) - 4} fontSize={10} fontWeight={700} textAnchor="middle" fill={color}>
                  {x.count}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </Card>
  )
}

function Spark({ title, data }: { title: string; data: KV[] }) {
  const max = Math.max(1, ...data.map((x) => x.count))
  const W = 300
  const H = 100
  const pts = data.map((x, i) => [(i / Math.max(1, data.length - 1)) * W, H - (x.count / max) * (H - 8) - 4] as const)
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
  return (
    <Card title={title} total={data.reduce((s, x) => s + x.count, 0)}>
      <svg viewBox={`0 0 ${W} ${H + 16}`} style={{ width: '100%', marginTop: 10 }}>
        <defs>
          <linearGradient id="spark" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--green)" stopOpacity="0.35" />
            <stop offset="1" stopColor="var(--green)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${line} L${W},${H} L0,${H} Z`} fill="url(#spark)" />
        <motion.path d={line} fill="none" stroke="var(--green)" strokeWidth={2.2} strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2 }} />
        {data.map((x, i) =>
          i % 4 === 0 ? (
            <text key={x.key} x={(i / Math.max(1, data.length - 1)) * W} y={H + 13} fontSize={8.5} textAnchor="middle" fill="var(--text-3)">
              {x.key}
            </text>
          ) : null,
        )}
      </svg>
    </Card>
  )
}

function Ranked({ data, title, label, color }: { data: KV[]; title: string; label?: (k: string) => string; color: string }) {
  const max = Math.max(1, ...(data ?? []).map((x) => x.count))
  return (
    <div>
      <div className="headline">{title}</div>
      <div className="mt12" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {(data ?? []).length === 0 && <div className="footnote secondary">—</div>}
        {(data ?? []).map((x) => (
          <div key={x.key}>
            <div className="hstack between footnote" style={{ gap: 8 }}>
              <span className="ell">{label ? label(x.key) : x.key}</span>
              <span className="num" style={{ fontWeight: 600 }}>
                {fmtNum(x.count)}
              </span>
            </div>
            <div className="bar" style={{ height: 5, marginTop: 5 }}>
              <motion.i initial={{ width: 0 }} animate={{ width: `${(x.count / max) * 100}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} style={{ background: color }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
