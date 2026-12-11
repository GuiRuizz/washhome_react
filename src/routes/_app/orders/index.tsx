import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Receipt } from 'lucide-react'
import { z } from 'zod'
import { OrderCard } from '~/components/domain'
import { Button, EmptyState, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { filterOrders, ordersQuery, type OrdersTab } from '~/lib/queries'

const tabs: Array<{ id: OrdersTab; label: string; empty: string }> = [
  { id: 'active', label: 'Ativos', empty: 'Você não tem pedidos em andamento.' },
  { id: 'completed', label: 'Concluídos', empty: 'Seus pedidos concluídos aparecem aqui.' },
  { id: 'cancelled', label: 'Cancelados', empty: 'Nenhum pedido cancelado.' },
]

export const Route = createFileRoute('/_app/orders/')({
  validateSearch: z.object({ tab: z.enum(['active', 'completed', 'cancelled']).catch('active') }),
  head: () => ({ meta: [{ title: 'Pedidos · Wash Home' }] }),
  component: OrdersPage,
})

function OrdersPage() {
  const { tab } = Route.useSearch()
  const orders = useQuery({ ...ordersQuery, refetchInterval: 15_000 })
  const current = tabs.find((t) => t.id === tab)!
  const list = orders.data ? filterOrders(orders.data, tab) : []

  return (
    <div>
      <PageHeader title="Pedidos" />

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
                'flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] text-sm font-medium transition',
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
          title="Nada por aqui"
          message={current.empty}
          action={
            tab === 'active' && (
              <Link to="/booking" search={{}}>
                <Button size="md">Solicitar lavagem</Button>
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
