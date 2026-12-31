import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight, Droplet, LocateFixed, Navigation } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ServicePhotosCard, WasherCompletionCard } from '~/components/completion'
import { QuoteForm } from '~/components/detail'
import { OrderItemsList, OrderStatusBadge, OrderStatusTimeline, ResponseDeadline } from '~/components/domain'
import { TrackingMap, type LatLng } from '~/components/map'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  finalStage,
  fullAddress,
  orderStatusLabel,
  progressionFor,
  type OrderStatus,
} from '~/lib/models'
import { orderQuery, sendWasherLocation, useAdvanceJob } from '~/lib/queries'
import { m } from '~/paraglide/messages'

const LOCATION_EVERY_MS = 15_000

/** Label of the button that moves the order to its next status. */
const advanceLabel: Partial<Record<OrderStatus, string>> = {
  get accepted() { return m.im_on_my_way() },
  get onTheWay() { return m.ive_arrived() },
  get arrived() { return m.start_the_wash() },
  // washing → completed needs the customer's code (WasherCompletionCard)
}

/** Detail orders: pick the car up, work on it at the shop, bring it back. */
const detailAdvanceLabel: Partial<Record<OrderStatus, string>> = {
  get accepted() { return m.im_going_to_pick_up_the_car() },
  get pickingUp() { return m.the_car_is_at_the_shop() },
  get atShop() { return m.i_left_to_return_the_car() },
  // delivering → completed needs the customer's code
}

/** The Washer shares their position while on the road. */
const ON_THE_ROAD: OrderStatus[] = ['accepted', 'onTheWay', 'pickingUp', 'delivering']

export const Route = createFileRoute('/_app/washer/$orderId')({
  head: () => ({ meta: [{ title: m.service_wash_home() }] }),
  component: WasherJobPage,
})

function WasherJobPage() {
  const { orderId } = Route.useParams()
  const toast = useToast()
  const order = useQuery(orderQuery(orderId))
  const advance = useAdvanceJob()
  const status = order.data?.status
  const position = useSharedLocation(orderId, status !== undefined && ON_THE_ROAD.includes(status))

  if (order.isPending) return <LoadingState />
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />

  const o = order.data
  const detail = o.kind === 'detail'
  const steps = progressionFor(o.kind)
  const next = steps[steps.indexOf(o.status) + 1]
  const label = (detail ? detailAdvanceLabel : advanceLabel)[o.status]

  return (
    <div>
      <PageHeader title={m.service_2({ id: fmt.shortId(o.id) })} back="/washer" action={<OrderStatusBadge status={o.status} />} />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {o.address && (
            <>
              <TrackingMap address={{ lat: o.address.lat, lng: o.address.lng }} washer={position} height={300} />
              <Card>
                <p className="font-semibold">{o.address.label}</p>
                <p className="mt-1 text-sm text-muted">{fullAddress(o.address)}</p>
                {o.address.notes && <p className="mt-2 text-sm italic">“{o.address.notes}”</p>}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {o.address.hasWaterAndPower && (
                    <Badge tone="success" icon={<Droplet />}>
                      {m.water_and_power_on_site()}
                    </Badge>
                  )}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${o.address.lat},${o.address.lng}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="secondary" size="sm" icon={<Navigation className="size-4" />}>
                      {m.open_route()}
                    </Button>
                  </a>
                </div>
              </Card>
            </>
          )}

          <Card>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[140px_1fr]">
              <dt className="text-muted">{o.items.length > 1 ? m.cars_2({ count: o.items.length }) : m.car()}</dt>
              <dd>
                <OrderItemsList order={o} detail />
              </dd>
              <dt className="text-muted">{detail ? m.pick_up_at() : m.booked_for()}</dt>
              <dd className="font-medium">{o.kind === 'on_demand' ? m.now_immediate_wash() : fmt.dateTime(o.scheduledAt)}</dd>
              <dt className="text-muted">{m.payment()}</dt>
              <dd className="font-medium">
                {o.status === 'quoteRequested' ? m.set_it_in_the_quote() : m.you_receive_2({ earnings: fmt.currency(o.earnings ?? 0, o.currency) })}
              </dd>
              {o.quoteNotes && (
                <>
                  <dt className="text-muted">{m.quote()}</dt>
                  <dd className="font-medium">
                    {o.quoteNotes}
                    {o.quoteDays ? m.return_within({ quoteDays: o.quoteDays, value: o.quoteDays > 1 ? m.days() : m.day() }) : ''}
                  </dd>
                </>
              )}
              {o.detailServices?.length ? (
                <>
                  <dt className="text-muted">{m.services()}</dt>
                  <dd className="font-medium">{o.detailServices.join(', ')}</dd>
                </>
              ) : null}
              {o.notes && (
                <>
                  <dt className="text-muted">{m.notes()}</dt>
                  <dd className="font-medium">{o.notes}</dd>
                </>
              )}
            </dl>
          </Card>
        </div>

        <div className="space-y-4">
          {o.returnRequestedAt && o.status === 'delivering' && (
            <p className="rounded-[var(--radius-control)] bg-warning/15 px-4 py-3 text-sm text-warning">
              {m.the_customer_asked_for_the_car_back()}
            </p>
          )}
          {o.status === 'quoteRequested' && <QuoteForm order={o} />}
          {o.status === 'quoted' && (
            <Card className="space-y-2">
              <p className="font-semibold">{m.quote_sent()}</p>
              <p className="text-sm text-muted">
                {m.if_the_customer_approves_and_pays_you()} {fmt.currency(o.earnings ?? 0, o.currency)}.
              </p>
              <ResponseDeadline order={o} viewer="washer" />
            </Card>
          )}
          {o.status === finalStage(o.kind) && <WasherCompletionCard order={o} />}
          <ServicePhotosCard order={o} viewer="washer" />
          {label && next && (
            <Card className="space-y-3">
              <Button
                block
                loading={advance.isPending}
                icon={<ArrowRight className="size-5" />}
                onClick={() =>
                  advance.mutate(o.id, {
                    onSuccess: (updated) => toast(m.status_2({ value: orderStatusLabel[updated.status] }), 'success'),
                    onError: (e) => toast(errorMessage(e), 'error'),
                  })
                }
              >
                {label}
              </Button>
              {position && (
                <p className="flex items-center gap-2 text-xs text-muted">
                  <LocateFixed className="size-4 text-success" /> {m.sharing_your_location_with_the_customer()}
                </p>
              )}
            </Card>
          )}
          <Card>
            <p className="mb-5 font-semibold">{m.timeline()}</p>
            <OrderStatusTimeline status={o.status} kind={o.kind} />
          </Card>
        </div>
      </div>
    </div>
  )
}

/**
 * While `enabled`, watches the browser position and sends it to the API at most
 * every LOCATION_EVERY_MS, so the customer sees the Washer approaching.
 */
function useSharedLocation(orderId: string, enabled: boolean) {
  const [position, setPosition] = useState<LatLng>()
  const lastSent = useRef(0)

  useEffect(() => {
    if (!enabled || !navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const pos = { lat: coords.latitude, lng: coords.longitude }
        setPosition(pos)
        if (Date.now() - lastSent.current < LOCATION_EVERY_MS) return
        lastSent.current = Date.now()
        sendWasherLocation(orderId, pos.lat, pos.lng).catch(() => {
          // Transient failures are fine: the next position update retries.
        })
      },
      () => setPosition(undefined),
      { enableHighAccuracy: true, maximumAge: 10_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [orderId, enabled])

  return enabled ? position : undefined
}
