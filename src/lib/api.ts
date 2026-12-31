// Browser HTTP client. Calls the TanStack Start BFF at /api/*, which forwards
// to the Go API with the session cookie. Port of core/network/api_client.dart.

import { m } from '~/paraglide/messages'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

const statusMessages: Record<number, string> = {
  get 400() { return m.invalid_request() },
  get 401() { return m.your_session_expired_sign_in_again() },
  get 403() { return m.you_do_not_have_permission_for_this() },
  get 404() { return m.not_found() },
  get 409() { return m.this_record_already_exists() },
  get 422() { return m.invalid_data_check_the_fields() },
  get 429() { return m.too_many_attempts_wait_a_moment() },
}

/** Called when any request comes back 401 after the server-side refresh failed. */
let onUnauthorized: (() => void) | undefined
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

/** whole keeps the full envelope ({ data, meta }) instead of unwrapping data. */
async function request<T>(method: string, path: string, body?: unknown, whole = false, extraHeaders?: Record<string, string>): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/${path.replace(/^\/+/, '')}`, {
      method,
      // FormData sets its own multipart boundary header.
      headers: {
        Accept: 'application/json',
        ...(body === undefined || body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...extraHeaders,
      },
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      credentials: 'same-origin',
    })
  } catch {
    throw new ApiError(m.could_not_connect_to_the_server(), 0)
  }

  if (res.status === 204) return undefined as T

  const payload = (await res.json().catch(() => null)) as
    | { data?: T; error?: { code?: string; message?: string } }
    | null

  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('auth/')) onUnauthorized?.()
    const message =
      payload?.error?.message ||
      statusMessages[res.status] ||
      (res.status >= 500 ? m.server_unavailable_try_again() : m.network_error({ status: res.status }))
    throw new ApiError(capitalize(message), res.status, payload?.error?.code)
  }

  if (whole) return payload as T
  return (payload && 'data' in payload ? payload.data : payload) as T
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body: unknown = {}, headers?: Record<string, string>) => request<T>('POST', path, body, false, headers),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
  upload: <T>(path: string, form: FormData) => request<T>('POST', path, form),
  /** Paginated list: items plus page metadata. */
  page: <T>(path: string) => request<Page<T>>('GET', path, undefined, true),
}

export interface PageMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface Page<T> {
  data: T[]
  meta: PageMeta
}

/**
 * Photos uploaded to the API come as paths ("media/avatars/..."); load them
 * through the BFF. Absolute URLs (Google account picture) pass through.
 */
export const mediaUrl = (url?: string) =>
  !url ? undefined : /^(https?:|data:|blob:)/.test(url) ? url : `/api/${url.replace(/^\/+/, '')}`

export const errorMessage = (error: unknown, fallback = m.something_went_wrong_try_again()) =>
  error instanceof Error && error.message ? error.message : fallback
