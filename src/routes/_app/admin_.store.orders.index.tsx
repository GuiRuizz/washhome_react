import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Pager, SearchInput, TableCard, Tabs, td, th } from '~/components/store/panel'
import { Badge, EmptyState, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { adminStoreOrdersQuery, money, orderStatusLabel, orderStatusTone, type StoreOrderStatus } from '~/lib/store'

export const Route = createFileRoute('/_app/admin_/store/orders/')({
  head: () => ({ meta: [{ title: 'Pedidos · Loja' }] }),
  component: AdminStoreOrders,
})

const TABS: Array<{ id: '' | StoreOrderStatus; label: string }> = [
  { id: '', label: 'Todos' },
  { id: 'paid', label: 'Pagos' },
  { id: 'pending_payment', label: 'Aguardando pagamento' },
  { id: 'completed', label: 'Entregues' },
  { id: 'cancelled', label: 'Cancelados' },
]

function AdminStoreOrders() {
  const [status, setStatus] = useState<'' | StoreOrderStatus>('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const list = useQuery(adminStoreOrdersQuery(status, q, page))
  useEffect(() => setPage(1), [status, q])

  return (
    <div className="space-y-4">
      <PageHeader title="Pedidos" subtitle="Compras de clientes e Washers na loja" />
      <Tabs label="Situação" options={TABS} value={status} onChange={setStatus} />
      <SearchInput value={q} onChange={setQ} placeholder="Buscar por número do pedido ou comprador" />
      {list.isPending ? (
        <Skeleton className="h-72" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : list.data.data.length === 0 ? (
        <EmptyState icon={<Receipt />} title="Nenhum pedido aqui" />
      ) : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-border">
                <th className={th}>Pedido</th>
                <th className={th}>Comprador</th>
                <th className={cx(th, 'text-right')}>Itens</th>
                <th className={cx(th, 'text-right')}>Total</th>
                <th className={th}>Situação</th>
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
