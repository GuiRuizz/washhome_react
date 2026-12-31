import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { User } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { FulfillmentSteps, ItemList, OrderTotals, ShippingAddressCard } from '~/components/store/orders'
import { FulfillmentControl } from '~/components/store/panel'
import { Badge, Button, Card, ConfirmDialog, ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { paymentMethodLabel } from '~/lib/models'
import {
  adminStoreOrderQuery,
  fulfillmentLabel,
  fulfillmentTone,
  money,
  orderStatusLabel,
  orderStatusTone,
  useAdminCancelStoreOrder,
  useUpdateDelivery,
  type SellerOrder,
} from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/orders/$orderId')({
  head: () => ({ meta: [{ title: m.order_store() }] }),
  component: AdminStoreOrder,
})

function AdminStoreOrder() {
  const { orderId } = Route.useParams()
  const q = useQuery(adminStoreOrderQuery(orderId))
  const cancelOrder = useAdminCancelStoreOrder()
  const cancelPart = useUpdateDelivery('admin/store')
  const toast = useToast()
  const [confirm, setConfirm] = useState<{ kind: 'order' } | { kind: 'part'; so: SellerOrder }>()

  if (q.isPending) return <LoadingState />
  if (q.isError) {
    return (
      <div>
        <PageHeader title={m.order()} back="/admin/store/orders" />
        <ErrorState message={errorMessage(q.error)} onRetry={() => q.refetch()} />
      </div>
    )
  }
  const o = q.data
  const parts = o.sellerOrders ?? []
  const nothingShipped = parts.every((so) => so.status === 'pending' || so.status === 'processing' || so.status === 'cancelled')
  const canCancel = o.status === 'pending_payment' || (o.status === 'paid' && nothingShipped)
  const paid = o.status !== 'pending_payment' && o.status !== 'cancelled'

  const done = (msg: string) => ({
    onSuccess: () => {
      setConfirm(undefined)
      toast(msg, 'success')
      q.refetch()
    },
    onError: (e: Error) => toast(errorMessage(e), 'error'),
  })

  return (
    <div className="space-y-6">
      <PageHeader title={m.order_2({ storeOrderId: o.id })} subtitle={m.placed_on({ createdAt: fmt.dateTime(o.createdAt) })} back="/admin/store/orders" />
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
        {o.paidAt && (
          <span className="text-sm text-muted">
            {m.paid_with_on({ value: paymentMethodLabel[o.paymentMethod], paidAt: fmt.dateTime(o.paidAt) })}
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-4">
          {parts.map((so) => (
            <Card key={so.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{so.seller?.name}</p>
                {paid && <Badge tone={fulfillmentTone[so.status]}>{fulfillmentLabel[so.status]}</Badge>}
              </div>
              {paid && <FulfillmentSteps status={so.status} />}
              {so.trackingCode && (
                <p className="text-sm">
                  {m.tracking()} <span className="font-semibold select-all">{so.trackingCode}</span>
                </p>
              )}
              <ItemList items={so.items} />
              <p className="text-sm text-muted">
                {m.commission_seller_payout({ commissionCents: money(so.commissionCents), sellerAmountCents: money(so.sellerAmountCents) })}
              </p>
              {paid && (
                <FulfillmentControl
                  base="admin/store"
                  sellerOrder={{ ...so, order: o }}
                  onCancel={parts.length > 1 ? () => setConfirm({ kind: 'part', so }) : undefined}
                />
              )}
            </Card>
          ))}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-6">
          <OrderTotals order={o} />
          {o.buyer && (
            <Card className="flex gap-3 text-sm">
              <User className="mt-0.5 size-4 shrink-0 text-muted" />
              <div>
                <p className="font-semibold">{o.buyer.name}</p>
                {o.buyer.phone && <p className="text-muted">{o.buyer.phone}</p>}
              </div>
            </Card>
          )}
          <ShippingAddressCard address={o.shippingAddress} />
          {canCancel && (
            <Button variant="destructive" block size="md" onClick={() => setConfirm({ kind: 'order' })}>
              {o.status === 'paid' ? m.cancel_and_refund() : m.cancel_order()}
            </Button>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirm?.kind === 'order'}
        onClose={() => setConfirm(undefined)}
        onConfirm={() => cancelOrder.mutate(o.id, done(m.order_cancelled()))}
        title={m.cancel_this_order()}
        description={
          o.status === 'paid'
            ? m.the_buyer_gets_back_and_the_products({ totalCents: money(o.totalCents) })
            : m.the_products_return_to_stock_nothing_was()
        }
        confirmLabel={m.cancel_order()}
        cancelLabel={m.back()}
        destructive
        loading={cancelOrder.isPending}
      />
      <ConfirmDialog
        open={confirm?.kind === 'part'}
        onClose={() => setConfirm(undefined)}
        onConfirm={() => confirm?.kind === 'part' && cancelPart.mutate({ id: confirm.so.id, status: 'cancelled' }, done(m.part_cancelled_and_refunded()))}
        title={m.cancel_the_part_from({ value: confirm?.kind === 'part' ? (confirm.so.seller?.name ?? '') : '' })}
        description={confirm?.kind === 'part' ? m.the_buyer_gets_back_and_these_products({ subtotalCents: money(confirm.so.subtotalCents) }) : ''}
        confirmLabel={m.cancel_and_refund()}
        destructive
        loading={cancelPart.isPending}
      />
    </div>
  )
}
