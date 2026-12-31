import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { CircleCheck } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useToast } from '~/components/providers'
import { FulfillmentCard, OrderTotals, ShippingAddressCard } from '~/components/store/orders'
import { StorePaymentPanel } from '~/components/store/payment'
import { Badge, Button, Card, ConfirmDialog, ErrorState, PageHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { paymentMethodLabel } from '~/lib/models'
import { orderStatusLabel, orderStatusTone, storeOrderQuery, useCancelStoreOrder } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/store/orders/$orderId')({
  head: () => ({ meta: [{ title: m.purchase_wash_home_store() }] }),
  component: StoreOrderPage,
})

function StoreOrderPage() {
  const { orderId } = Route.useParams()
  const [awaiting, setAwaiting] = useState(false)
  const order = useQuery({
    ...storeOrderQuery(orderId),
    // After the buyer confirms, poll until Stripe reports the payment.
    refetchInterval: (q) => (awaiting && q.state.data?.status === 'pending_payment' ? 3000 : false),
  })
  const cancel = useCancelStoreOrder(orderId)
  const toast = useToast()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const onAwaiting = useCallback((v: boolean) => setAwaiting(v), [])

  if (order.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-48" />
      </div>
    )
  }
  if (order.isError) {
    return (
      <div>
        <PageHeader title={m.purchase()} back="/store/orders" />
        <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />
      </div>
    )
  }

  const o = order.data
  const unpaid = o.status === 'pending_payment'

  return (
    <div className="space-y-6">
      <PageHeader title={m.purchase_2({ id: o.id })} subtitle={m.made_on({ createdAt: fmt.dateTime(o.createdAt) })} back="/store/orders" />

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
          {unpaid && <StorePaymentPanel order={o} onAwaiting={onAwaiting} />}
          {o.status === 'paid' && awaiting && (
            <Card className="flex items-center gap-3 border-success/30 bg-success/5">
              <CircleCheck className="size-6 shrink-0 text-success" />
              <p className="font-semibold">{m.payment_confirmed_the_sellers_have_been_notified()}</p>
            </Card>
          )}
          {(o.sellerOrders ?? []).map((so) => (
            <FulfillmentCard key={so.id} sellerOrder={so} orderStatus={o.status} />
          ))}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <OrderTotals order={o} />
          <ShippingAddressCard address={o.shippingAddress} />
          {unpaid && (
            <Button variant="destructive" block size="md" onClick={() => setConfirmCancel(true)}>
              {m.cancel_purchase()}
            </Button>
          )}
        </aside>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        onConfirm={() =>
          cancel.mutate(undefined, {
            onSuccess: () => {
              setConfirmCancel(false)
              toast(m.purchase_cancelled(), 'success')
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
        title={m.cancel_this_purchase()}
        description={m.the_products_return_to_stock_nothing_was_2()}
        confirmLabel={m.cancel_purchase()}
        destructive
        loading={cancel.isPending}
      />
    </div>
  )
}
