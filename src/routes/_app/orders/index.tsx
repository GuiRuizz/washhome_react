import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Receipt } from 'lucide-react'
import { z } from 'zod'
import { OrderCard } from '~/components/domain'
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { filterOrders, ordersQuery, type OrdersTab } from '~/lib/queries'
import { m } from '~/paraglide/messages'

const tabs: Array<{ id: OrdersTab; label: string; empty: string }> = [
  { id: 'active', get label() { return m.active_2() }, get empty() { return m.you_have_no_orders_in_progress() } },
  { id: 'completed', get label() { return m.completed_2() }, get empty() { return m.your_completed_orders_appear_here() } },
  { id: 'cancelled', get label() { return m.cancelled() }, get empty() { return m.no_cancelled_orders() } },
]

export const Route = createFileRoute('/_app/orders/')({
  validateSearch: z.object({ tab: z.enum(['active', 'completed', 'cancelled']).catch('active') }),
  head: () => ({ meta: [{ title: m.orders_wash_home() }] }),
  component: OrdersPage,
})

function OrdersPage() {
  const { tab } = Route.useSearch()
  const orders = useQuery({ ...ordersQuery, refetchInterval: 15_000 })
  const current = tabs.find((t) => t.id === tab)!
  const list = orders.data ? filterOrders(orders.data, tab) : []

  return (
    <div>
      <PageHeader title={m.orders()} />

      <div role="tablist" className="mb-6 flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {tabs.map((t) => {
          const count = orders.data ? filterOrders(orders.data, t.id).length : 0
          return (
            <Link
              key={t.id}
              role="tab"
              aria-selected={t.id === tab}
              to="/orders"
              search={{ tab: t.id }}
              className={cx(
                'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[7px] text-sm font-medium transition',
                t.id === tab ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
              )}
            >
              {t.label}
              {count > 0 && <span className="text-xs text-muted">({count})</span>}
            </Link>
          )
        })}
      </div>

      {orders.isPending ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : orders.isError ? (
        <ErrorState message={errorMessage(orders.error)} onRetry={() => orders.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Receipt />}
          title={m.nothing_here()}
          message={current.empty}
          action={
            tab === 'active' && (
              <Link to="/booking" search={{}}>
                <Button size="md">{m.request_a_wash()}</Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </div>
  )
}
