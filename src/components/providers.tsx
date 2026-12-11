import { CircleCheck, Info, OctagonX } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type { ThemePreference } from '~/lib/models'
import { cx } from './ui'

// ---------------------------------------------------------------- local preferences
// Same as the Flutter app: theme and notifications are stored on the device only.

const THEME_KEY = 'wh-theme'
const NOTIFICATIONS_KEY = 'wh-notifications'

/** Runs before paint (inlined in <head>) so the page never flashes the wrong theme. */
export const themeBootScript = `(function(){try{var p=localStorage.getItem('${THEME_KEY}')||'system';var d=p==='dark'||(p==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d)}catch(e){}})()`

const listeners = new Set<() => void>()
const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
const emit = () => listeners.forEach((cb) => cb())

function readPref(key: string, fallback: string) {
  if (typeof window === 'undefined') return fallback
  return localStorage.getItem(key) ?? fallback
}

function applyTheme(pref: ThemePreference) {
  const dark =
    pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function useThemePreference() {
  const pref = useSyncExternalStore(
    subscribe,
    () => readPref(THEME_KEY, 'system') as ThemePreference,
    () => 'system' as ThemePreference,
  )

  useEffect(() => {
    if (pref !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyTheme('system')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [pref])

  const setPref = useCallback((next: ThemePreference) => {
    localStorage.setItem(THEME_KEY, next)
    applyTheme(next)
    emit()
  }, [])

  return [pref, setPref] as const
}

export function useNotificationsPreference() {
  const enabled = useSyncExternalStore(
    subscribe,
    () => readPref(NOTIFICATIONS_KEY, 'true') === 'true',
    () => true,
  )
  const setEnabled = useCallback((next: boolean) => {
    localStorage.setItem(NOTIFICATIONS_KEY, String(next))
    emit()
  }, [])
  return [enabled, setEnabled] as const
}

// ---------------------------------------------------------------- toasts (SnackBar)

type ToastTone = 'info' | 'success' | 'error'
interface Toast {
  id: number
  message: string
  tone: ToastTone
}

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {})

export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random()
    setToasts((list) => [...list, { id, message, tone }])
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3500)
  }, [])

  const icons = { info: Info, success: CircleCheck, error: OctagonX }

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6"
      >
        {toasts.map((toast) => {
          const Icon = icons[toast.tone]
          return (
            <div
              key={toast.id}
              className="animate-rise pointer-events-auto flex max-w-md items-center gap-3 rounded-[var(--radius-control)] border border-border bg-elevated px-4 py-3 text-sm shadow-lg"
            >
              <Icon
                className={cx(
                  'size-5 shrink-0',
                  toast.tone === 'success' && 'text-success',
                  toast.tone === 'error' && 'text-error',
                  toast.tone === 'info' && 'text-primary',
                )}
              />
              {toast.message}
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
