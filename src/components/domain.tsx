// Domain widgets: ports of order_card, order_status_timeline, service_card.
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import {
  Car,
  Check,
  ChevronRight,
  CircleCheck,
  Clock,
  Droplet,
  LoaderCircle,
  OctagonX,
  ShieldCheck,
  Sparkles,
  Wind,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { fmt } from '~/lib/format'
import {
  isClosedStatus,
  itemServiceLabel,
  orderTitle,
  progressionFor,
  orderVehicles,
  orderStatusLabel,
  statusProgressIndex,
  statusTone,
  vehicleDisplayName,
  vehicleTypeInfo,
  type Order,
  type OrderKind,
  type OrderStatus,
  type VehicleType,
  type WashService,
} from '~/lib/models'
import { ServiceCar } from './service-car'
import { paintFor } from './service-car/paint'
import { Badge, cx } from './ui'
import { savedText } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

const serviceIcons: Record<string, LucideIcon> = {
  sparkle: Sparkles,
  wrench: Wrench,
  wind: Wind,
  drop: Droplet,
  shieldCheck: ShieldCheck,
}

export const iconFor = (name: string) => serviceIcons[name] ?? Sparkles

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const icon =
    status === 'completed' ? <CircleCheck /> : isClosedStatus(status) ? <OctagonX /> : <LoaderCircle />
  return (
    <Badge tone={statusTone(status)} icon={icon}>
      {orderStatusLabel[status]}
    </Badge>
  )
}

