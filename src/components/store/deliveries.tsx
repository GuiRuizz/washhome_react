// A seller's deliveries: its part of each paid store order.
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Truck, User } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  fulfillmentLabel,
  fulfillmentTone,
  money,
  panelDeliveriesQuery,
  panelDeliveryQuery,
  type FulfillmentStatus,
  type PanelBase,
} from '~/lib/store'
import { Badge, Card, EmptyState, ErrorState, LoadingState, PageHeader, Skeleton, cx } from '../ui'
import { FulfillmentSteps, ItemList, ShippingAddressCard } from './orders'
import { FulfillmentControl, Pager, TableCard, Tabs, td, th } from './panel'

const TABS: Array<{ id: '' | FulfillmentStatus; label: string }> = [
  { id: '', label: 'Todos' },
  { id: 'pending', label: 'A separar' },
  { id: 'processing', label: 'Em separação' },
  { id: 'shipped', label: 'Enviados' },
  { id: 'delivered', label: 'Entregues' },
  { id: 'cancelled', label: 'Cancelados' },
]

export function DeliveriesList({ base }: { base: PanelBase }) {
  const [status, setStatus] = useState<'' | FulfillmentStatus>('')
  const [page, setPage] = useState(1)
  const list = useQuery(panelDeliveriesQuery(base, status, page))
  useEffect(() => setPage(1), [status])

  return (
    <div className="space-y-4">
      <Tabs label="Situação" options={TABS} value={status} onChange={setStatus} />
      {list.isPending ? (
        <Skeleton className="h-72" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : list.data.data.length === 0 ? (
        <EmptyState icon={<Truck />} title="Nenhum pedido aqui" message="Pedidos aparecem depois que o comprador paga." />
      ) : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-border">
                <th className={th}>Pedido</th>
                <th className={th}>Comprador</th>
                <th className={cx(th, 'text-right')}>Itens</th>
                <th className={cx(th, 'text-right')}>Você recebe</th>
                <th className={th}>Situação</th>
              </tr>
            </thead>
            <tbody className={cx(list.isPlaceholderData && 'opacity-60')}>
              {list.data.data.map((so) => (
                <tr key={so.id} className="border-b border-border last:border-b-0 hover:bg-elevated/50">
                  <td className={td}>
                    <Link to="/sponsor/orders/$deliveryId" params={{ deliveryId: so.id }} className="font-semibold hover:underline">
                      {so.storeOrderId}
                    </Link>
                    <p className="text-xs text-muted">{fmt.dateTime(so.order?.paidAt ?? so.createdAt)}</p>
                  </td>
                  <td className={cx(td, 'text-muted')}>{so.order?.buyer?.name ?? '-'}</td>
                  <td className={cx(td, 'text-right tabular-nums')}>{so.items.reduce((n, i) => n + i.quantity, 0)}</td>
                  <td className={cx(td, 'text-right tabular-nums')}>{money(so.sellerAmountCents)}</td>
                  <td className={td}>
                    <Badge tone={fulfillmentTone[so.status]}>{fulfillmentLabel[so.status]}</Badge>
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

export function DeliveryDetail({ base, id }: { base: PanelBase; id: string }) {
  const q = useQuery(panelDeliveryQuery(base, id))
  const back = '/sponsor/orders'

  if (q.isPending) return <LoadingState />
  if (q.isError) {
    return (
      <div>
        <PageHeader title="Pedido" back={back} />
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      </div>
    )
  }
  const so = q.data
  const order = so.order

  return (
    <div className="space-y-6">
      <PageHeader title={`Pedido ${so.storeOrderId}`} subtitle={order?.paidAt ? `Pago em ${fmt.dateTime(order.paidAt)}` : undefined} back={back} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-bold">Entrega</h2>
              <Badge tone={fulfillmentTone[so.status]}>{fulfillmentLabel[so.status]}</Badge>
            </div>
            <FulfillmentSteps status={so.status} />
            {so.trackingCode && (
              <p className="text-sm">
                Rastreio: <span className="font-semibold select-all">{so.trackingCode}</span>
              </p>
            )}
            <FulfillmentControl base={base} sellerOrder={so} />
          </Card>
          <Card>
            <h2 className="mb-3 font-bold">Itens</h2>
            <ItemList items={so.items} />
          </Card>
        </div>
        <aside className="space-y-4">
          <Card>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Vendas</dt>
                <dd className="tabular-nums">{money(so.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Comissão Wash Home</dt>
                <dd className="tabular-nums">-{money(so.commissionCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
                <dt>Você recebe</dt>
                <dd className="tabular-nums">{money(so.sellerAmountCents)}</dd>
              </div>
            </dl>
          </Card>
          {order?.buyer && (
            <Card className="flex gap-3 text-sm">
              <User className="mt-0.5 size-4 shrink-0 text-muted" />
              <div>
                <p className="font-semibold">{order.buyer.name}</p>
                {order.buyer.phone && <p className="text-muted">{order.buyer.phone}</p>}
              </div>
            </Card>
          )}
          {order && <ShippingAddressCard address={order.shippingAddress} />}
        </aside>
      </div>
    </div>
  )
}
