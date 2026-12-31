import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Calendar, Car, Check, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import { ResponseDeadline } from '~/components/domain'
import { needsOnlinePayment, PaymentPanel } from '~/components/payment-panel'
import { Button, Card, ErrorState, LoadingState } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { itemServiceLabel, paymentMethodLabel, shortAddress, vehicleDisplayName } from '~/lib/models'
import { orderQuery } from '~/lib/queries'
import { useFeature } from '~/lib/features'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/booking/success/$orderId')({
  head: () => ({ meta: [{ title: m.order_confirmed_wash_home() }] }),
  component: BookingSuccessPage,
})

function BookingSuccessPage() {
  const trackingOn = useFeature('tracking')
  const { orderId } = Route.useParams()
  const order = useQuery(orderQuery(orderId))

  if (order.isPending) return <LoadingState />
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />

  const o = order.data
  return (
    <div className="mx-auto max-w-lg py-6 text-center">
      <div className="animate-pop mx-auto grid size-20 place-items-center rounded-full bg-success text-white ring-8 ring-success/15">
        <Check className="size-10" strokeWidth={3} />
      </div>
      <h1 className="font-display mt-8 text-3xl font-extrabold">{m.order_confirmed()}</h1>
      <p className="mt-2 text-muted">{m.we_are_looking_for_a_washer_near()}</p>
      <div className="mt-3 flex justify-center">
        <ResponseDeadline order={o} viewer="customer" />
      </div>

      <Card className="mt-8 space-y-3 text-left">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted">{m.order()}</span>
          <span className="font-semibold">{fmt.shortId(o.id)}</span>
        </div>
        {o.items.map((item) => (
          <Row
            key={item.id}
            icon={<Car />}
            text={`${item.vehicle ? `${vehicleDisplayName(item.vehicle)} · ` : ''}${itemServiceLabel(item)}`}
          />
        ))}
        <Row icon={<Calendar />} text={o.kind === 'on_demand' ? m.now_immediate_wash() : fmt.dateTime(o.scheduledAt)} />
        <Row icon={<MapPin />} text={o.address ? shortAddress(o.address) : '-'} />
        <div className="flex items-center justify-between border-t border-border pt-3">
          <span className="text-sm text-muted">{paymentMethodLabel[o.paymentMethod]}</span>
          <span className="text-lg font-semibold">{fmt.currency(o.total, o.currency)}</span>
        </div>
      </Card>

      {needsOnlinePayment(o) && (
        <div className="mt-4">
          <PaymentPanel order={o} autoStart />
        </div>
      )}

      <div className="mt-8 space-y-2">
        {trackingOn ? (
          <Link to="/tracking/$orderId" params={{ orderId: o.id }} className="block">
            <Button block>{m.track_order()}</Button>
          </Link>
        ) : (
          <Link to="/orders/$orderId" params={{ orderId: o.id }} className="block">
            <Button block>{m.view_order()}</Button>
          </Link>
        )}
        <Link to="/home" className="block">
          <Button block variant="outline">
            {m.back_to_start()}
          </Button>
        </Link>
      </div>
    </div>
  )
}

function Row({ icon, text }: { icon: ReactNode; text: string }) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-primary [&>svg]:size-5">{icon}</span>
      <span className="truncate">{text}</span>
    </div>
  )
}
