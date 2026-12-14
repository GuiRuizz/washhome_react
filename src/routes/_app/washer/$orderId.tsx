import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowRight, Droplet, LocateFixed, Navigation } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ServicePhotosCard, WasherCompletionCard } from '~/components/completion'
import { OrderStatusBadge, OrderStatusTimeline } from '~/components/domain'
import { TrackingMap, type LatLng } from '~/components/map'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  fullAddress,
  ORDER_PROGRESSION,
  orderStatusLabel,
  paymentMethodLabel,
  vehicleDisplayName,
  vehicleTypeInfo,
  type OrderStatus,
} from '~/lib/models'
import { orderQuery, sendWasherLocation, useAdvanceJob } from '~/lib/queries'

const LOCATION_EVERY_MS = 15_000

/** Label of the button that moves the order to its next status. */
const advanceLabel: Partial<Record<OrderStatus, string>> = {
  accepted: 'Estou a caminho',
  onTheWay: 'Cheguei',
  arrived: 'Iniciar lavagem',
  // washing → completed needs the customer's code (WasherCompletionCard)
}

export const Route = createFileRoute('/_app/washer/$orderId')({
  head: () => ({ meta: [{ title: 'Serviço · Wash Home' }] }),
  component: WasherJobPage,
})

function WasherJobPage() {
  const { orderId } = Route.useParams()
  const toast = useToast()
  const order = useQuery(orderQuery(orderId))
  const advance = useAdvanceJob()
  const status = order.data?.status
  const position = useSharedLocation(orderId, status === 'accepted' || status === 'onTheWay')

  if (order.isPending) return <LoadingState />
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />

  const o = order.data
  const next = ORDER_PROGRESSION[ORDER_PROGRESSION.indexOf(o.status as (typeof ORDER_PROGRESSION)[number]) + 1]
  const label = advanceLabel[o.status]

  return (
    <div>
      <PageHeader title={`Serviço ${fmt.shortId(o.id)}`} back="/washer" action={<OrderStatusBadge status={o.status} />} />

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
                      Água e energia no local
                    </Badge>
                  )}
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${o.address.lat},${o.address.lng}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="secondary" size="sm" icon={<Navigation className="size-4" />}>
                      Abrir rota
                    </Button>
                  </a>
                </div>
              </Card>
            </>
          )}

          <Card>
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[140px_1fr]">
              <dt className="text-muted">Serviço</dt>
              <dd className="font-medium">
                {o.service?.name}
                {o.addOns.length > 0 && ` + ${o.addOns.map((a) => a.name).join(', ')}`}
              </dd>
              <dt className="text-muted">Veículo</dt>
              <dd className="font-medium">
                {o.vehicle
                  ? `${vehicleDisplayName(o.vehicle)} · ${o.vehicle.color} · ${o.vehicle.plate} · ${vehicleTypeInfo[o.vehicle.type].label}`
                  : '—'}
              </dd>
              <dt className="text-muted">Agendado para</dt>
              <dd className="font-medium">{o.kind === 'on_demand' ? 'Agora (lavagem imediata)' : fmt.dateTime(o.scheduledAt)}</dd>
              <dt className="text-muted">Pagamento</dt>
              <dd className="font-medium">
                {paymentMethodLabel[o.paymentMethod]} · {fmt.currency(o.total)}
              </dd>
              {o.notes && (
                <>
                  <dt className="text-muted">Observações</dt>
                  <dd className="font-medium">{o.notes}</dd>
                </>
              )}
            </dl>
          </Card>
        </div>

        <div className="space-y-4">
          {o.status === 'washing' && <WasherCompletionCard order={o} />}
          <ServicePhotosCard order={o} viewer="washer" />
          {label && next && (
            <Card className="space-y-3">
              <Button
                block
                loading={advance.isPending}
                icon={<ArrowRight className="size-5" />}
                onClick={() =>
                  advance.mutate(o.id, {
                    onSuccess: (updated) => toast(`Status: ${orderStatusLabel[updated.status]}`, 'success'),
                    onError: (e) => toast(errorMessage(e), 'error'),
                  })
                }
              >
                {label}
              </Button>
              {position && (
                <p className="flex items-center gap-2 text-xs text-muted">
                  <LocateFixed className="size-4 text-success" /> Compartilhando sua localização com o cliente
                </p>
              )}
            </Card>
          )}
          <Card>
            <p className="mb-5 font-semibold">Linha do tempo</p>
            <OrderStatusTimeline status={o.status} />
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
