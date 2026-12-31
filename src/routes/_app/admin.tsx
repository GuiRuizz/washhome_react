import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Star, Trophy } from 'lucide-react'
import { z } from 'zod'
import { BarChart } from '~/components/bar-chart'
import { Avatar, EmptyState, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt, isoDate } from '~/lib/format'
import type { StatsGroupBy, StatsPoint } from '~/lib/models'
import { adminStatsQuery } from '~/lib/queries'
import { dateFormat, numberFormat } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

const RANGES = {
  '7d': { get label() { return m.n_7_days() }, days: 7 },
  '30d': { get label() { return m.n_30_days() }, days: 30 },
  '90d': { get label() { return m.n_90_days() }, days: 90 },
  '12m': { get label() { return m.n_12_months() }, days: 365 },
} as const
type Range = keyof typeof RANGES

const GROUPS: Record<StatsGroupBy, string> = { get day() { return m.day_2() }, get week() { return m.week() }, get month() { return m.month() } }

export const Route = createFileRoute('/_app/admin')({
  validateSearch: z.object({
    range: z.enum(['7d', '30d', '90d', '12m']).catch('30d'),
    groupBy: z.enum(['day', 'week', 'month']).catch('day'),
    currency: z.string().regex(/^[A-Z]{3}$/).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: m.dashboard_wash_home() }] }),
  component: AdminPage,
})

const shortDate = dateFormat({ day: '2-digit', month: '2-digit' })
const monthYear = dateFormat({ month: 'short', year: '2-digit' })

function periodLabels(p: StatsPoint, groupBy: StatsGroupBy) {
  const date = new Date(`${p.period}T12:00:00`)
  if (groupBy === 'month') {
    const label = monthYear.format(date).replace('.', '').replace(' de ', '/')
    return { label, title: label }
  }
  if (groupBy === 'week') {
    return { label: shortDate.format(date), title: m.week_of({ date: fmt.date(date) }) }
  }
  return { label: shortDate.format(date), title: fmt.date(date) }
}


function AdminPage() {
  const { range, groupBy, currency = 'BRL' } = Route.useSearch()
  const to = new Date()
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - (RANGES[range].days - 1))
  const stats = useQuery({
    ...adminStatsQuery(isoDate(from), isoDate(to), groupBy, currency),
    placeholderData: keepPreviousData,
  })

  const bars = (stats.data?.series ?? []).map((p) => ({ point: p, ...periodLabels(p, groupBy) }))
  const t = stats.data?.totals
  // The amounts on the screen may still be the previous currency's while the next ones load.
  const money = (value: number) => fmt.currency(value, stats.data?.currency)
  const compactCurrency = numberFormat({ style: 'currency', currency: stats.data?.currency ?? 'BRL', notation: 'compact', maximumFractionDigits: 1 })
  const currencies = [...new Set(['BRL', currency, ...(stats.data?.currencies ?? [])])]

  return (
    <div className="space-y-6">
      <PageHeader title={m.dashboard()} subtitle={m.orders_revenue_and_washers()} />

      {/* Filters: one row above the charts */}
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label={m.period()}
          options={Object.entries(RANGES).map(([id, r]) => ({ id: id as Range, label: r.label }))}
          value={range}
          search={(id) => ({ range: id, currency, groupBy: id === '12m' && groupBy === 'day' ? 'month' : groupBy })}
        />
        <Segmented
          label={m.group_by()}
          options={Object.entries(GROUPS).map(([id, label]) => ({ id: id as StatsGroupBy, label }))}
          value={groupBy}
          search={(id) => ({ range, currency, groupBy: id })}
        />
        {/* Currencies are never added up: one at a time. */}
        {currencies.length > 1 && (
          <Segmented
            label={m.currency()}
            options={currencies.map((id) => ({ id, label: id }))}
            value={currency}
            search={(id) => ({ range, groupBy, currency: id })}
          />
        )}
        {stats.isFetching && <span className="text-xs text-muted">{m.updating()}</span>}
      </div>

      {stats.isPending ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : stats.isError ? (
        <ErrorState message={errorMessage(stats.error)} onRetry={() => stats.refetch()} />
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Tile label={m.orders()} value={String(t!.orders)} />
            <Tile
              label={m.completed_2()}
              value={String(t!.completed)}
              note={t!.orders ? m.of_orders({ orders: Math.round((t!.completed / t!.orders) * 100) }) : undefined}
            />
            <Tile
              label={m.cancelled()}
              value={String(t!.cancelled)}
              note={t!.orders ? m.of_orders({ orders: Math.round((t!.cancelled / t!.orders) * 100) }) : undefined}
            />
            <Tile label={m.revenue()} value={money(t!.revenue)} note={m.completed_orders()} />
            <Tile label={m.average_order()} value={money(t!.averageTicket)} />
            <Tile
              label={m.platform_revenue()}
              value={money(t!.platformFee)}
              note={m.fee({ platformFeePercent: t!.platformFeePercent })}
            />
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <BarChart
              title={m.orders()}
              format={(v) => String(Math.round(v))}
              bars={bars.map((b) => ({ key: b.point.period, label: b.label, title: b.title, value: b.point.orders }))}
            />
            <BarChart
              title={m.revenue()}
              format={(v) => compactCurrency.format(v)}
              bars={bars.map((b) => ({ key: b.point.period, label: b.label, title: b.title, value: b.point.revenue }))}
            />
          </div>

          <section className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <p className="mb-4 flex items-center gap-2 font-semibold">
              <Trophy className="size-5 text-primary" /> {m.washer_ranking()}
            </p>
            {stats.data.topWashers.length === 0 ? (
              <EmptyState title={m.no_service_completed_in_the_period()} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="w-10 py-2 font-medium">#</th>
                      <th className="py-2 font-medium">Washer</th>
                      <th className="py-2 text-right font-medium">{m.completed_2()}</th>
                      <th className="py-2 text-right font-medium">{m.revenue()}</th>
                      <th className="py-2 text-right font-medium">{m.rating()}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.data.topWashers.map((w, i) => (
                      <tr key={w.id} className="border-t border-border">
                        <td className="py-3 font-semibold text-muted">{i + 1}</td>
                        <td className="py-3">
                          <span className="flex items-center gap-3">
                            <Avatar name={w.name} photoUrl={w.photoUrl} size={32} />
                            <span className="font-medium">{w.name}</span>
                          </span>
                        </td>
                        <td className="py-3 text-right tabular-nums">{w.completedOrders}</td>
                        <td className="py-3 text-right tabular-nums">{money(w.revenue)}</td>
                        <td className="py-3 text-right whitespace-nowrap tabular-nums">
                          <Star className="mr-1 inline size-4 fill-warning text-warning" />
                          {w.rating.toFixed(1)} <span className="text-muted">({w.ratingCount})</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  )
}

function Segmented<T extends string>({
  label,
  options,
  value,
  search,
}: {
  label: string
  options: Array<{ id: T; label: string }>
  value: T
  search: (id: T) => { range: Range; groupBy: StatsGroupBy; currency: string }
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
      {options.map((o) => (
        <Link
          key={o.id}
          role="radio"
          aria-checked={o.id === value}
          to="/admin"
          search={search(o.id)}
          className={cx(
            'flex h-9 items-center rounded-[7px] px-3 text-sm font-medium transition',
            o.id === value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
          )}
        >
          {o.label}
        </Link>
      ))}
    </div>
  )
}
