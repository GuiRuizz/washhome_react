// Domain widgets: ports of order_card, order_status_timeline, service_card.
import { Link } from '@tanstack/react-router'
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
  ORDER_PROGRESSION,
  orderStatusLabel,
  statusProgressIndex,
  statusTone,
  vehicleDisplayName,
  type Order,
  type OrderStatus,
  type WashService,
} from '~/lib/models'
import { Badge, cx } from './ui'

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
    status === 'completed' ? <CircleCheck /> : status === 'cancelled' ? <OctagonX /> : <LoaderCircle />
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
            <p className="truncate font-semibold">{order.service?.name ?? 'Lavagem'}</p>
            <OrderStatusBadge status={order.status} />
          </div>
          <p className="truncate text-sm text-muted">
            {order.vehicle ? `${vehicleDisplayName(order.vehicle)} · ${order.vehicle.plate}` : '—'}
          </p>
          <div className="mt-3 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 text-muted">
              <Clock className="size-4" />
              {fmt.dateTime(order.scheduledAt)}
            </span>
            <span className="flex items-center gap-1 font-semibold">
              {fmt.currency(order.total)}
              <ChevronRight className="size-4 text-muted" />
            </span>
          </div>
        </div>
      </div>
    </Link>
  )
}

export function OrderStatusTimeline({ status }: { status: OrderStatus }) {
  if (status === 'cancelled') {
    return (
      <div className="flex items-center gap-3 text-error">
        <span className="grid size-8 place-items-center rounded-full bg-error/12">
          <OctagonX className="size-4" />
        </span>
        <span className="font-semibold">Pedido cancelado</span>
      </div>
    )
  }

  const current = statusProgressIndex(status)
  return (
    <ol className="relative">
      {ORDER_PROGRESSION.map((step, i) => {
        const done = i < current || status === 'completed'
        const active = i === current && status !== 'completed'
        return (
          <li key={step} className="relative flex gap-4 pb-6 last:pb-0">
            {i < ORDER_PROGRESSION.length - 1 && (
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
              {active && <p className="text-xs font-medium text-primary">Status atual</p>}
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
  selected,
  onClick,
  compact,
}: {
  service: WashService
  price: number
  selected?: boolean
  onClick?: () => void
  compact?: boolean
}) {
  const Icon = iconFor(service.icon)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cx(
        'shadow-card flex w-full cursor-pointer flex-col rounded-[var(--radius-card)] border bg-surface p-4 text-left transition-colors',
        selected ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:border-primary/50',
        compact && 'h-full',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="grid size-11 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary dark:text-primary-light">
          <Icon className="size-5" />
        </span>
        {selected && (
          <span className="grid size-6 place-items-center rounded-full bg-primary text-white">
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
          <span className="font-normal text-muted">{compact ? 'a partir de ' : ''}</span>
          {fmt.currency(price)}
        </span>
      </div>
    </button>
  )
}
