// Server-only: talks to the Go API (washhome_go) on behalf of the browser.
// Tokens live in httpOnly cookies, so client JS never sees them. Only import
// this module from server route handlers and createServerFn handlers.
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { getLocale } from '~/paraglide/runtime'

const API_URL = (process.env.API_URL ?? 'http://localhost:8080/api/v1').replace(/\/+$/, '')

const ACCESS_COOKIE = 'wh_at'
const REFRESH_COOKIE = 'wh_rt'
const REFRESH_MAX_AGE = 60 * 60 * 24 * 30 // matches JWT_REFRESH_TTL (720h)

interface TokenPair {
  accessToken: string
  refreshToken: string
  expiresIn: number
}

const cookieBase = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export function storeSession(tokens: TokenPair) {
  setCookie(ACCESS_COOKIE, tokens.accessToken, { ...cookieBase, maxAge: tokens.expiresIn })
  setCookie(REFRESH_COOKIE, tokens.refreshToken, { ...cookieBase, maxAge: REFRESH_MAX_AGE })
}

export function clearSession() {
  deleteCookie(ACCESS_COOKIE, cookieBase)
  deleteCookie(REFRESH_COOKIE, cookieBase)
}

export function hasSession() {
  return Boolean(getCookie(ACCESS_COOKIE) || getCookie(REFRESH_COOKIE))
}

export function currentRefreshToken() {
  return getCookie(REFRESH_COOKIE)
}

// The Go API rotates refresh tokens: reusing one revokes it. Pages fire several
// requests at once, so concurrent refreshes for the same token share one call,
// and its result is reused briefly by requests that still carry the old cookie.
const refreshes = new Map<string, Promise<TokenPair | null>>()
const REUSE_WINDOW_MS = 30_000

function refreshOnce(refreshToken: string) {
  let pending = refreshes.get(refreshToken)
  if (!pending) {
    pending = (async () => {
      try {
        const res = await fetch(`${API_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refreshToken }),
        })
        if (!res.ok) return null
        const body = (await res.json()) as { data?: TokenPair }
        return body.data?.accessToken ? body.data : null
      } catch {
        return null
      }
    })()
    refreshes.set(refreshToken, pending)
    setTimeout(() => refreshes.delete(refreshToken), REUSE_WINDOW_MS)
  }
  return pending
}

export interface BackendInit {
  method?: string
  body?: BodyInit | null
  contentType?: string | null
  /** Skip the access token (public auth routes). */
  anonymous?: boolean
}

/** Calls the Go API, attaching the session and refreshing it once on 401. */
export async function backendFetch(path: string, init: BackendInit = {}): Promise<Response> {
  const url = `${API_URL}/${path.replace(/^\/+/, '')}`
  const send = (accessToken?: string) => {
    // The API answers in this language and applies the website's feature flags.
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'Accept-Language': getLocale(),
      'X-Client-Platform': 'web',
    }
    if (init.contentType) headers['Content-Type'] = init.contentType
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`
    return fetch(url, { method: init.method ?? 'GET', headers, body: init.body ?? undefined })
  }

  if (init.anonymous) return send()

  let response = await send(getCookie(ACCESS_COOKIE))
  if (response.status !== 401) return response

  const refreshToken = getCookie(REFRESH_COOKIE)
  if (!refreshToken) return response

  const tokens = await refreshOnce(refreshToken)
  if (!tokens) {
    clearSession()
    return response
  }
  storeSession(tokens)
  response = await send(tokens.accessToken)
  return response
}

export async function backendJson<T>(path: string, init: BackendInit = {}): Promise<T | null> {
  const res = await backendFetch(path, init)
  if (!res.ok) return null
  const body = (await res.json()) as { data?: T }
  return body.data ?? null
}
