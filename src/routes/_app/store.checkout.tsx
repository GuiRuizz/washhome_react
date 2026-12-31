import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, Navigate, useNavigate } from '@tanstack/react-router'
import { CreditCard, MapPin, Plus, QrCode } from 'lucide-react'
import { useState } from 'react'
import { ProductImage } from '~/components/store/catalog'
import { Button, Card, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { BASE_COUNTRY, ONLINE_PAYMENT_METHODS, paymentMethodLabel, shortAddress, type OnlinePaymentMethod } from '~/lib/models'
import { addressesQuery, configQuery } from '~/lib/queries'
import { cartQuery, money, useCheckout } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/store/checkout')({
  head: () => ({ meta: [{ title: m.checkout_wash_home_store() }] }),
  component: CheckoutPage,
})

const methodIcon = { creditCard: CreditCard, pix: QrCode } as const

function CheckoutPage() {
  const cart = useQuery(cartQuery)
  const addresses = useQuery(addressesQuery)
  const config = useQuery(configQuery)
  const checkout = useCheckout()
  const navigate = useNavigate()
  const [addressId, setAddressId] = useState<string>()
  const [method, setMethod] = useState<OnlinePaymentMethod>('creditCard')

  if (cart.isPending || addresses.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    )
  }
  if (cart.isError) return <ErrorState message={errorMessage(cart.error)} onRetry={() => cart.refetch()} />
  if (cart.data.items.length === 0 && !checkout.isPending && !checkout.isSuccess) return <Navigate to="/store/cart" replace />

  // The store only delivers in Brazil.
  const list = (addresses.data ?? []).filter((a) => a.country === BASE_COUNTRY)
  const chosen = addressId ?? list[0]?.id
  const stripeOff = config.data && !config.data.stripeEnabled

  const submit = () => {
    if (!chosen) return
    checkout.mutate(
      { addressId: chosen, paymentMethod: method },
      { onSuccess: (out) => navigate({ to: '/store/orders/$orderId', params: { orderId: out.order.id }, replace: true }) },
    )
  }

  return (
    <div>
      <PageHeader title={m.checkout()} back="/store/cart" />

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="space-y-8">
          <section aria-labelledby="entrega">
            <h2 id="entrega" className="mb-3 text-lg font-bold tracking-tight">
              {m.delivery_address()}
            </h2>
            {list.length === 0 ? (
              <Card className="flex flex-col items-start gap-3">
                <p className="text-sm text-muted">{m.register_an_address_to_receive_your_products()}</p>
                <AddAddressLink />
              </Card>
            ) : (
              <div role="radiogroup" aria-label={m.delivery_address()} className="space-y-2">
                {list.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={a.id === chosen}
                    onClick={() => setAddressId(a.id)}
                    className={cx(
                      'flex w-full cursor-pointer items-start gap-3 rounded-[var(--radius-card)] border bg-surface p-4 text-left transition-colors',
                      a.id === chosen ? 'border-primary ring-3 ring-primary/15' : 'border-border hover:border-primary/50',
                    )}
                  >
                    <MapPin className={cx('mt-0.5 size-5 shrink-0', a.id === chosen ? 'text-primary' : 'text-muted')} />
                    <span className="min-w-0">
                      <span className="block font-semibold">{a.label}</span>
                      <span className="block text-sm text-muted">
                        {shortAddress(a)} · {a.city}/{a.state} {m.cep()} {a.zip}
                      </span>
                    </span>
                  </button>
                ))}
                <AddAddressLink />
              </div>
            )}
          </section>

          <section aria-labelledby="pagamento">
            <h2 id="pagamento" className="mb-3 text-lg font-bold tracking-tight">
              {m.payment()}
            </h2>
            <div role="radiogroup" aria-label={m.payment_method()} className="grid grid-cols-2 gap-2">
              {ONLINE_PAYMENT_METHODS.map((m) => {
                const Icon = methodIcon[m]
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={m === method}
                    onClick={() => setMethod(m)}
                    className={cx(
                      'flex h-14 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-card)] border bg-surface font-semibold transition-colors',
                      m === method ? 'border-primary text-primary ring-3 ring-primary/15 dark:text-primary-light' : 'border-border hover:border-primary/50',
                    )}
                  >
                    <Icon className="size-5" /> {paymentMethodLabel[m]}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-sm text-muted">
              {stripeOff
                ? m.online_payment_is_unavailable_right_now_the()
                : m.you_pay_in_the_next_step_securely()}
            </p>
          </section>
        </div>

        <aside className="shadow-card space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 lg:sticky lg:top-6">
          <h2 className="font-bold">{m.summary()}</h2>
          <ul className="space-y-3">
            {cart.data.items.map((l) => (
              <li key={l.product.id} className="flex items-center gap-3 text-sm">
                <span className="size-11 shrink-0 overflow-hidden rounded-[7px] border border-border">
                  <ProductImage product={l.product} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-1">{l.product.name}</span>
                  <span className="text-xs text-muted">{m.qty()} {l.quantity}</span>
                </span>
                <span className="tabular-nums">{money(l.totalCents)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-border pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{m.shipping()}</dt>
              <dd className="font-medium text-success">{m.free()}</dd>
            </div>
            <div className="flex justify-between text-base font-bold">
              <dt>{m.total()}</dt>
              <dd className="tabular-nums">{money(cart.data.subtotalCents)}</dd>
            </div>
          </dl>
          {checkout.isError && (
            <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-3 py-2.5 text-sm text-error">
              {errorMessage(checkout.error)}
            </p>
          )}
          {!cart.data.canCheckout && (
            <p role="alert" className="text-sm text-warning">
              {m.some_items_do_not_have_enough_stock()} <Link to="/store/cart" className="font-semibold underline">{m.review_the_cart()}</Link>.
            </p>
          )}
          <Button block loading={checkout.isPending} disabled={!chosen || !cart.data.canCheckout} onClick={submit}>
            {m.place_order()}
          </Button>
        </aside>
      </div>
    </div>
  )
}

function AddAddressLink() {
  return (
    <Link
      to="/addresses/new"
      search={{ returnTo: '/store/checkout' }}
      className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-control)] px-3 text-sm font-semibold text-primary hover:bg-primary/10 dark:text-primary-light"
    >
      <Plus className="size-4" /> {m.new_address()}
    </Link>
  )
}
