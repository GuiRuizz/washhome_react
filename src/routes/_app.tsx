import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, Outlet, redirect, useNavigate } from '@tanstack/react-router'
import { ChartColumn, ClipboardList, House, Sparkles, User, Wrench } from 'lucide-react'
import { useEffect } from 'react'
import { Avatar, Logo } from '~/components/ui'
import { setUnauthorizedHandler } from '~/lib/api'
import { canAccess, homeFor, type Role } from '~/lib/models'
import { keys } from '~/lib/queries'

export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context, location }) => {
    if (!context.user) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    // Each role has its own area; anything else sends it back to its home.
    if (!canAccess(context.user.role, location.pathname)) {
      throw redirect({ to: homeFor(context.user.role) })
    }
    return { user: context.user }
  },
  component: AppLayout,
})

const profileItem = { to: '/profile', label: 'Perfil', icon: User } as const
const navByRole: Record<Role, ReadonlyArray<{ to: string; label: string; icon: typeof House }>> = {
  customer: [
    { to: '/home', label: 'Início', icon: House },
    { to: '/orders', label: 'Pedidos', icon: ClipboardList },
    profileItem,
  ],
  provider: [{ to: '/washer', label: 'Serviços', icon: Wrench }, profileItem],
  admin: [{ to: '/admin', label: 'Painel', icon: ChartColumn }, profileItem],
}

function AppLayout() {
  const { user } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const nav = navByRole[user.role]

  // The BFF already tried to refresh; a 401 here means the session is gone.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.setQueryData(keys.session, null)
      navigate({ to: '/login', search: { redirect: window.location.pathname } })
    })
  }, [queryClient, navigate])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-surface p-5 lg:flex">
        <Link to={homeFor(user.role)} className="mb-8 px-2">
          <Logo />
        </Link>
        {user.role === 'customer' && (
          <Link
            to="/booking"
            search={{}}
            className="bg-metal mb-6 flex h-12 items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold text-white shadow-sm hover:brightness-110"
          >
            <Sparkles className="size-5" /> Solicitar lavagem
          </Link>
        )}
        <nav className="flex flex-col gap-1">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-medium text-muted transition hover:bg-elevated hover:text-fg"
              activeOptions={{ includeSearch: false }}
              activeProps={{ className: '!bg-primary/10 !text-primary dark:!text-primary-light' }}
            >
              <Icon className="size-5" />
              {label}
            </Link>
          ))}
        </nav>
        <Link
          to="/profile"
          className="mt-auto flex items-center gap-3 rounded-[var(--radius-control)] p-2 hover:bg-elevated"
        >
          <Avatar name={user.name} photoUrl={user.photoUrl} size={40} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </Link>
      </aside>

      <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-28 sm:px-8 lg:pt-10 lg:pb-12">
        <Outlet />
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid auto-cols-fr grid-flow-col border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {nav.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted"
            activeProps={{ className: '!text-primary font-semibold' }}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
