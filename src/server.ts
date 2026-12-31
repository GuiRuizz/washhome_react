import handler from '@tanstack/react-start/server-entry'
import { paraglideMiddleware } from './paraglide/server'

// Every request (pages, server functions and the /api proxy) runs in the
// language of its cookie, or of the browser on the first visit.
export default {
  fetch: (request: Request) => paraglideMiddleware(request, () => handler.fetch(request)),
}
