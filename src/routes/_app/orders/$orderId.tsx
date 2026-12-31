import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { MapPinned, Printer, RotateCcw, Star } from 'lucide-react'
import { useState } from 'react'
import { OrderItemsList, OrderStatusBadge, OrderStatusTimeline, ResponseDeadline } from '~/components/domain'
import { CompletionCodeCard, ServicePhotosCard } from '~/components/completion'
import { DetailCustomerCard } from '~/components/detail'
import { PaymentPanel } from '~/components/payment-panel'
import { useToast } from '~/components/providers'
import { Button, Card, Chip, Dialog, ErrorState, LoadingState, PageHeader, TextArea, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  fullAddress,
  isActiveStatus,
  paymentMethodLabel,
  paymentStateLabel,
  itemServiceLabel,
  vehicleDisplayName,
  type Order,
} from '~/lib/models'
import { orderQuery, useReviewOrder } from '~/lib/queries'
import { useFeature } from '~/lib/features'
import { savedText } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

const QUICK_TAGS = ['Pontual', 'Cuidadoso', 'Educado']

export const Route = createFileRoute('/_app/orders/$orderId')({
  head: () => ({ meta: [{ title: m.order_details_wash_home() }] }),
  component: OrderDetailPage,
})

function OrderDetailPage() {
  const { orderId } = Route.useParams()
  const order = useQuery(orderQuery(orderId))
  const [rating, setRating] = useState(false)
  const trackingOn = useFeature('tracking')
  const reviewsOn = useFeature('reviews')
  const bookingOn = useFeature('booking')

  if (order.isPending) return <LoadingState />
  if (order.isError) return <ErrorState message={errorMessage(order.error)} onRetry={() => order.refetch()} />

  const o = order.data
  return (
    <div>
      <PageHeader
        title={m.order_2({ storeOrderId: fmt.shortId(o.id) })}
        subtitle={m.created_on({ createdAt: fmt.dateTime(o.createdAt) })}
        back="/orders"
        action={<OrderStatusBadge status={o.status} />}
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <Card>
            <p className="mb-4 font-semibold">{m.receipt()}</p>
            <Receipt order={o} />
          </Card>

          {o.review ? (
            <Card>
              <p className="font-semibold">{m.your_review()}</p>
              <Stars value={o.review.rating} className="mt-2" />
              {o.review.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {o.review.tags.map((tag) => (
                    <span key={tag} className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                      {savedText(tag)}
                    </span>
                  ))}
                </div>
              )}
              {o.review.comment && <p className="mt-3 text-sm text-muted">“{o.review.comment}”</p>}
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <div className="space-y-4 print:hidden">
            {o.kind === 'detail' ? <DetailCustomerCard order={o} /> : <ResponseDeadline order={o} viewer="customer" />}
            <CompletionCodeCard order={o} />
            <PaymentPanel order={o} />
            <ServicePhotosCard order={o} viewer="customer" />
          </div>
          <Card>
            <p className="mb-5 font-semibold">{m.timeline()}</p>
            <OrderStatusTimeline status={o.status} kind={o.kind} />
          </Card>

          <div className="space-y-2 print:hidden">
            {isActiveStatus(o.status) && trackingOn && (
              <Link to="/tracking/$orderId" params={{ orderId: o.id }} className="block">
                <Button block icon={<MapPinned className="size-5" />}>
                  {m.track_order()}
                </Button>
              </Link>
            )}
            {o.status === 'completed' && !o.review && reviewsOn && (
              <Button block icon={<Star className="size-5" />} onClick={() => setRating(true)}>
                {m.review_the_service()}
              </Button>
            )}
            {!isActiveStatus(o.status) && bookingOn && o.kind !== 'detail' && (
              <Link to="/booking" search={{ repeat: o.id }} className="block">
                <Button block variant="secondary" icon={<RotateCcw className="size-5" />}>
                  {m.order_again()}
                </Button>
              </Link>
            )}
            <Button block variant="outline" icon={<Printer className="size-5" />} onClick={() => window.print()}>
              {m.print_receipt()}
            </Button>
          </div>
        </div>
      </div>

      <RatingDialog orderId={o.id} open={rating} onClose={() => setRating(false)} />
    </div>
  )
}

function Receipt({ order: o }: { order: Order }) {
  const detail = o.kind === 'detail'
  const rows: Array<[string, string]> = [
    [
      o.kind === 'on_demand' ? m.requested_for() : detail ? m.pickup_3() : m.booked_for(),
      o.kind === 'on_demand' ? m.now_immediate_wash() : fmt.dateTime(o.scheduledAt),
    ],
    [m.address(), o.address ? fullAddress(o.address) : '-'],
    detail ? [m.shop(), o.shop?.brandName ?? '-'] : ['Washer', o.washer?.name ?? m.waiting()],
    [m.payment(), `${paymentMethodLabel[o.paymentMethod]} · ${paymentStateLabel[o.paymentStatus] ?? o.paymentStatus}`],
  ]
  if (o.detailServices?.length) rows.push([m.services(), o.detailServices.join(', ')])
  if (o.notes) rows.push([m.notes(), o.notes])
  if (o.cancellationReason) rows.push([m.reason(), o.cancellationReason])

  return (
    <div>
      <div className="mb-5 text-sm">
        <OrderItemsList order={o} />
      </div>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[140px_1fr]">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      <dl className="mt-5 space-y-1.5 border-t border-border pt-4 text-sm">
        {o.items.map((item) => (
          <div key={item.id} className="flex justify-between gap-3">
            <dt className="text-muted">
              {item.vehicle ? `${vehicleDisplayName(item.vehicle)}: ` : ''}
              {itemServiceLabel(item)}
            </dt>
            <dd>{fmt.currency(item.price, o.currency)}</dd>
          </div>
        ))}
        {o.discount > 0 && (
          <div className="flex justify-between text-success">
            <dt>{m.discount()}{o.couponCode ? ` (${o.couponCode})` : ''}</dt>
            <dd>- {fmt.currency(o.discount, o.currency)}</dd>
          </div>
        )}
        <div className="flex justify-between pt-2 text-base font-semibold">
          <dt>{m.total()}</dt>
          <dd>{fmt.currency(o.total, o.currency)}</dd>
        </div>
      </dl>
    </div>
  )
}

function Stars({
  value,
  onChange,
  className,
  size = 'size-5',
}: {
  value: number
  onChange?: (v: number) => void
  className?: string
  size?: string
}) {
  return (
    <div className={cx('flex gap-1', className)} role={onChange ? 'radiogroup' : undefined} aria-label={m.rating_2()}>
      {[1, 2, 3, 4, 5].map((star) => {
        const icon = (
          <Star className={cx(size, star <= value ? 'fill-warning text-warning' : 'text-border')} />
        )
        return onChange ? (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={star === value}
            aria-label={`${star} ${star > 1 ? m.stars() : m.star()}`}
            onClick={() => onChange(star)}
            className="cursor-pointer p-1 transition hover:scale-110"
          >
            {icon}
          </button>
        ) : (
          <span key={star}>{icon}</span>
        )
      })}
    </div>
  )
}

function RatingDialog({ orderId, open, onClose }: { orderId: string; open: boolean; onClose: () => void }) {
  const review = useReviewOrder()
  const toast = useToast()
  const [rating, setRating] = useState(5)
  const [tags, setTags] = useState<string[]>([])
  const [comment, setComment] = useState('')

  const submit = () =>
    review.mutate(
      { orderId, rating, tags, comment: comment.trim() || undefined },
      {
        onSuccess: () => {
          toast(m.thanks_for_the_review(), 'success')
          onClose()
        },
      },
    )

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={m.review_the_service()}
      description={m.how_was_your_experience_with_the_washer()}
      footer={
        <Button size="md" loading={review.isPending} onClick={submit}>
          {m.send_review()}
        </Button>
      }
    >
      <Stars value={rating} onChange={setRating} size="size-9" className="justify-center" />
      <p className="mt-5 mb-2 text-sm font-semibold">{m.what_stood_out()}</p>
      <div className="flex flex-wrap gap-2">
        {QUICK_TAGS.map((tag) => (
          <Chip
            key={tag}
            selected={tags.includes(tag)}
            onClick={() => setTags((t) => (t.includes(tag) ? t.filter((x) => x !== tag) : [...t, tag]))}
          >
            {savedText(tag)}
          </Chip>
        ))}
      </div>
      <div className="mt-5">
        <TextArea
          label={m.comment_optional()}
          placeholder={m.tell_us_how_the_service_was()}
          value={comment}
          maxLength={500}
          onChange={(e) => setComment(e.target.value)}
        />
      </div>
      {review.isError && (
        <p className="mt-3 text-sm text-error">{errorMessage(review.error, m.the_review_could_not_be_saved())}</p>
      )}
    </Dialog>
  )
}
