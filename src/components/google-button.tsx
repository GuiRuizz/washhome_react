// "Continuar com Google" via Google Identity Services. Customers only: the Go API
// rejects Washer/admin accounts, so the button never asks for another role.
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { errorMessage } from '~/lib/api'
import { safeRedirect } from '~/lib/format'
import { homeFor } from '~/lib/models'
import { useGoogleLogin } from '~/lib/queries'
import { Spinner } from './ui'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined
const SCRIPT_SRC = 'https://accounts.google.com/gsi/client'

export const googleSignInEnabled = Boolean(CLIENT_ID)

interface GoogleId {
  initialize(options: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: 'popup' }): void
  renderButton(
    el: HTMLElement,
    options: {
      type?: 'standard'
      theme?: 'outline' | 'filled_black'
      size?: 'large'
      text?: 'continue_with' | 'signup_with'
      shape?: 'rectangular'
      logo_alignment?: 'center'
      width?: number
      locale?: string
    },
  ): void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let scriptPromise: Promise<void> | undefined
function loadGoogleScript() {
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => {
      scriptPromise = undefined
      reject(new Error('google script'))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export function GoogleButton({ redirect, text = 'continue_with' }: { redirect?: string; text?: 'continue_with' | 'signup_with' }) {
  const navigate = useNavigate()
  const login = useGoogleLogin()
  const slot = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')

  // The GSI callback is registered once; keep the latest navigation inputs in a ref.
  const onCredential = useRef<(idToken: string) => void>(() => {})
  onCredential.current = (idToken) =>
    login.mutate(idToken, {
      onSuccess: ({ user }) => navigate({ to: safeRedirect(redirect, homeFor(user.role)) }),
    })

  useEffect(() => {
    if (!CLIENT_ID) return
    let cancelled = false
    loadGoogleScript()
      .then(() => {
        const el = slot.current
        const gsi = window.google?.accounts.id
        if (cancelled || !el || !gsi) return
        gsi.initialize({ client_id: CLIENT_ID, ux_mode: 'popup', callback: (r) => onCredential.current(r.credential) })
        gsi.renderButton(el, {
          type: 'standard',
          theme: document.documentElement.classList.contains('dark') ? 'filled_black' : 'outline',
          size: 'large',
          text,
          shape: 'rectangular',
          logo_alignment: 'center',
          width: Math.min(el.clientWidth || 400, 400),
          locale: 'pt-BR',
        })
        setState('ready')
      })
      .catch(() => !cancelled && setState('failed'))
    return () => {
      cancelled = true
    }
  }, [text])

  if (!CLIENT_ID) return null

  return (
    <div className="space-y-3">
      <div className="relative flex min-h-11 items-center justify-center">
        <div ref={slot} className="flex w-full justify-center" aria-busy={state === 'loading' || login.isPending} />
        {(state === 'loading' || login.isPending) && (
          <div className="absolute inset-0 grid place-items-center rounded-[var(--radius-control)] bg-bg/70">
            <Spinner className="size-5" />
          </div>
        )}
      </div>
      {state === 'failed' && (
        <p role="alert" className="text-center text-sm text-error">
          Não foi possível carregar o login com Google. Verifique sua conexão e recarregue a página.
        </p>
      )}
      {login.isError && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
          {errorMessage(login.error)}
        </p>
      )}
    </div>
  )
}

export function OrDivider({ label = 'ou' }: { label?: string }) {
  return (
    <div className="flex items-center gap-4 text-sm text-muted">
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}
