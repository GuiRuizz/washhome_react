import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Banknote, Check, Copy, X } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, TextField, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { pixKeyTypeLabel, type PayoutStatus, type WalletPayout } from '~/lib/models'
import { adminPayoutsQuery, useSetPayoutStatus } from '~/lib/queries'

// Pix payouts are paid by hand for now: pay in the bank, then record the result here.
export const Route = createFileRoute('/_app/admin_/payouts')({
  validateSearch: z.object({ status: z.enum(['pending', 'failed', 'sent', 'all']).catch('pending') }),
  head: () => ({ meta: [{ title: 'Repasses Pix · Wash Home' }] }),
  component: PayoutsPage,
})

const statusLabel: Record<PayoutStatus, string> = { pending: 'A enviar', sent: 'Enviado', failed: 'Falhou' }
const statusTone: Record<PayoutStatus, 'warning' | 'success' | 'error'> = { pending: 'warning', sent: 'success', failed: 'error' }
const cents = (value: number) => fmt.currency(value / 100)

function PayoutsPage() {
  const { status } = Route.useSearch()
  const payouts = useQuery(adminPayoutsQuery(status === 'all' ? '' : status))

  return (
    <div>
      <PageHeader
        title="Repasses Pix"
        subtitle="Faça o Pix no banco para a chave indicada e registre o resultado. Se falhar, o valor volta à carteira e é reenviado."
      />
      <div role="tablist" className="mb-6 inline-flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {(
          [
            ['pending', 'A enviar'],
            ['failed', 'Falharam'],
            ['sent', 'Enviados'],
            ['all', 'Todos'],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={value}
            role="tab"
            aria-selected={status === value}
            to="/admin/payouts"
            search={{ status: value }}
            className={cx(
              'flex h-9 items-center rounded-[7px] px-4 text-sm font-medium transition',
              status === value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {label}
          </Link>
        ))}
      </div>
      {payouts.isPending ? (
        <Skeleton className="h-40" />
      ) : payouts.isError ? (
        <ErrorState message={errorMessage(payouts.error)} onRetry={() => payouts.refetch()} />
      ) : payouts.data.length === 0 ? (
        <EmptyState icon={<Banknote />} title="Nada por aqui" message="Nenhum repasse nesta lista." />
      ) : (
        <div className="space-y-3">
          {payouts.data.map((p) => (
            <PayoutCard key={p.id} payout={p} />
          ))}
        </div>
      )}
    </div>
  )
}

function PayoutCard({ payout: p }: { payout: WalletPayout }) {
  const toast = useToast()
  const setStatus = useSetPayoutStatus()
  const [acting, setActing] = useState<'sent' | 'failed'>()
  const [text, setText] = useState('')

  const submit = () =>
    setStatus.mutate(
      { id: p.id, status: acting!, ...(acting === 'sent' ? { ref: text.trim() } : { reason: text.trim() }) },
      {
        onSuccess: () => {
          toast(acting === 'sent' ? 'Repasse marcado como enviado.' : 'Falha registrada; o valor voltou à carteira.')
          setActing(undefined)
          setText('')
        },
      },
    )

  return (
    <Card className="flex flex-wrap items-center gap-4">
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <p className="font-semibold">
          {p.provider?.name ?? 'Washer'} <span className="font-normal text-muted">· {p.provider?.email}</span>
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-muted">{pixKeyTypeLabel[p.pixKeyType]}:</span>
          <span className="font-mono">{p.pixKey}</span>
          <button
            type="button"
            aria-label="Copiar chave Pix"
            className="cursor-pointer text-primary"
            onClick={() => navigator.clipboard.writeText(p.pixKey).then(() => toast('Chave copiada.'))}
          >
            <Copy className="size-4" />
          </button>
        </p>
        <p className="text-muted">
          {p.kind === 'auto' ? 'Repasse de quarta' : 'Saque'}
          {p.retryOf && ' (reenvio)'} · {fmt.dateTime(p.createdAt)}
          {p.feeCents > 0 && ` · taxa ${cents(p.feeCents)}`}
          {p.failureReason && ` · ${p.failureReason}`}
          {p.providerRef && ` · ${p.providerRef}`}
        </p>
      </div>
      <div className="text-right">
        <p className="text-lg font-semibold">{cents(p.netCents)}</p>
        <Badge tone={statusTone[p.status]}>{statusLabel[p.status]}</Badge>
      </div>
      {p.status === 'pending' && (
        <div className="flex w-full gap-2 sm:w-auto">
          <Button size="md" icon={<Check className="size-4" />} onClick={() => setActing('sent')}>
            Enviado
          </Button>
          <Button size="md" variant="outline" icon={<X className="size-4" />} onClick={() => setActing('failed')}>
            Falhou
          </Button>
        </div>
      )}
      <Dialog
        open={acting !== undefined}
        onClose={() => setActing(undefined)}
        title={acting === 'sent' ? `Confirmar Pix de ${cents(p.netCents)}?` : 'Registrar falha do Pix?'}
        description={
          acting === 'sent'
            ? `Confirme que o Pix foi feito para ${p.pixKey}.`
            : 'O valor inteiro, taxa incluída, volta à carteira do Washer e é reenviado automaticamente uma vez.'
        }
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setActing(undefined)}>
              Voltar
            </Button>
            <Button
              size="md"
              variant={acting === 'failed' ? 'destructive' : 'primary'}
              loading={setStatus.isPending}
              onClick={submit}
            >
              Confirmar
            </Button>
          </>
        }
      >
        <TextField
          label={acting === 'sent' ? 'ID da transação (opcional)' : 'Motivo (opcional)'}
          maxLength={acting === 'sent' ? 120 : 255}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {setStatus.isError && <p className="mt-2 text-sm text-error">{errorMessage(setStatus.error)}</p>}
      </Dialog>
    </Card>
  )
}
