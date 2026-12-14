// Stripe payment for a store order. POST /store/orders/:id/pay returns the
// PaymentIntent's client secret; GET /store/orders/:id syncs the result.
import { Elements } from '@stripe/react-stripe-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CreditCard, LockKeyhole, QrCode } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorMessage } from '~/lib/api'
import { ONLINE_PAYMENT_METHODS, paymentMethodLabel, type OnlinePaymentMethod } from '~/lib/models'
import { configQuery } from '~/lib/queries'
import { money, storeKeys, usePayStoreOrder, type StoreOrder } from '~/lib/store'
import { CheckoutForm, FONT_CSS, appearance, stripeFor } from '../payment-panel'
import { Button, Card, Skeleton, cx } from '../ui'

const methodIcon = { creditCard: CreditCard, pix: QrCode } as const

export function StorePaymentPanel({ order, onAwaiting }: { order: StoreOrder; onAwaiting: (v: boolean) => void }) {
  const qc = useQueryClient()
  const config = useQuery(configQuery)
  const pay = usePayStoreOrder(order.id)
  const [method, setMethod] = useState<OnlinePaymentMethod>(order.paymentMethod === 'pix' ? 'pix' : 'creditCard')
  const [awaiting, setAwaiting] = useState(false)
  const stripeReady = Boolean(config.data?.stripeEnabled && config.data.stripePublishableKey)

  useEffect(() => onAwaiting(awaiting), [awaiting, onAwaiting])

  // Opens the payment form right away with the method chosen at checkout.
  useEffect(() => {
    if (stripeReady && pay.isIdle) pay.mutate(method)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stripeReady])

  if (config.isPending) return <Skeleton className="h-48" />

  if (!stripeReady) {
    return (
      <Card>
        <p className="font-semibold">Pagamento</p>
        <p className="mt-1 text-sm text-muted">
          O pagamento online está indisponível no momento. Seu pedido e o estoque ficam reservados; volte a esta página para pagar
          quando ele estiver disponível, ou cancele o pedido.
        </p>
      </Card>
    )
  }

  const start = (m: OnlinePaymentMethod) => {
    setMethod(m)
    pay.mutate(m)
  }
  const clientSecret = pay.data?.clientSecret
  const publishableKey = pay.data?.publishableKey || config.data!.stripePublishableKey

  return (
    <Card className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-semibold">Pagamento</p>
          <p className="text-sm text-muted">Pague para o vendedor separar seus produtos.</p>
        </div>
        <p className="text-xl font-extrabold tabular-nums">{money(order.totalCents)}</p>
      </div>

      <div role="radiogroup" aria-label="Forma de pagamento" className="grid grid-cols-2 gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {ONLINE_PAYMENT_METHODS.map((m) => {
          const Icon = methodIcon[m]
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={m === method}
              disabled={pay.isPending}
              onClick={() => m !== method && start(m)}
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

      {pay.isError && (
        <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
          {errorMessage(pay.error)}
        </p>
      )}

      {clientSecret ? (
        <Elements
          key={clientSecret}
          stripe={stripeFor(publishableKey)}
          options={{ clientSecret, appearance: appearance(), fonts: [{ cssSrc: FONT_CSS }], loader: 'auto' }}
        >
          <CheckoutForm
            returnUrl={`/store/orders/${order.id}`}
            amount={order.totalCents / 100}
            method={method}
            onConfirmed={() => {
              setAwaiting(true)
              qc.invalidateQueries({ queryKey: storeKeys.order(order.id) })
            }}
          />
        </Elements>
      ) : pay.isPending ? (
        <Skeleton className="h-40" />
      ) : (
        <Button block icon={<LockKeyhole className="size-4" />} onClick={() => start(method)}>
          {pay.isError ? 'Tentar novamente' : 'Continuar para o pagamento'}
        </Button>
      )}

      {awaiting && (
        <p className="text-center text-sm text-muted" aria-live="polite">
          Confirmando o pagamento com o Stripe…
        </p>
      )}
    </Card>
  )
}
