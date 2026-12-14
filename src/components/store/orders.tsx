// Store order pieces shared by the buyer, sponsor and admin pages.
import { Check, MapPin, Package, Store } from 'lucide-react'
import { mediaUrl } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  FULFILLMENT_FLOW,
  fulfillmentLabel,
  fulfillmentTone,
  money,
  type FulfillmentStatus,
  type SellerOrder,
  type ShippingAddress,
  type StoreOrder,
  type StoreOrderItem,
  type StoreOrderStatus,
} from '~/lib/store'
import { Badge, Card, cx } from '../ui'

export function ItemList({ items }: { items: StoreOrderItem[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((it) => (
        <li key={it.id} className="flex items-center gap-3 py-3 text-sm first:pt-0 last:pb-0">
          <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-[7px] border border-border bg-elevated text-muted">
            {it.image ? <img src={mediaUrl(it.image)} alt="" className="size-full object-contain" /> : <Package className="size-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 font-medium">{it.productName}</span>
            <span className="text-xs text-muted">
              Cód. {it.sku} · {it.quantity} × {money(it.unitPriceCents)}
            </span>
          </span>
          <span className="font-semibold tabular-nums">{money(it.totalCents)}</span>
        </li>
      ))}
    </ul>
  )
}

/** Steps of one seller's delivery. */
export function FulfillmentSteps({ status }: { status: FulfillmentStatus }) {
  if (status === 'cancelled') return null
  const current = FULFILLMENT_FLOW.indexOf(status)
  return (
    <ol className="grid grid-cols-4 gap-1.5" aria-label="Andamento da entrega">
      {FULFILLMENT_FLOW.map((s, i) => (
        <li key={s} aria-current={i === current ? 'step' : undefined} className="space-y-1.5">
          <span className={cx('block h-1.5 rounded-full', i <= current ? 'bg-primary' : 'bg-border')} />
          <span className={cx('flex items-center gap-1 text-[11px] leading-tight sm:text-xs', i <= current ? 'font-semibold text-fg' : 'text-muted')}>
            {i < current && <Check className="size-3 shrink-0 text-primary" />}
            {fulfillmentLabel[s]}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** One seller's part of a buyer's order: items, delivery steps and tracking. */
export function FulfillmentCard({ sellerOrder: so, orderStatus }: { sellerOrder: SellerOrder; orderStatus: StoreOrderStatus }) {
  const showSteps = orderStatus !== 'pending_payment' && orderStatus !== 'cancelled'
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <Store className="size-4 text-muted" /> {so.seller?.name ?? 'Vendedor'}
        </p>
        {showSteps && <Badge tone={fulfillmentTone[so.status]}>{fulfillmentLabel[so.status]}</Badge>}
      </div>
      {showSteps && <FulfillmentSteps status={so.status} />}
      {so.trackingCode && (
        <p className="rounded-[var(--radius-control)] bg-elevated px-3 py-2 text-sm">
          Código de rastreio: <span className="font-semibold tracking-wide select-all">{so.trackingCode}</span>
          {so.shippedAt && <span className="text-muted"> · enviado em {fmt.date(so.shippedAt)}</span>}
        </p>
      )}
      <ItemList items={so.items} />
    </Card>
  )
}

export function OrderTotals({ order }: { order: StoreOrder }) {
  return (
    <Card>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Subtotal</dt>
          <dd className="tabular-nums">{money(order.subtotalCents)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Frete</dt>
          <dd className={order.shippingCents ? 'tabular-nums' : 'font-medium text-success'}>
            {order.shippingCents ? money(order.shippingCents) : 'Grátis'}
          </dd>
        </div>
        <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums">{money(order.totalCents)}</dd>
        </div>
      </dl>
    </Card>
  )
}

export function ShippingAddressCard({ address: a }: { address: ShippingAddress }) {
  return (
    <Card className="flex gap-3 text-sm">
      <MapPin className="mt-0.5 size-4 shrink-0 text-muted" />
      <div>
        <p className="font-semibold">Entrega em {a.label || 'endereço cadastrado'}</p>
        <p className="text-muted">
          {a.street}, {a.number}
          {a.complement ? `, ${a.complement}` : ''} - {a.district}
          <br />
          {a.city}/{a.state} · CEP {a.zip}
        </p>
      </div>
    </Card>
  )
}
