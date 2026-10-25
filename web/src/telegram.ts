export const tg = (): TgWebApp | undefined => {
  const w = window.Telegram?.WebApp
  return w && w.initData ? w : undefined
}

export const inTelegram = () => !!tg()

/** Разворачивает мини-приложение на весь экран и настраивает цвета */
export function initTelegram(onTheme: (dark: boolean) => void) {
  const w = tg()
  if (!w) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    onTheme(mq.matches)
    mq.addEventListener('change', (e) => onTheme(e.matches))
    return
  }
  w.ready()
  w.expand()
  try {
    if (w.isVersionAtLeast('8.0')) {
      w.requestFullscreen?.()
      w.lockOrientation?.()
    }
    if (w.isVersionAtLeast('7.7')) w.disableVerticalSwipes?.()
  } catch {
    // старые клиенты Telegram просто остаются в развёрнутом режиме
  }
  const apply = () => {
    const dark = w.colorScheme === 'dark'
    onTheme(dark)
    const bg = dark ? '#000000' : '#f2f2f7'
    try {
      w.setHeaderColor?.(bg)
      w.setBackgroundColor?.(bg)
      w.setBottomBarColor?.(bg)
    } catch {
      // нет поддержки — ничего страшного
    }
  }
  apply()
  w.onEvent('themeChanged', apply)
  const syncInsets = () => {
    const s = w.safeAreaInset
    const c = w.contentSafeAreaInset
    const root = document.documentElement.style
    root.setProperty('--safe-top', `${(s?.top ?? 0) + (c?.top ?? 0)}px`)
    root.setProperty('--safe-bottom', `${Math.max(s?.bottom ?? 0, c?.bottom ?? 0)}px`)
  }
  syncInsets()
  w.onEvent('safeAreaChanged', syncInsets)
  w.onEvent('contentSafeAreaChanged', syncInsets)
  w.onEvent('fullscreenChanged', syncInsets)
}

export const haptic = {
  tap: () => tg()?.HapticFeedback?.impactOccurred('light'),
  soft: () => tg()?.HapticFeedback?.impactOccurred('soft'),
  heavy: () => tg()?.HapticFeedback?.impactOccurred('medium'),
  select: () => tg()?.HapticFeedback?.selectionChanged(),
  ok: () => tg()?.HapticFeedback?.notificationOccurred('success'),
  err: () => tg()?.HapticFeedback?.notificationOccurred('error'),
  warn: () => tg()?.HapticFeedback?.notificationOccurred('warning'),
}

export const tgUser = () => tg()?.initDataUnsafe.user
