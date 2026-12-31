import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, Outlet, redirect, useLocation, useNavigate } from '@tanstack/react-router'
import {
  Banknote,
  ChartColumn,
  CircleDollarSign,
  ClipboardList,
  GraduationCap,
  House,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  ShoppingBag,
  Store,
  TicketPercent,
  Trophy,
  ToggleRight,
  Truck,
  User,
  Wallet,
  Wrench,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { TutorialDialog } from '~/components/tutorial'
import { Avatar, Logo } from '~/components/ui'
import { setUnauthorizedHandler } from '~/lib/api'
import { canAccess, homeFor, type Role } from '~/lib/models'
import { FeatureUnavailable, featureOfPath, featuresQuery, isOn, type FeatureKey } from '~/lib/features'
import { keys, useUpdateProfile } from '~/lib/queries'
import { m } from '~/paraglide/messages'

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

const profileItem = { to: '/profile', get label() { return m.profile() }, icon: User } as const
const navByRole: Record<Role, ReadonlyArray<{ to: string; label: string; icon: typeof House; feature?: FeatureKey }>> = {
  customer: [
    { to: '/home', get label() { return m.home_2() }, icon: House },
    { to: '/orders', get label() { return m.orders() }, icon: ClipboardList },
    { to: '/store', get label() { return m.store() }, icon: ShoppingBag, feature: 'store' },
    profileItem,
  ],
  provider: [
    { to: '/washer', get label() { return m.services() }, icon: Wrench },
    { to: '/washer/wallet', get label() { return m.wallet() }, icon: Wallet },
    { to: '/washer/shop', get label() { return m.detail() }, icon: Sparkles, feature: 'detail' },
    { to: '/washer/tutorials', get label() { return m.tutorials() }, icon: GraduationCap },
    { to: '/store', get label() { return m.store() }, icon: ShoppingBag, feature: 'store' },
    profileItem,
  ],
  admin: [
    { to: '/admin', get label() { return m.dashboard() }, icon: ChartColumn },
    { to: '/admin/disputes', get label() { return m.reviews_2() }, icon: ShieldCheck },
    { to: '/admin/payouts', get label() { return m.payouts() }, icon: Banknote },
    { to: '/admin/detail-shops', get label() { return m.detail() }, icon: Sparkles, feature: 'detail' },
    { to: '/admin/store', get label() { return m.store() }, icon: Store },
    { to: '/admin/pricing', get label() { return m.prices() }, icon: CircleDollarSign },
    { to: '/admin/coupons', get label() { return m.coupons() }, icon: TicketPercent },
    { to: '/admin/goals', get label() { return m.goals() }, icon: Trophy },
    { to: '/admin/features', get label() { return m.features() }, icon: ToggleRight },
    profileItem,
  ],
  sponsor: [
    { to: '/sponsor', get label() { return m.dashboard() }, icon: ChartColumn },
    { to: '/sponsor/products', get label() { return m.products() }, icon: Package },
    { to: '/sponsor/orders', get label() { return m.orders() }, icon: Truck },
    profileItem,
  ],
}

/** Index pages are active only on themselves, not on their sub-pages. */
const exactNav = new Set(['/admin', '/sponsor', '/washer'])

function AppLayout() {
  const { user } = Route.useRouteContext()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const features = useQuery(featuresQuery).data
  const nav = navByRole[user.role].filter((item) => !item.feature || isOn(features, item.feature))
  const pageFeature = featureOfPath(useLocation({ select: (l) => l.pathname }))
  const pageOff = pageFeature !== undefined && !isOn(features, pageFeature)
  // Tips right after login, until closed once (saved on the account).
  const [tips, setTips] = useState(!user.tutorialDone && (user.role === 'customer' || user.role === 'provider'))
  const updateProfile = useUpdateProfile()
  const closeTips = () => (setTips(false), updateProfile.mutate({ tutorialDone: true }))

  // The BFF already tried to refresh; a 401 here means the session is gone.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      queryClient.setQueryData(keys.session, null)
      navigate({ to: '/login', search: { redirect: window.location.pathname } })
    })
  }, [queryClient, navigate])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col bg-ink p-5 text-white lg:flex dark:border-r dark:border-white/8">
        <Link to={homeFor(user.role)} className="mb-8 px-2 pt-1">
          <Logo onDark />
        </Link>
        {user.role === 'customer' && isOn(features, 'booking') && (
          <Link
            to="/booking"
            search={{}}
            className="mb-6 flex h-11 items-center justify-center gap-2 rounded-[var(--radius-control)] bg-signal font-semibold text-ink transition-colors hover:bg-signal-dark"
          >
            <Plus className="size-5" strokeWidth={2.5} /> {m.request_a_wash()}
          </Link>
        )}
        <nav className="flex flex-col gap-0.5">
          {nav.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="relative flex h-10 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm font-medium text-white/65 transition-colors hover:bg-white/5 hover:text-white"
              activeOptions={{ includeSearch: false, exact: exactNav.has(to) }}
              activeProps={{ className: '!bg-white/10 !text-white' }}
            >
              <Icon className="size-[18px]" />
              {label}
            </Link>
          ))}
        </nav>
        <Link
          to="/profile"
          className="mt-auto flex items-center gap-3 rounded-[var(--radius-control)] border border-white/10 p-2.5 transition-colors hover:bg-white/5"
        >
          <span className="[&>span]:bg-white/10 [&>span]:!text-white">
            <Avatar name={user.name} photoUrl={user.photoUrl} size={36} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-white/55">{user.email}</p>
          </div>
        </Link>
      </aside>

      <main className="mx-auto w-full max-w-5xl px-5 pt-6 pb-28 sm:px-8 lg:pt-10 lg:pb-12">
        {pageOff ? <FeatureUnavailable home={homeFor(user.role)} /> : <Outlet />}
        {tips && <TutorialDialog role={user.role} open onClose={closeTips} />}
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid auto-cols-[minmax(4.5rem,1fr)] grid-flow-col overflow-x-auto [scrollbar-width:none] border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {nav.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted"
            activeOptions={{ includeSearch: false, exact: exactNav.has(to) }}
            activeProps={{ className: '!text-primary dark:!text-primary-light font-semibold' }}
          >
            <Icon className="size-5" />
            {label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
