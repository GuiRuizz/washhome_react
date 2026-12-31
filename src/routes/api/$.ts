import { createFileRoute } from '@tanstack/react-router'
import { backendFetch, clearSession, currentRefreshToken, storeSession } from '~/server/backend'
import { m } from '~/paraglide/messages'

// BFF proxy: the browser calls /api/<path> and this handler forwards it to the
// Go API at API_URL/<path>, adding the Bearer token from the httpOnly cookie.
// Login/register swap the returned tokens for cookies and only send the user.

const SESSION_ROUTES = new Set(['auth/login', 'auth/register', 'auth/google'])
const BLOCKED_ROUTES = new Set(['auth/refresh'])

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function proxy(request: Request, splat: string) {
  const path = splat.replace(/^\/+/, '')
  const search = new URL(request.url).search
  const method = request.method.toUpperCase()
  const hasBody = method !== 'GET' && method !== 'HEAD'
  // Buffer the body so the request can be replayed after a token refresh.
  const body = hasBody ? await request.arrayBuffer() : null
  const contentType = request.headers.get('content-type')

  if (BLOCKED_ROUTES.has(path)) {
    return json({ error: { code: 'not_found', message: m.route_not_found() } }, 404)
  }

  if (path === 'auth/logout') {
    const refreshToken = currentRefreshToken()
    if (refreshToken) {
      await backendFetch('auth/logout', {
        method: 'POST',
        anonymous: true,
        contentType: 'application/json',
        body: JSON.stringify({ refreshToken }),
      }).catch(() => undefined)
    }
    clearSession()
    return json({ data: { ok: true } })
  }

  let upstream: Response
  try {
    upstream = await backendFetch(path + search, {
      method,
      body,
      contentType,
      anonymous: SESSION_ROUTES.has(path),
    })
  } catch {
    return json(
      { error: { code: 'bad_gateway', message: m.could_not_connect_to_the_server() } },
      502,
    )
  }

  if (SESSION_ROUTES.has(path) && upstream.ok) {
    const payload = (await upstream.json()) as {
      data: { user: unknown; accessToken: string; refreshToken: string; expiresIn: number }
    }
    storeSession(payload.data)
    return json({ data: { user: payload.data.user } }, upstream.status)
  }

  // Only headers that describe the body; photos need their caching rules.
  const headers = new Headers()
  for (const name of ['content-type', 'cache-control', 'x-content-type-options']) {
    const value = upstream.headers.get(name)
    if (value) headers.set(name, value)
  }
  return new Response(upstream.status === 204 ? null : await upstream.arrayBuffer(), {
    status: upstream.status,
    headers,
  })
}

export const Route = createFileRoute('/api/$')({
  server: {
    handlers: {
      ANY: ({ request, params }) => proxy(request, params._splat ?? ''),
    },
  },
})
