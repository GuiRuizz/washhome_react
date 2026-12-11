import { createServerFn } from '@tanstack/react-start'
import type { User } from '~/lib/models'
import { backendJson, hasSession } from './backend'

/** Current user from the session cookie, or null. Runs on the server (RPC from the client). */
export const fetchSessionUser = createServerFn({ method: 'GET' }).handler(async () => {
  if (!hasSession()) return null
  try {
    return await backendJson<User>('users/me')
  } catch {
    return null
  }
})
