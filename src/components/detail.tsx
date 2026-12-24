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
          {shop.distanceKm != null && ` · ${shop.distanceKm.toLocaleString('pt-BR')} km`}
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
              {item.vehicle ? vehicleDisplayName(item.vehicle) : 'Carro'}
              {item.addOns.map((x) => ` + ${x.name}`).join('')}
            </dt>
            <dd>{fmt.currency(item.price)}</dd>
          </div>
        ))}
        {o.discount > 0 && (
          <div className="flex justify-between text-success">
            <dt>Desconto{o.couponCode ? ` (${o.couponCode})` : ''}</dt>
            <dd>- {fmt.currency(o.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
          <dt>Total</dt>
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
          Devolução em até {o.quoteDays} dia{o.quoteDays > 1 ? 's' : ''} depois da busca.
        </p>
      ) : null}
    </div>
  )
}

const customerMessage: Partial<Record<Order['status'], string>> = {
  quoteRequested: 'A loja está analisando o seu pedido para enviar o orçamento.',
  quoted: 'Confira o orçamento. Para aprovar, pague logo abaixo.',
  accepted: 'Orçamento aprovado. A loja vai buscar o carro no horário combinado.',
  pickingUp: 'A loja está a caminho para buscar o carro.',
  atShop: 'O carro está na loja, em serviço.',
  delivering: 'O carro está voltando para você. Confira e passe o código de conclusão.',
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
    ? 'Você pediu o carro de volta. A loja está trazendo o carro; passe o código de conclusão na entrega.'
    : customerMessage[o.status]

  return (
    <Card className="space-y-4">
      {o.shop && <ShopLine shop={o.shop} />}
      {message && <p className="text-sm">{message}</p>}
      <ResponseDeadline order={o} viewer="customer" />
      {o.status !== 'quoteRequested' && o.priceCents > 0 && <QuoteSummary order={o} />}
      <p className="text-sm text-muted">Busca: {fmt.dateTime(o.scheduledAt)}</p>

      {canCancel && (
        <Button block variant="destructive" size="md" icon={<Ban className="size-4" />} onClick={() => setConfirm('cancel')}>
          {o.status === 'quoted' ? 'Recusar orçamento' : 'Cancelar pedido'}
        </Button>
      )}
      {canTakeBack && (
        <Button block variant="outline" size="md" icon={<Undo2 className="size-4" />} onClick={() => setConfirm('return')}>
          Pedir o carro de volta
        </Button>
      )}

      <ConfirmDialog
        open={confirm === 'cancel'}
        onClose={() => setConfirm(undefined)}
        title={o.status === 'quoted' ? 'Recusar orçamento?' : 'Cancelar pedido?'}
        description={
          o.paymentStatus === 'paid'
            ? 'O pedido será cancelado e o valor volta integralmente pela mesma forma de pagamento.'
            : 'O pedido será cancelado. Nada foi cobrado.'
        }
        cancelLabel="Voltar"
        confirmLabel={o.status === 'quoted' ? 'Recusar' : 'Cancelar pedido'}
        destructive
        loading={cancel.isPending}
        onConfirm={() =>
          cancel.mutate(
            { id: o.id },
            {
              onSuccess: () => {
                setConfirm(undefined)
                toast('Pedido cancelado', 'success')
              },
              onError: (e) => toast(errorMessage(e), 'error'),
            },
          )
        }
      />
      <ConfirmDialog
        open={confirm === 'return'}
        onClose={() => setConfirm(undefined)}
        title="Pedir o carro de volta?"
        description="A loja vai devolver o carro no seu endereço. O serviço não será concluído e não há reembolso: o valor pago fica com a loja."
        cancelLabel="Voltar"
        confirmLabel="Pedir o carro de volta"
        destructive
        loading={takeBack.isPending}
        onConfirm={() =>
          takeBack.mutate(o.id, {
            onSuccess: () => {
              setConfirm(undefined)
              toast('A loja vai devolver o carro', 'success')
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
    if (items.some((i) => !Number.isFinite(i.amountCents) || i.amountCents <= 0)) return setError('Informe o valor de cada carro.')
    if (notes.trim().length < 3) return setError('Descreva o que será feito.')
    setError(undefined)
    quote.mutate(
      { items, notes: notes.trim(), days: Number(days) || 1 },
      {
        onSuccess: () => toast('Orçamento enviado', 'success'),
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="font-semibold">Orçamento</p>
        <p className="text-sm text-muted">Informe quanto você quer receber por carro, já com a busca e a devolução.</p>
      </div>
      <ResponseDeadline order={o} viewer="washer" />
      {(o.detailServices?.length || o.notes) && (
        <p className="rounded-[var(--radius-control)] bg-elevated px-3 py-2.5 text-sm">
          <span className="font-medium">O cliente pediu:</span> {o.detailServices?.join(', ')}
          {o.notes && <span className="block text-muted">“{o.notes}”</span>}
        </p>
      )}
      {o.items.map((item) => (
        <TextField
          key={item.id}
          label={
            (item.vehicle ? `${vehicleDisplayName(item.vehicle)} · ${item.vehicle.plate}` : 'Carro') +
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
        label="Prazo de devolução (dias)"
        inputMode="numeric"
        value={days}
        onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))}
      />
      <TextArea
        label="O que será feito"
        placeholder="Ex.: polimento técnico, vitrificação e higienização interna"
        maxLength={1000}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {o.hasCoupon && (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-warning/15 px-3 py-2.5 text-sm">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" />O cliente usa um cupom de desconto: o valor que você
          recebe diminui na mesma proporção.
        </p>
      )}
      {error && <p className="text-sm text-error">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="destructive" size="md" onClick={() => setDeclining(true)}>
          Recusar
        </Button>
        <Button size="md" loading={quote.isPending} icon={<Send className="size-4" />} onClick={submit}>
          Enviar
        </Button>
      </div>

      <Dialog
        open={declining}
        onClose={() => setDeclining(false)}
        title="Recusar pedido"
        description="O cliente verá o motivo e poderá pedir orçamento para outra loja."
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
                  toast('Pedido recusado', 'success')
                },
                onError: (e) => toast(errorMessage(e), 'error'),
              })
            }
          >
            Recusar pedido
          </Button>
        }
      >
        <TextArea label="Motivo" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Dialog>
    </Card>
  )
}
