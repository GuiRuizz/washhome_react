/// <reference types="vite/client" />
import type { QueryClient } from '@tanstack/react-query'
import {
  createRootRouteWithContext,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { themeBootScript, ToastProvider } from '~/components/providers'
import { Button, EmptyState } from '~/components/ui'
import { featuresQuery } from '~/lib/features'
import { sessionQuery } from '~/lib/queries'
import appCss from '~/styles.css?url'
import { getLocale } from '~/paraglide/runtime'
import { m } from '~/paraglide/messages'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      { title: m.wash_home_car_wash_wherever_you_are() },
      { name: 'description', content: m.request_a_wash_and_follow_the_washer() },
      { name: 'theme-color', content: '#0E1C2B' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.png', type: 'image/png' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap',
      },
    ],
  }),
  // Session is resolved once here; _app and _auth layouts redirect based on it.
  // Feature flags load with it (refreshed after a minute) so pages render
  // without the switched-off features from the start.
  beforeLoad: async ({ context }) => {
    const [user] = await Promise.all([
      context.queryClient.ensureQueryData(sessionQuery),
      context.queryClient.fetchQuery(featuresQuery),
    ])
    return { user }
  },
  shellComponent: RootDocument,
  component: () => (
    <ToastProvider>
      <Outlet />
    </ToastProvider>
  ),
  notFoundComponent: () => (
    <EmptyState
      title={m.page_not_found()}
      message={m.the_address_you_opened_does_not_exist()}
      action={
        <Link to="/">
          <Button size="md">{m.go_to_the_start()}</Button>
        </Link>
      }
    />
  ),
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang={getLocale()} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
