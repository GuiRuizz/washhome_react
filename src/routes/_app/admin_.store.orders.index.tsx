import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Pager, SearchInput, TableCard, Tabs, td, th } from '~/components/store/panel'
import { Badge, EmptyState, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { adminStoreOrdersQuery, money, orderStatusLabel, orderStatusTone, type StoreOrderStatus } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/orders/')({
  head: () => ({ meta: [{ title: m.orders_store() }] }),
  component: AdminStoreOrders,
})

const TABS: Array<{ id: '' | StoreOrderStatus; label: string }> = [
  { id: '', get label() { return m.all() } },
  { id: 'paid', get label() { return m.paid_2() } },
  { id: 'pending_payment', get label() { return m.waiting_for_payment() } },
  { id: 'completed', get label() { return m.delivered() } },
  { id: 'cancelled', get label() { return m.cancelled() } },
]

function AdminStoreOrders() {
  const [status, setStatus] = useState<'' | StoreOrderStatus>('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const list = useQuery(adminStoreOrdersQuery(status, q, page))
  useEffect(() => setPage(1), [status, q])

  return (
    <div className="space-y-4">
      <PageHeader title={m.orders()} subtitle={m.purchases_by_customers_and_washers_in_the()} />
      <Tabs label={m.status()} options={TABS} value={status} onChange={setStatus} />
      <SearchInput value={q} onChange={setQ} placeholder={m.search_by_order_number_or_buyer()} />
      {list.isPending ? (
        <Skeleton className="h-72" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : list.data.data.length === 0 ? (
        <EmptyState icon={<Receipt />} title={m.no_orders_here()} />
      ) : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-border">
                <th className={th}>{m.order()}</th>
                <th className={th}>{m.buyer()}</th>
                <th className={cx(th, 'text-right')}>{m.items_2()}</th>
                <th className={cx(th, 'text-right')}>{m.total()}</th>
                <th className={th}>{m.status()}</th>
              </tr>
            </thead>
            <tbody className={cx(list.isPlaceholderData && 'opacity-60')}>
              {list.data.data.map((o) => (
                <tr key={o.id} className="border-b border-border last:border-b-0 hover:bg-elevated/50">
                  <td className={td}>
                    <Link to="/admin/store/orders/$orderId" params={{ orderId: o.id }} className="font-semibold hover:underline">
                      {o.id}
                    </Link>
                    <p className="text-xs text-muted">{fmt.dateTime(o.createdAt)}</p>
                  </td>
                  <td className={cx(td, 'text-muted')}>{o.buyer?.name ?? '-'}</td>
                  <td className={cx(td, 'text-right tabular-nums')}>{o.itemCount}</td>
                  <td className={cx(td, 'text-right tabular-nums')}>{money(o.totalCents)}</td>
                  <td className={td}>
                    <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
          <Pager meta={list.data.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}
