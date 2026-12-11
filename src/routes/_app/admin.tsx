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

const RANGES = {
  '7d': { label: '7 dias', days: 7 },
  '30d': { label: '30 dias', days: 30 },
  '90d': { label: '90 dias', days: 90 },
  '12m': { label: '12 meses', days: 365 },
} as const
type Range = keyof typeof RANGES

const GROUPS: Record<StatsGroupBy, string> = { day: 'Dia', week: 'Semana', month: 'Mês' }

export const Route = createFileRoute('/_app/admin')({
  validateSearch: z.object({
    range: z.enum(['7d', '30d', '90d', '12m']).catch('30d'),
    groupBy: z.enum(['day', 'week', 'month']).catch('day'),
  }),
  head: () => ({ meta: [{ title: 'Painel · Wash Home' }] }),
  component: AdminPage,
})

const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' })
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit' })

function periodLabels(p: StatsPoint, groupBy: StatsGroupBy) {
  const date = new Date(`${p.period}T12:00:00`)
  if (groupBy === 'month') {
    const label = monthYear.format(date).replace('.', '').replace(' de ', '/')
    return { label, title: label }
  }
  if (groupBy === 'week') {
    return { label: shortDate.format(date), title: `Semana de ${fmt.date(date)}` }
  }
  return { label: shortDate.format(date), title: fmt.date(date) }
}

const compactCurrency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})

function AdminPage() {
  const { range, groupBy } = Route.useSearch()
  const to = new Date()
  const from = new Date(to.getFullYear(), to.getMonth(), to.getDate() - (RANGES[range].days - 1))
  const stats = useQuery({
    ...adminStatsQuery(isoDate(from), isoDate(to), groupBy),
    placeholderData: keepPreviousData,
  })

  const bars = (stats.data?.series ?? []).map((p) => ({ point: p, ...periodLabels(p, groupBy) }))
  const t = stats.data?.totals

  return (
    <div className="space-y-6">
      <PageHeader title="Painel" subtitle="Pedidos, faturamento e Washers" />

      {/* Filters: one row above the charts */}
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Período"
          options={Object.entries(RANGES).map(([id, r]) => ({ id: id as Range, label: r.label }))}
          value={range}
          search={(id) => ({ range: id, groupBy: id === '12m' && groupBy === 'day' ? 'month' : groupBy })}
        />
        <Segmented
          label="Agrupar por"
          options={Object.entries(GROUPS).map(([id, label]) => ({ id: id as StatsGroupBy, label }))}
          value={groupBy}
          search={(id) => ({ range, groupBy: id })}
        />
        {stats.isFetching && <span className="text-xs text-muted">Atualizando…</span>}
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
            <Tile label="Pedidos" value={String(t!.orders)} />
            <Tile
              label="Concluídos"
              value={String(t!.completed)}
              note={t!.orders ? `${Math.round((t!.completed / t!.orders) * 100)}% dos pedidos` : undefined}
            />
            <Tile
              label="Cancelados"
              value={String(t!.cancelled)}
              note={t!.orders ? `${Math.round((t!.cancelled / t!.orders) * 100)}% dos pedidos` : undefined}
            />
            <Tile label="Faturamento" value={fmt.currency(t!.revenue)} note="Pedidos concluídos" />
            <Tile label="Ticket médio" value={fmt.currency(t!.averageTicket)} />
            <Tile
              label="Receita da plataforma"
              value={fmt.currency(t!.platformFee)}
              note={`Taxa de ${t!.platformFeePercent}%`}
            />
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            <BarChart
              title="Pedidos"
              format={(v) => String(Math.round(v))}
              bars={bars.map((b) => ({ key: b.point.period, label: b.label, title: b.title, value: b.point.orders }))}
            />
            <BarChart
              title="Faturamento"
              format={(v) => compactCurrency.format(v)}
              bars={bars.map((b) => ({ key: b.point.period, label: b.label, title: b.title, value: b.point.revenue }))}
            />
          </div>

          <section className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <p className="mb-4 flex items-center gap-2 font-semibold">
              <Trophy className="size-5 text-primary" /> Ranking de Washers
            </p>
            {stats.data.topWashers.length === 0 ? (
              <EmptyState title="Nenhum serviço concluído no período" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="w-10 py-2 font-medium">#</th>
                      <th className="py-2 font-medium">Washer</th>
                      <th className="py-2 text-right font-medium">Concluídos</th>
                      <th className="py-2 text-right font-medium">Faturamento</th>
                      <th className="py-2 text-right font-medium">Avaliação</th>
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
                        <td className="py-3 text-right tabular-nums">{fmt.currency(w.revenue)}</td>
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
  search: (id: T) => { range: Range; groupBy: StatsGroupBy }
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