export function OrderCard({ order }: { order: Order }) {
  return (
    <Link
      to="/orders/$orderId"
      params={{ orderId: order.id }}
      className="shadow-card block rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-colors hover:border-primary/50"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary dark:text-primary-light">
          <Car className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate font-semibold">{orderTitle(order)}</p>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="truncate text-sm text-muted">{orderVehicles(order)}</p>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 text-muted">
              <Clock className="size-4" />
              {fmt.dateTime(order.scheduledAt)}
            </span>
            <span className="flex items-center gap-1 font-semibold">
              {fmt.currency(order.total, order.currency)}
              <ChevronRight className="size-4 text-muted" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}

/** Every car of the order with its service; detail adds color and type. */
export function OrderItemsList({ order, detail, prices }: { order: Order; detail?: boolean; prices?: boolean }) {
  return (
    <ul className="space-y-2">
      {order.items.map((item) => (
        <li key={item.id} className="flex items-start gap-2">
          <Car className="mt-0.5 size-4 shrink-0 text-primary dark:text-primary-light" />
          <span className="min-w-0 flex-1">
            <span className="block font-medium">
              {item.vehicle
                ? [
                    vehicleDisplayName(item.vehicle),
                    detail && savedText(item.vehicle.color),
                    item.vehicle.plate,
                    detail && vehicleTypeInfo[item.vehicle.type].label,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : m.car()}
            </span>
            <span className="block text-muted">{itemServiceLabel(item)}</span>
          </span>
          {prices && <span className="font-medium">{fmt.currency(item.price, order.currency)}</span>}
        </li>
      ))}
    </ul>
  )
}

export function OrderStatusTimeline({ status, kind = 'scheduled' }: { status: OrderStatus; kind?: OrderKind }) {
  if (isClosedStatus(status)) {
    return (
      <div className="flex items-center gap-3 text-error">
        <span className="grid size-8 place-items-center rounded-full bg-error/12">
          <OctagonX className="size-4" />
        </span>
        <span className="font-semibold">{status === 'expired' ? m.order_expired() : m.order_cancelled()}</span>
      </div>
    )
  }

  const steps = progressionFor(kind)
  const current = statusProgressIndex(status, kind)
  return (
    <ol className="relative">
      {steps.map((step, i) => {
        const done = i < current || status === 'completed'
        const active = i === current && status !== 'completed'
        return (
          <li key={step} className="relative flex gap-4 pb-6 last:pb-0">
            {i < steps.length - 1 && (
              <span
                className={cx(
                  'absolute top-8 left-[15px] h-[calc(100%-2rem)] w-0.5',
                  i < current ? 'bg-primary' : 'bg-border',
                )}
              />
            )}
            <span
              className={cx(
                'relative z-10 grid size-8 shrink-0 place-items-center rounded-full border-2',
                done && 'border-primary bg-primary text-white',
                active && 'border-primary bg-surface text-primary',
                !done && !active && 'border-border bg-surface text-muted',
              )}
            >
              {done ? (
                <Check className="size-4" />
              ) : active ? (
                <span className="size-2.5 animate-pulse rounded-full bg-primary" />
              ) : null}
            </span>
            <div className="pt-1">
              <p className={cx('text-sm', done || active ? 'font-semibold' : 'text-muted')}>
                {orderStatusLabel[step]}
              </p>
              {active && <p className="text-xs font-medium text-primary">{m.current_status()}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

export function ServiceCard({
  service,
  price,
  currency,
  selected,
  onClick,
  compact,
  vehicleType = 'hatch',
  vehicleColor,
}: {
  service: WashService
  /** In the currency's minor unit. */
  price: number
  currency: string
  selected?: boolean
  onClick?: () => void
  compact?: boolean
  /** Car drawn on the card. */
  vehicleType?: VehicleType
  vehicleColor?: string
}) {
  const Icon = iconFor(service.icon)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        'shadow-card flex w-full cursor-pointer flex-col overflow-hidden rounded-[var(--radius-card)] border bg-surface p-4 text-left select-none transition-colors',
        selected ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:border-primary/50',
        compact && 'h-full',
      )}
    >
      {/* Sideways swipes turn the car, except on compact cards: there they scroll the carousel. */}
      <div
        className={cx(
          'relative -mx-4 -mt-4 w-[calc(100%+2rem)] bg-elevated',
          compact ? 'h-36' : 'h-44 touch-pan-y',
        )}
      >
        <ServiceCar
          serviceId={service.id}
          vehicleType={vehicleType}
          color={paintFor(vehicleColor)}
          selected={selected}
          fallback={
            <span className="grid size-full place-items-center text-primary dark:text-primary-light">
              <Icon className="size-8" />
            </span>
          }
        />
        {selected && (
          <span className="absolute top-3 right-3 grid size-6 place-items-center rounded-full bg-primary text-white">
            <Check className="size-4" />
          </span>
        )}
      </div>
      <p className="mt-4 font-bold">{service.name}</p>
      <p className={cx('mt-1 text-sm text-muted', compact && 'line-clamp-2')}>{service.description}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-4 text-sm">
        <span className="flex items-center gap-1.5 whitespace-nowrap text-muted">
          <Clock className="size-4" />
          {fmt.duration(service.durationMin)}
        </span>
        <span className="font-semibold whitespace-nowrap text-fg">
          <span className="font-normal text-muted">{compact ? m.from_text() : ''}</span>
          {fmt.minor(price, currency)}
        </span>
      </div>
    </button>
  )
}

/**
 * Reply deadline of an order still waiting for a Washer: a live countdown for
 * on-demand orders and detail quotes (minutes), the time for scheduled ones
 * (1h or 24h).
 */
export function ResponseDeadline({ order, viewer }: { order: Order; viewer: 'customer' | 'washer' }) {
  const [now, setNow] = useState(() => Date.now())
  const detail = order.kind === 'detail'
  const onDemand = order.kind === 'on_demand' || detail
  const waiting =
    (order.status === 'requested' || order.status === 'quoteRequested' || order.status === 'quoted') &&
    Boolean(order.respondBy)
  useEffect(() => {
    if (!waiting || !onDemand) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [waiting, onDemand])
  if (!waiting) return null

  const left = Math.max(0, new Date(order.respondBy!).getTime() - now)
  const clock = `${Math.floor(left / 60_000)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`
  const unpaid = onDemand && order.paymentStatus !== 'paid'
  const text = detail
    ? order.status === 'quoteRequested'
      ? viewer === 'washer'
        ? m.send_the_quote_in({ clock })
        : m.the_shop_has_to_send_the_quote({ clock })
      : viewer === 'washer'
        ? m.the_customer_has_to_approve({ clock })
        : m.quote_valid_for({ clock })
    : onDemand
    ? viewer === 'washer'
      ? m.immediate_wash_accept_in({ clock })
      : unpaid
        ? m.pay_within_so_we_can_call_a({ clock })
        : m.looking_for_a_washer({ clock })
    : viewer === 'washer'
      ? m.confirm_by({ respondBy: fmt.dateTime(order.respondBy!) })
      : m.the_washer_has_until_to_confirm({ respondBy: fmt.dateTime(order.respondBy!) })

  return (
    <p role="timer" aria-live="off" className="flex items-center gap-2 text-sm font-medium text-warning">
      <Clock className="size-4 shrink-0" /> {text}
    </p>
  )
}
