import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Receipt } from 'lucide-react'
import { Badge, EmptyState, ErrorState, LinkCard, PageHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { money, orderStatusLabel, orderStatusTone, storeOrdersQuery } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/store/orders/')({
  head: () => ({ meta: [{ title: m.my_purchases_wash_home_store() }] }),
  component: StoreOrdersPage,
})

function StoreOrdersPage() {
  const orders = useQuery(storeOrdersQuery)

  return (
    <div>
      <PageHeader title={m.my_purchases()} back="/store" />
      {orders.isPending ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : orders.isError ? (
        <ErrorState message={errorMessage(orders.error)} onRetry={() => orders.refetch()} />
      ) : orders.data.data.length === 0 ? (
        <EmptyState
          icon={<Receipt />}
          title={m.you_have_not_bought_in_the_store()}
          message={m.your_orders_and_their_deliveries_appear_here()}
          action={
            <Link to="/store" className="inline-flex h-11 items-center rounded-[var(--radius-control)] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">
              {m.go_to_the_store()}
            </Link>
          }
        />
      ) : (
        <ul className="space-y-3">
          {orders.data.data.map((o) => (
            <li key={o.id}>
              <LinkCard to="/store/orders/$orderId" params={{ orderId: o.id }} className="flex items-center gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{o.id}</span>
                    <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {fmt.dateTime(o.createdAt)} · {o.itemCount} {o.itemCount === 1 ? m.item() : m.items()}
                  </p>
                </div>
                <p className="font-bold tabular-nums">{money(o.totalCents)}</p>
              </LinkCard>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
