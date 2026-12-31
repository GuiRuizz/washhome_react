import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, Navigate } from '@tanstack/react-router'
import { Car, ChevronRight, Clock, MapPin, Star } from 'lucide-react'
import { OrderItemsList, OrderStatusBadge, ResponseDeadline } from '~/components/domain'
import { useToast } from '~/components/providers'
import { Button, EmptyState, ErrorState, PageHeader, SectionHeader, Skeleton, Switch } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { BASE_COUNTRY, isActiveStatus, orderTitle, vehicleDisplayName, type Order, type WalletSummary } from '~/lib/models'
import {
  availableJobsQuery,
  earningsQuery,
  useAcceptJob,
  useSetAvailability,
  providerGoalsQuery,
  walletQuery,
  washerJobsQuery,
  washerProfileQuery,
} from '~/lib/queries'
import { closestGoal, goalFraction } from '~/components/goals'
import { savedText } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/washer/')({
  head: () => ({ meta: [{ title: m.washer_area_wash_home() }] }),
  component: WasherHomePage,
})

/** One amount per currency; BRL shows when it is the only one or has a balance. */
const walletTotal = (w: WalletSummary) =>
  [
    ...(w.balanceCents || !w.otherBalances.length ? [fmt.minor(w.balanceCents)] : []),
    ...w.otherBalances.map((b) => fmt.minor(b.balanceCents, b.currency)),
  ].join(' · ')

