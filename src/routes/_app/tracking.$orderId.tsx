import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { MessageCircle, Phone, Search, Star } from 'lucide-react'
import { useState } from 'react'
import { CompletionCodeCard, ServicePhotosCard } from '~/components/completion'
import { OrderStatusBadge, OrderStatusTimeline, ResponseDeadline } from '~/components/domain'
import { TrackingMap } from '~/components/map'
import { useToast } from '~/components/providers'
import { Avatar, Button, Card, ConfirmDialog, ErrorState, LoadingState, PageHeader, Progress } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { isActiveStatus, isClosedStatus, paymentStateLabel, progressionFor, statusProgressIndex, type Order } from '~/lib/models'
import { orderQuery, useCancelOrder } from '~/lib/queries'
import { useFeature } from '~/lib/features'

const POLL_MS = 5_000

export const Route = createFileRoute('/_app/tracking/$orderId')({
  head: () => ({ meta: [{ title: 'Acompanhar pedido · Wash Home' }] }),
  component: TrackingPage,
})

/** Live washer position: the order's provider coordinates, falling back to the profile's. */
function washerPosition(order: Order) {
  if (order.providerLat && order.providerLng) return { lat: order.providerLat, lng: order.providerLng }
  if (order.washer?.lat && order.washer.lng) return { lat: order.washer.lat, lng: order.washer.lng }
  return undefined
}

function TrackingPage() {
  const reviewsOn = useFeature('reviews')
  const { orderId } = Route.useParams()
  const toast = useToast()
  const cancel = useCancelOrder()
  const [confirmOpen, setConfirmOpen] = useState(false)
  // Polls while the order is active, like the Flutter tracking stream.
  const order = useQuery({
    ...orderQuery(orderId),
    refetchInterval: (query) => (query.state.data && !isActiveStatus(query.state.data.status) ? false : POLL_MS),
  })

  if (order.isPending) return <LoadingState />
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />

  const o = order.data
  const progress = isClosedStatus(o.status) ? 1 : (statusProgressIndex(o.status, o.kind) + 1) / progressionFor(o.kind).length
  // A detail order is cancelled (or taken back) from its card on the order page.
  const canCancel = o.kind !== 'detail' && (o.status === 'requested' || o.status === 'accepted')
  const washerPos = washerPosition(o)

  return (
    <div>
      <PageHeader title="Acompanhar pedido" back="/home" />

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">Pedido {fmt.shortId(o.id)}</p>
              <OrderStatusBadge status={o.status} />
            </div>
            <Progress className="mt-4 h-2" value={progress} />
            <p className="mt-3 text-sm text-muted">
              {o.kind === 'on_demand'
                ? 'Lavagem imediata'
                : o.kind === 'detail'
                  ? `Busca: ${fmt.dateTime(o.scheduledAt)}`
                  : `Chegada prevista: ${fmt.dateTime(o.scheduledAt)}`}
            </p>
          </Card>

          {o.address && (
            <TrackingMap address={{ lat: o.address.lat, lng: o.address.lng }} washer={washerPos} height={320} />
          )}

          <Card>
            {o.washer ? (
              <>
                <div className="flex items-center gap-3">
                  <Avatar name={o.washer.name} photoUrl={o.washer.photoUrl} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{o.washer.name}</p>
                    <p className="flex items-center gap-1 text-sm text-muted">
                      <Star className="size-4 fill-warning text-warning" />
                      {o.washer.rating.toFixed(1)} · {o.washer.tools || 'Equipamento próprio'}
                    </p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <a href={`tel:${o.washer.phone}`}>
                    <Button variant="secondary" size="md" block icon={<Phone className="size-4" />}>
                      Ligar
                    </Button>
                  </a>
                  <Button
                    variant="secondary"
                    size="md"
                    icon={<MessageCircle className="size-4" />}
                    onClick={() => toast('Chat disponível em breve')}
                  >
                    Chat
                  </Button>
                </div>
              </>
            ) : isClosedStatus(o.status) ? (
              <div className="space-y-1 text-sm">
                <p className="font-semibold">
                  Pedido {o.status === 'expired' ? 'expirado' : 'cancelado'}
                  {o.cancellationReason ? `: ${o.cancellationReason}` : '.'}
                </p>
                {(o.paymentStatus === 'refunded' || o.paymentStatus === 'cancelled') && (
                  <p className="text-muted">
                    Pagamento {paymentStateLabel[o.paymentStatus].toLowerCase()}
                    {o.paymentStatus === 'refunded' ? ': o valor volta integralmente pela mesma forma de pagamento.' : ': nada foi cobrado.'}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
                  <Search className="size-5 animate-pulse" />
                </span>
                <div>
                  <p className="font-semibold">Procurando um Washer</p>
                  <p className="text-sm text-muted">Você será avisado assim que alguém aceitar.</p>
                  <div className="mt-1">
                    <ResponseDeadline order={o} viewer="customer" />
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <CompletionCodeCard order={o} />
          <ServicePhotosCard order={o} viewer="customer" />
          <Card>
            <p className="mb-5 font-semibold">Linha do tempo</p>
            <OrderStatusTimeline status={o.status} kind={o.kind} />
          </Card>

          {o.status === 'completed' && (
            <Link to="/orders/$orderId" params={{ orderId: o.id }} className="block">
              <Button block icon={<Star className="size-5" />}>
                {o.review || !reviewsOn ? 'Ver recibo' : 'Avaliar atendimento'}
              </Button>
            </Link>
          )}
          {canCancel && (
            <Button block variant="destructive" onClick={() => setConfirmOpen(true)}>
              Cancelar pedido
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Cancelar pedido?"
        description="O Washer será avisado e o pedido será marcado como cancelado."
        cancelLabel="Manter pedido"
        confirmLabel="Cancelar pedido"
        destructive
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(
            { id: o.id },
            {
              onSuccess: () => {
                setConfirmOpen(false)
                toast('Pedido cancelado', 'success')
              },
              onError: (e) => toast(errorMessage(e, 'Não foi possível cancelar o pedido.'), 'error'),
            },
          )
        }
      />
    </div>
  )
}
