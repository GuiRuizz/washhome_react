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
import { m } from '~/paraglide/messages'

// Pix payouts are paid by hand for now: pay in the bank, then record the result here.
export const Route = createFileRoute('/_app/admin_/payouts')({
  validateSearch: z.object({ status: z.enum(['pending', 'failed', 'sent', 'all']).catch('pending') }),
  head: () => ({ meta: [{ title: m.pix_payouts_wash_home() }] }),
  component: PayoutsPage,
})

const statusLabel: Record<PayoutStatus, string> = { get pending() { return m.to_send() }, get sent() { return m.payout_sent() }, get failed() { return m.failed() } }
const statusTone: Record<PayoutStatus, 'warning' | 'success' | 'error'> = { pending: 'warning', sent: 'success', failed: 'error' }
const cents = fmt.minor

function PayoutsPage() {
  const { status } = Route.useSearch()
  const payouts = useQuery(adminPayoutsQuery(status === 'all' ? '' : status))

  return (
    <div>
      <PageHeader
        title={m.pix_payouts()}
        subtitle={m.make_the_pix_in_the_bank_to()}
      />
      <div role="tablist" className="mb-6 inline-flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {(
          [
            ['pending', m.to_send()],
            ['failed', m.failed_2()],
            ['sent', m.payouts_sent()],
            ['all', m.all()],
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
        <EmptyState icon={<Banknote />} title={m.nothing_here()} message={m.no_payouts_in_this_list()} />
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
  const pix = p.currency === 'BRL'
  const toast = useToast()
  const setStatus = useSetPayoutStatus()
  const [acting, setActing] = useState<'sent' | 'failed'>()
  const [text, setText] = useState('')

  const submit = () =>
    setStatus.mutate(
      { id: p.id, status: acting!, ...(acting === 'sent' ? { ref: text.trim() } : { reason: text.trim() }) },
      {
        onSuccess: () => {
          toast(acting === 'sent' ? m.payout_marked_as_sent() : m.failure_recorded_the_amount_is_back_in())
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
        {!pix && <p className="text-muted">{m.no_pix_in_this_currency({ currency: p.currency })}</p>}
        <p className={cx('flex flex-wrap items-center gap-2', !pix && 'hidden')}>
          <span className="text-muted">{pixKeyTypeLabel[p.pixKeyType]}:</span>
          <span className="font-mono">{p.pixKey}</span>
          <button
            type="button"
            aria-label={m.copy_pix_key()}
            className="cursor-pointer text-primary"
            onClick={() => navigator.clipboard.writeText(p.pixKey).then(() => toast(m.key_copied()))}
          >
            <Copy className="size-4" />
          </button>
        </p>
        <p className="text-muted">
          {p.kind === 'auto' ? m.wednesday_payout() : m.withdrawal()}
          {p.retryOf && m.sent_again()} · {fmt.dateTime(p.createdAt)}
          {p.feeCents > 0 && m.fee_2({ feeCents: cents(p.feeCents, p.currency) })}
          {p.failureReason && ` · ${p.failureReason}`}
          {p.providerRef && ` · ${p.providerRef}`}
        </p>
      </div>
      <div className="text-right">
        <p className="text-lg font-semibold">{cents(p.netCents, p.currency)}</p>
        <Badge tone={statusTone[p.status]}>{statusLabel[p.status]}</Badge>
      </div>
      {p.status === 'pending' && (
        <div className="flex w-full gap-2 sm:w-auto">
          <Button size="md" icon={<Check className="size-4" />} onClick={() => setActing('sent')}>
            {m.payout_sent()}
          </Button>
          <Button size="md" variant="outline" icon={<X className="size-4" />} onClick={() => setActing('failed')}>
            {m.failed()}
          </Button>
        </div>
      )}
      <Dialog
        open={acting !== undefined}
        onClose={() => setActing(undefined)}
        title={acting !== 'sent'
            ? m.record_a_failed_pix()
            : pix
              ? m.confirm_pix_of({ netCents: cents(p.netCents) })
              : m.confirm_payout_of({ amount: cents(p.netCents, p.currency) })}
        description={
          acting === 'sent'
            ? pix
              ? m.confirm_that_the_pix_was_sent_to({ pixKey: p.pixKey })
              : m.confirm_that_you_sent_it_to({ name: p.provider?.name ?? 'Washer' })
            : m.the_full_amount_fee_included_goes_back()
        }
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setActing(undefined)}>
              {m.back()}
            </Button>
            <Button
              size="md"
              variant={acting === 'failed' ? 'destructive' : 'primary'}
              loading={setStatus.isPending}
              onClick={submit}
            >
              {m.confirm()}
            </Button>
          </>
        }
      >
        <TextField
          label={acting === 'sent' ? m.transaction_id_optional() : m.reason_optional()}
          maxLength={acting === 'sent' ? 120 : 255}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {setStatus.isError && <p className="mt-2 text-sm text-error">{errorMessage(setStatus.error)}</p>}
      </Dialog>
    </Card>
  )
}