function WasherHomePage() {
  const { user } = Route.useRouteContext()
  const toast = useToast()
  const profile = useQuery(washerProfileQuery)
  const jobs = useQuery({ ...washerJobsQuery, refetchInterval: 15_000 })
  // Without a Pix key the API refuses the list (and accepting): send them to add one.
  // Pix is only for who works in Brazil.
  const needsPixKey = profile.data?.country === BASE_COUNTRY && !profile.data.hasPixKey
  const canWork = Boolean(profile.data) && !needsPixKey
  const available = useQuery({ ...availableJobsQuery, refetchInterval: 10_000, enabled: canWork })
  const earnings = useQuery(earningsQuery)
  const goals = useQuery(providerGoalsQuery)
  const closest = goals.data && closestGoal(goals.data.goals)
  const wallet = useQuery({ ...walletQuery, enabled: canWork })
  const setAvailability = useSetAvailability()
  const accept = useAcceptJob()

  const active = jobs.data?.filter((o) => isActiveStatus(o.status)) ?? []
  const history = jobs.data?.filter((o) => !isActiveStatus(o.status)).slice(0, 5) ?? []
  const isAvailable = profile.data?.isAvailable ?? false

  if (needsPixKey) return <Navigate to="/washer/wallet" replace />

  return (
    <div className="space-y-8">
      <PageHeader
        title={m.hi_2({ value: user.name.split(' ')[0] })}
        subtitle={m.washer_area()}
        action={
          profile.data && (
            <label className="flex items-center gap-3 rounded-[var(--radius-control)] border border-border bg-surface px-3 py-2 text-sm font-medium">
              {isAvailable ? m.available() : m.unavailable()}
              <Switch
                checked={isAvailable}
                label={m.available_for_new_services()}
                onChange={(next) =>
                  setAvailability.mutate(next, { onError: (e) => toast(errorMessage(e), 'error') })
                }
              />
            </label>
          )
        }
      />

      {profile.data && (
        <p className="-mt-4 flex items-center gap-1.5 text-sm text-muted">
          <Star className="size-4 fill-warning text-warning" />
          {profile.data.rating.toFixed(1)} · {profile.data.ratingCount} {m.reviews()}
        </p>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {earnings.isPending ? (
          [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)
        ) : earnings.isError ? (
          <p className="col-span-full text-sm text-error">{errorMessage(earnings.error)}</p>
        ) : (
          <>
            {/* In BRL only: currencies are never added up. */}
            <Stat label={m.total_earned_brl()} value={fmt.currency(earnings.data.totalEarned)} />
            <Link to="/washer/wallet" className="block rounded-[var(--radius-card)] hover:opacity-90">
              <Stat
                label={m.in_the_wallet_view()}
                value={wallet.data ? walletTotal(wallet.data) : '—'}
              />
            </Link>
            <Stat label={m.completed_services()} value={String(earnings.data.completedOrders)} />
            <Link to="/washer/goals" className="block rounded-[var(--radius-card)] hover:opacity-90">
              <Stat
                label={closest ? m.view({ title: closest.goal.title }) : m.goals_view()}
                value={closest ? goalFraction(closest.goal.metric, closest.goal.progress, closest.next.target) : '—'}
              />
            </Link>
          </>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader title={m.in_progress()} />
        {jobs.isPending ? (
          <Skeleton className="h-28" />
        ) : jobs.isError ? (
          <ErrorState message={errorMessage(jobs.error)} onRetry={() => jobs.refetch()} />
        ) : active.length === 0 ? (
          <p className="rounded-[var(--radius-card)] border border-dashed border-border p-6 text-center text-sm text-muted">
            {m.no_service_in_progress_accept_an_available()}
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {active.map((order) => (
              <Link
                key={order.id}
                to="/washer/$orderId"
                params={{ orderId: order.id }}
                className="block rounded-[var(--radius-card)] border border-primary/40 bg-surface shadow-card p-4 transition hover:shadow-sm"
              >
                <JobSummary order={order} />
                <span className="mt-3 flex items-center gap-1 text-sm font-semibold text-primary dark:text-primary-light">
                  {m.open_service()} <ChevronRight className="size-4" />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader title={m.available_services()} />
        {!isAvailable && profile.data && (
          <p className="rounded-[var(--radius-control)] bg-warning/15 px-4 py-3 text-sm text-warning">
            {m.you_are_unavailable_turn_on_your_availability()}
          </p>
        )}
        {available.isPending ? (
          <Skeleton className="h-28" />
        ) : available.isError ? (
          <ErrorState message={errorMessage(available.error)} onRetry={() => available.refetch()} />
        ) : available.data.length === 0 ? (
          <EmptyState icon={<Clock />} title={m.no_services_available_now()} message={m.new_orders_appear_here_automatically()} />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {available.data.map((order) => (
              <div key={order.id} className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
                <JobSummary order={order} />
                <Button
                  block
                  size="md"
                  className="mt-4"
                  disabled={!isAvailable}
                  loading={accept.isPending && accept.variables === order.id}
                  onClick={() =>
                    accept.mutate(order.id, {
                      onSuccess: () => toast(m.service_accepted(), 'success'),
                      onError: (e) => toast(errorMessage(e), 'error'),
                    })
                  }
                >
                  {m.accept()} {fmt.currency(order.earnings ?? 0, order.currency)}
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="space-y-3">
          <SectionHeader title={m.latest_services()} />
          <ul className="divide-y divide-border overflow-hidden shadow-card rounded-[var(--radius-card)] border border-border bg-surface">
            {history.map((order) => (
              <li key={order.id}>
                <Link
                  to="/washer/$orderId"
                  params={{ orderId: order.id }}
                  className="flex items-center gap-3 p-4 text-sm hover:bg-border/40"
                >
                  <span className="flex-1">
                    <span className="block font-medium">{orderTitle(order)}</span>
                    <span className="text-muted">{fmt.dateTime(order.scheduledAt)}</span>
                  </span>
                  <OrderStatusBadge status={order.status} />
                  <span className="w-24 text-right font-semibold">{fmt.currency(order.earnings ?? 0, order.currency)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
      <p className="truncate text-sm text-muted">{label}</p>
      <p className="mt-2 truncate text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  )
}

function JobSummary({ order }: { order: Order }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold">{orderTitle(order)}</p>
        <OrderStatusBadge status={order.status} />
      </div>
      {order.items.length > 1 ? (
        <div className="mt-2 text-sm">
          <OrderItemsList order={order} />
        </div>
      ) : (
        order.addOns.length > 0 && <p className="text-sm text-muted">+ {order.addOns.map((a) => a.name).join(', ')}</p>
      )}
      <ul className="mt-3 space-y-1.5 text-sm text-muted">
        <li className="flex items-center gap-2">
          <Clock className="size-4 shrink-0" /> {order.kind === 'on_demand' ? m.now_2() : fmt.dateTime(order.scheduledAt)}
        </li>
        {order.items.length <= 1 && (
          <li className="flex items-center gap-2">
            <Car className="size-4 shrink-0" />
            {order.vehicle ? `${vehicleDisplayName(order.vehicle)} · ${savedText(order.vehicle.color)}` : '—'}
          </li>
        )}
        <li className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0" />
          {order.address ? [order.address.district, order.address.city].filter(Boolean).join(', ') : '—'}
        </li>
      </ul>
      <div className="mt-3">
        <ResponseDeadline order={order} viewer="washer" />
      </div>
    </div>
  )
}
