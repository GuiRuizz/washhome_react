// Detail orders: the shop quotes each car, the customer approves by paying,
// then the shop picks the car up, works on it at the shop and brings it back.
import { useState } from 'react'
import { Ban, Car, CircleAlert, FileText, Send, Store, Undo2 } from 'lucide-react'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { vehicleDisplayName, type DetailShopCard, type Order } from '~/lib/models'
import { useCancelOrder, useDeclineJob, useQuoteJob, useRequestReturn } from '~/lib/queries'
import { ResponseDeadline } from './domain'
import { useToast } from './providers'
import { Button, Card, ConfirmDialog, Dialog, TextArea, TextField } from './ui'
import { decimal } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

export function ShopLine({ shop }: { shop: DetailShopCard }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary dark:text-primary-light">
        <Store className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold">{shop.brandName}</p>
        <p className="truncate text-sm text-muted">
          {shop.district}, {shop.city} - {shop.state}
          {shop.distanceKm != null && m.km({ distanceKm: decimal.format(shop.distanceKm) })}
        </p>
      </div>
    </div>
  )
}

/** The quote as the customer sees it: each car, discount and total. */
function QuoteSummary({ order: o }: { order: Order }) {
  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-1.5">
        {o.items.map((item) => (
          <div key={item.id} className="flex justify-between gap-3">
            <dt className="text-muted">
              {item.vehicle ? vehicleDisplayName(item.vehicle) : m.car()}
              {item.addOns.map((x) => ` + ${x.name}`).join('')}
            </dt>
            <dd>{fmt.currency(item.price)}</dd>
          </div>
        ))}
        {o.discount > 0 && (
          <div className="flex justify-between text-success">
            <dt>{m.discount()}{o.couponCode ? ` (${o.couponCode})` : ''}</dt>
            <dd>- {fmt.currency(o.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
          <dt>{m.total()}</dt>
          <dd>{fmt.currency(o.total)}</dd>
        </div>
      </dl>
      {o.quoteNotes && (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-elevated px-3 py-2.5">
          <FileText className="mt-0.5 size-4 shrink-0 text-muted" />
          <span>{o.quoteNotes}</span>
        </p>
      )}
      {o.quoteDays ? (
        <p className="text-muted">
          {m.return_within_after_pickup({ quoteDays: o.quoteDays, value: o.quoteDays > 1 ? m.days() : m.day() })}
        </p>
      ) : null}
    </div>
  )
}

const customerMessage: Partial<Record<Order['status'], string>> = {
  get quoteRequested() { return m.the_shop_is_reviewing_your_order_to() },
  get quoted() { return m.check_the_quote_to_approve_it_pay() },
  get accepted() { return m.quote_approved_the_shop_will_pick_up() },
  get pickingUp() { return m.the_shop_is_on_its_way_to() },
  get atShop() { return m.the_car_is_at_the_shop_being() },
  get delivering() { return m.the_car_is_on_its_way_back() },
}

/** Shop, quote and the customer's actions on a detail order. */
export function DetailCustomerCard({ order: o }: { order: Order }) {
  const toast = useToast()
  const cancel = useCancelOrder()
  const takeBack = useRequestReturn()
  const [confirm, setConfirm] = useState<'cancel' | 'return'>()
  if (o.kind !== 'detail') return null

  const canCancel = o.status === 'quoteRequested' || o.status === 'quoted' || o.status === 'accepted'
  const canTakeBack = o.status === 'pickingUp' || o.status === 'atShop'
  const message = o.returnRequestedAt && o.status === 'delivering'
    ? m.you_asked_for_the_car_back_the()
    : customerMessage[o.status]

  return (
    <Card className="space-y-4">
      {o.shop && <ShopLine shop={o.shop} />}
      {message && <p className="text-sm">{message}</p>}
      <ResponseDeadline order={o} viewer="customer" />
      {o.status !== 'quoteRequested' && o.priceCents > 0 && <QuoteSummary order={o} />}
      <p className="text-sm text-muted">{m.pickup()} {fmt.dateTime(o.scheduledAt)}</p>

      {canCancel && (
        <Button block variant="destructive" size="md" icon={<Ban className="size-4" />} onClick={() => setConfirm('cancel')}>
          {o.status === 'quoted' ? m.decline_quote() : m.cancel_order()}
        </Button>
      )}
      {canTakeBack && (
        <Button block variant="outline" size="md" icon={<Undo2 className="size-4" />} onClick={() => setConfirm('return')}>
          {m.ask_for_the_car_back()}
        </Button>
      )}

      <ConfirmDialog
        open={confirm === 'cancel'}
        onClose={() => setConfirm(undefined)}
        title={o.status === 'quoted' ? m.decline_the_quote() : m.cancel_the_order()}
        description={
          o.paymentStatus === 'paid'
            ? m.the_order_will_be_cancelled_and_the()
            : m.the_order_will_be_cancelled_nothing_was()
        }
        cancelLabel={m.back()}
        confirmLabel={o.status === 'quoted' ? m.decline() : m.cancel_order()}
        destructive
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(
            { id: o.id },
            {
              onSuccess: () => {
                setConfirm(undefined)
                toast(m.order_cancelled(), 'success')
              },
              onError: (e) => toast(errorMessage(e), 'error'),
            },
          )
        }
      />
      <ConfirmDialog
        open={confirm === 'return'}
        onClose={() => setConfirm(undefined)}
        title={m.ask_for_the_car_back_2()}
        description={m.the_shop_will_return_the_car_to()}
        cancelLabel={m.back()}
        confirmLabel={m.ask_for_the_car_back()}
        destructive
        loading={takeBack.isPending}
        onConfirm={() =>
          takeBack.mutate(o.id, {
            onSuccess: () => {
              setConfirm(undefined)
              toast(m.the_shop_will_return_the_car(), 'success')
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
      />
    </Card>
  )
}

const toCents = (value: string) => Math.round(Number(value.replace(/\./g, '').replace(',', '.')) * 100)

/** The shop's quote: what it wants to receive for each car, the work and the days. */
export function QuoteForm({ order: o }: { order: Order }) {
  const toast = useToast()
  const quote = useQuoteJob(o.id)
  const decline = useDeclineJob(o.id)
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState('')
  const [days, setDays] = useState('2')
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()

  const submit = () => {
    const items = o.items.map((item) => ({ itemId: item.id, amountCents: toCents(amounts[item.id] ?? '') }))
    if (items.some((i) => !Number.isFinite(i.amountCents) || i.amountCents <= 0)) return setError(m.enter_the_price_of_each_car())
    if (notes.trim().length < 3) return setError(m.describe_what_will_be_done())
    setError(undefined)
    quote.mutate(
      { items, notes: notes.trim(), days: Number(days) || 1 },
      {
        onSuccess: () => toast(m.quote_sent(), 'success'),
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="font-semibold">{m.quote()}</p>
        <p className="text-sm text-muted">{m.enter_how_much_you_want_to_earn()}</p>
      </div>
      <ResponseDeadline order={o} viewer="washer" />
      {(o.detailServices?.length || o.notes) && (
        <p className="rounded-[var(--radius-control)] bg-elevated px-3 py-2.5 text-sm">
          <span className="font-medium">{m.the_customer_asked_for()}</span> {o.detailServices?.join(', ')}
          {o.notes && <span className="block text-muted">“{o.notes}”</span>}
        </p>
      )}
      {o.items.map((item) => (
        <TextField
          key={item.id}
          label={
            (item.vehicle ? `${vehicleDisplayName(item.vehicle)} · ${item.vehicle.plate}` : m.car()) +
            item.addOns.map((a) => ` + ${a.name}`).join('')
          }
          icon={<Car />}
          inputMode="decimal"
          placeholder="0,00"
          value={amounts[item.id] ?? ''}
          onChange={(e) => setAmounts((a) => ({ ...a, [item.id]: e.target.value.replace(/[^\d.,]/g, '') }))}
        />
      ))}
      <TextField
        label={m.return_time_days()}
        inputMode="numeric"
        value={days}
        onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))}
      />
      <TextArea
        label={m.what_will_be_done()}
        placeholder={m.e_g_technical_polishing_ceramic_coating_and()}
        maxLength={1000}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {o.hasCoupon && (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-warning/15 px-3 py-2.5 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />{m.the_customer_uses_a_discount_coupon_the()}
        </p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="destructive" size="md" onClick={() => setDeclining(true)}>
          {m.decline()}
        </Button>
        <Button size="md" loading={quote.isPending} icon={<Send className="size-4" />} onClick={submit}>
          {m.send_2()}
        </Button>
      </div>

      <Dialog
        open={declining}
        onClose={() => setDeclining(false)}
        title={m.decline_order()}
        description={m.the_customer_will_see_the_reason_and()}
        footer={
          <Button
            size="md"
            variant="destructive"
            loading={decline.isPending}
            disabled={reason.trim().length < 3}
            onClick={() =>
              decline.mutate(reason.trim(), {
                onSuccess: () => {
                  setDeclining(false)
                  toast(m.order_declined(), 'success')
                },
                onError: (e) => toast(errorMessage(e), 'error'),
              })
            }
          >
            {m.decline_order()}
          </Button>
        }
      >
        <TextArea label={m.reason()} maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Dialog>
    </Card>
  )
}
