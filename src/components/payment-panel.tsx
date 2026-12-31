// Online payment for an order (card or Pix) with Stripe's Payment Element.
// The Go API creates the PaymentIntent; Stripe.js confirms it in the browser
// (3-D Secure, Pix QR code), and GET /orders/:id/payment syncs the result.
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe, type Appearance, type Stripe } from '@stripe/stripe-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CreditCard, LockKeyhole, QrCode } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  isClosedStatus,
  onlineMethods,
  paymentMethodLabel,
  type OnlinePaymentMethod,
  type Order,
  type PaymentState,
} from '~/lib/models'
import { configQuery, keys, orderPaymentQuery, useCreatePaymentIntent } from '~/lib/queries'
import { Button, Card, Skeleton, cx } from './ui'
import { getLocale } from '~/paraglide/runtime'
import { m } from '~/paraglide/messages'

const stripeByKey = new Map<string, Promise<Stripe | null>>()
export const stripeFor = (key: string) => {
  if (!stripeByKey.has(key)) stripeByKey.set(key, loadStripe(key, { locale: getLocale() }))
  return stripeByKey.get(key)!
}

const OPEN: PaymentState[] = ['pending', 'requires_action', 'processing']
const methodIcon = { creditCard: CreditCard, pix: QrCode } as const

/** True when the order is paid online and still has something to pay. */
export const needsOnlinePayment = (order: Order) =>
  order.paymentMethod !== 'cash' &&
  !isClosedStatus(order.status) &&
  order.paymentStatus !== 'paid' &&
  order.paymentStatus !== 'refunded' &&
  // A detail order is paid only to approve the shop's quote.
  (order.kind !== 'detail' || order.status === 'quoted')

export function PaymentPanel({ order, autoStart = false }: { order: Order; autoStart?: boolean }) {
  const qc = useQueryClient()
  const config = useQuery(configQuery)
  const [awaiting, setAwaiting] = useState(false)
  // A detail order has no payment until it is quoted.
  const quoteMissing = order.kind === 'detail' && order.status === 'quoteRequested'
  const payment = useQuery({
    ...orderPaymentQuery(order.id),
    enabled: order.paymentMethod !== 'cash' && !quoteMissing,
    // After the customer confirms, poll until Stripe reports a final state.
    refetchInterval: (q) => (awaiting && (!q.state.data || OPEN.includes(q.state.data.status)) ? 3000 : false),
  })
  const intent = useCreatePaymentIntent(order.id)
  const [method, setMethod] = useState<OnlinePaymentMethod>(
    order.paymentMethod === 'pix' && order.currency === 'BRL' ? 'pix' : 'creditCard',
  )

  const status = payment.data?.status
  const paid = status === 'paid' || order.paymentStatus === 'paid'
  const stripeReady = config.data?.stripeEnabled && config.data.stripePublishableKey

  useEffect(() => {
    if (paid) {
      setAwaiting(false)
      qc.invalidateQueries({ queryKey: keys.order(order.id), exact: true })
      qc.invalidateQueries({ queryKey: keys.orders })
    }
  }, [paid, qc, order.id])

  const start = (m: OnlinePaymentMethod) => {
    setMethod(m)
    intent.mutate(m)
  }

  useEffect(() => {
    if (autoStart && stripeReady && !paid && payment.isFetched && intent.isIdle) start(method)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, stripeReady, paid, payment.isFetched])

  if (order.paymentMethod === 'cash' || isClosedStatus(order.status) || quoteMissing) return null

  if (paid) {
    return (
      <Card className="flex items-center gap-3 border-success/30 bg-success/5">
        <CircleCheck className="size-6 shrink-0 text-success" />
        <div>
          <p className="font-semibold">{m.payment_confirmed()}</p>
          <p className="text-sm text-muted">
            {m.paid_with({ total: fmt.currency(order.total, order.currency), value: paymentMethodLabel[payment.data?.method ?? order.paymentMethod] })}
          </p>
        </div>
      </Card>
    )
  }
  if (status === 'refunded') return null

  if (config.isPending || payment.isPending) return <Skeleton className="h-40" />

  if (!stripeReady) {
    return (
      <Card>
        <p className="font-semibold">{m.payment()}</p>
        <p className="mt-1 text-sm text-muted">
          {m.online_payment_is_not_available_right_now()}
        </p>
      </Card>
    )
  }

  const clientSecret = intent.data?.clientSecret
  const publishableKey = intent.data?.publishableKey || config.data!.stripePublishableKey

  return (
    <Card className="space-y-5 text-left">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">{m.payment()}</p>
          <p className="text-sm text-muted">
            {status === 'processing'
              ? m.payment_being_processed()
              : order.kind === 'detail'
                ? m.pay_now_to_approve_the_quote()
                : m.pay_now_to_secure_the_time()}
          </p>
        </div>
        <p className="text-xl font-extrabold tabular-nums">{fmt.currency(order.total, order.currency)}</p>
      </div>

      <div role="radiogroup" aria-label={m.payment_method()} className={cx('grid gap-1 rounded-[var(--radius-control)] bg-elevated p-1', order.currency === 'BRL' && 'grid-cols-2')}>
        {onlineMethods(order.currency).map((m) => {
          const Icon = methodIcon[m]
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={m === method}
              disabled={intent.isPending}
              onClick={() => m !== method && (clientSecret || intent.isError ? start(m) : setMethod(m))}
              className={cx(
                'flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[7px] text-sm font-semibold transition-colors disabled:cursor-wait',
                m === method ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
              )}
            >
              <Icon className="size-4" /> {paymentMethodLabel[m]}
            </button>
          )
        })}
      </div>

      {intent.isError && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
          {errorMessage(intent.error)}
          {method === 'pix' && intent.error instanceof ApiError && intent.error.status === 502
            ? m.try_paying_by_card()
            : ''}
        </p>
      )}

      {clientSecret ? (
        <Elements
          key={clientSecret}
          stripe={stripeFor(publishableKey)}
          options={{ clientSecret, appearance: appearance(), fonts: [{ cssSrc: FONT_CSS }], loader: 'auto' }}
        >
          <CheckoutForm
            returnUrl={`/orders/${order.id}`}
            amount={order.total}
            currency={order.currency}
            method={method}
            onConfirmed={() => {
              setAwaiting(true)
              payment.refetch()
            }}
          />
        </Elements>
      ) : (
        <Button block loading={intent.isPending} icon={<LockKeyhole className="size-4" />} onClick={() => start(method)}>
          {intent.isError ? m.try_again() : m.continue_to_payment()}
        </Button>
      )}

      {awaiting && (
        <p className="text-center text-sm text-muted" aria-live="polite">
          {m.confirming_the_payment_with_stripe()}
        </p>
      )}
    </Card>
  )
}

