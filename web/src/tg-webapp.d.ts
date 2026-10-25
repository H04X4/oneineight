// Минимальные типы Telegram Mini Apps (https://core.telegram.org/bots/webapps)
export {}

declare global {
  interface TgUser {
    id: number
    first_name: string
    last_name?: string
    username?: string
    language_code?: string
    photo_url?: string
  }

  interface TgWebApp {
    initData: string
    initDataUnsafe: { user?: TgUser; start_param?: string }
    version: string
    platform: string
    colorScheme: 'light' | 'dark'
    isExpanded: boolean
    isFullscreen?: boolean
    themeParams: Record<string, string>
    safeAreaInset?: { top: number; bottom: number; left: number; right: number }
    contentSafeAreaInset?: { top: number; bottom: number; left: number; right: number }
    ready(): void
    expand(): void
    close(): void
    shareMessage?(id: string, cb?: (sent: boolean) => void): void
    openTelegramLink?(url: string): void
    openLink?(url: string): void
    downloadFile?(p: { url: string; file_name: string }, cb?: (ok: boolean) => void): void
    isVersionAtLeast(v: string): boolean
    requestFullscreen?(): void
    exitFullscreen?(): void
    disableVerticalSwipes?(): void
    lockOrientation?(): void
    setHeaderColor?(c: string): void
    setBackgroundColor?(c: string): void
    setBottomBarColor?(c: string): void
    enableClosingConfirmation?(): void
    onEvent(e: string, cb: () => void): void
    offEvent(e: string, cb: () => void): void
    HapticFeedback?: {
      impactOccurred(s: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'): void
      notificationOccurred(t: 'error' | 'success' | 'warning'): void
      selectionChanged(): void
    }
    BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void }
  }

  interface Window {
    Telegram?: { WebApp: TgWebApp }
  }

}