/** Payment Element and its submit button; use inside <Elements>. */
export function CheckoutForm({
  returnUrl,
  amount,
  currency,
  method,
  onConfirmed,
}: {
  /** App path the bank sends the buyer back to after a redirect. */
  returnUrl: string
  amount: number
  /** BRL when omitted. */
  currency?: string
  method: OnlinePaymentMethod
  onConfirmed: () => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [ready, setReady] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string>()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!stripe || !elements) return
    setSubmitting(true)
    setError(undefined)
    // Card payments without 3-D Secure and Pix (QR code in a Stripe modal) finish
    // here; banks that need a redirect come back to the order page.
    const result = await stripe.confirmPayment({
      elements,
      redirect: 'if_required',
      confirmParams: { return_url: `${window.location.origin}${returnUrl}` },
    })
    setSubmitting(false)
    if (result.error) {
      setError(result.error.message ?? m.the_payment_could_not_be_completed())
      return
    }
    onConfirmed()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <PaymentElement onReady={() => setReady(true)} options={{ layout: 'tabs' }} />
      {error && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}
      <Button type="submit" block disabled={!stripe || !ready} loading={submitting} icon={<LockKeyhole className="size-4" />}>
        {method === 'pix' ? m.generate_pix_for({ amount: fmt.currency(amount, currency) }) : m.pay({ amount: fmt.currency(amount, currency) })}
      </Button>
      <p className="text-center text-xs text-muted">{m.payment_processed_securely_by_stripe()}</p>
    </form>
  )
}

export const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700&display=swap'

/** Payment Element styled with the app's tokens, light or dark. */
export function appearance(): Appearance {
  const dark = document.documentElement.classList.contains('dark')
  return {
    theme: dark ? 'night' : 'stripe',
    variables: {
      colorPrimary: dark ? '#6aa6e3' : '#1d5fa6',
      colorBackground: dark ? '#112131' : '#ffffff',
      colorText: dark ? '#eef3f8' : '#0e1c2b',
      colorTextSecondary: dark ? '#93a4b8' : '#5b6b7f',
      colorDanger: '#dc2626',
      fontFamily: 'Archivo, system-ui, sans-serif',
      borderRadius: '10px',
      spacingUnit: '4px',
    },
    rules: {
      '.Input': { border: `1px solid ${dark ? '#23384f' : '#dde3ea'}`, boxShadow: 'none' },
      '.Input:focus': { borderColor: dark ? '#6aa6e3' : '#1d5fa6', boxShadow: '0 0 0 3px rgba(29, 95, 166, 0.15)' },
      '.Tab': { border: `1px solid ${dark ? '#23384f' : '#dde3ea'}`, boxShadow: 'none' },
    },
  }
}
