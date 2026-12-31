import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowDownToLine, KeyRound, Lock, Wallet } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { GoalsCard } from '~/components/goals'
import { CountrySelect } from '~/components/country'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Chip, Dialog, ErrorState, PageHeader, SectionHeader, Skeleton, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { currencyName } from '~/lib/i18n'
import { BASE_COUNTRY, pixKeyTypeLabel, type CurrencyBalance, type PayoutStatus, type PixKeyType, type WalletEntryKind, type WalletSummary } from '~/lib/models'
import { payoutPreviewQuery, useRequestPayout, useSetPixKey, useSetWasherCountry, walletQuery } from '~/lib/queries'
import { useFeature } from '~/lib/features'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/washer/wallet')({
  head: () => ({ meta: [{ title: m.wallet_wash_home() }] }),
  component: WalletPage,
})

const cents = fmt.minor

const entryLabel: Record<WalletEntryKind, string> = {
  get service_credit() { return m.service_completed() },
  get payout() { return m.pix_withdrawal() },
  get payout_fee() { return m.withdrawal_fee() },
  get payout_reversal() { return m.withdrawal_returned() },
  get adjustment() { return m.adjustment() },
  get goal_bonus() { return m.goal_bonus() },
}

const payoutStatus: Record<PayoutStatus, { label: string; tone: 'warning' | 'success' | 'error' }> = {
  pending: { get label() { return m.sending() }, tone: 'warning' },
  sent: { get label() { return m.payout_sent() }, tone: 'success' },
  failed: { get label() { return m.failed_amount_returned() }, tone: 'error' },
}

function WalletPage() {
  const wallet = useQuery(walletQuery)
  const payoutsOn = useFeature('wallet_payouts')

  return (
    <div className="space-y-8">
      <PageHeader title={m.wallet()} subtitle={m.your_earnings_and_pix_withdrawals()} back="/washer" />
      {wallet.isPending ? (
        <Skeleton className="h-64" />
      ) : wallet.isError ? (
        <ErrorState message={errorMessage(wallet.error)} onRetry={() => wallet.refetch()} />
      ) : (
        <>
          <GoalsCard />
          <CountryCard wallet={wallet.data} />
          <OtherBalances balances={wallet.data.otherBalances} />
          {(wallet.data.country === BASE_COUNTRY || wallet.data.hasPixKey) && <PixKeyCard wallet={wallet.data} />}
          {wallet.data.hasPixKey && (
            <>
              <Balances wallet={wallet.data} />
              {payoutsOn ? (
                <Withdraw wallet={wallet.data} />
              ) : (
                <Card>
                  <p className="font-semibold">{m.withdrawals_paused()}</p>
                  <p className="mt-1 text-sm text-muted">
                    {m.extra_withdrawals_are_turned_off_right_now()}
                  </p>
                </Card>
              )}
            </>
          )}
          <Statement wallet={wallet.data} />
        </>
      )}
    </div>
  )
}

/** Where the Washer works; shows while there is a country to pick. */
function CountryCard({ wallet }: { wallet: WalletSummary }) {
  const toast = useToast()
  const setCountry = useSetWasherCountry()
  return (
    <CountrySelect
      className="max-w-sm"
      value={wallet.country}
      label={m.country_where_you_work()}
      hint={wallet.country === BASE_COUNTRY ? m.you_only_see_orders_from_this_country() : m.outside_brazil_no_pix_key_is_needed()}
      onChange={(code) =>
        setCountry.mutate(code, {
          onSuccess: () => toast(m.country_changed(), 'success'),
          onError: (e) => toast(errorMessage(e), 'error'),
        })
      }
    />
  )
}

function OtherBalances({ balances }: { balances: CurrencyBalance[] }) {
  if (!balances.length) return null
  return (
    <section className="grid gap-3 sm:grid-cols-2">
      {balances.map((b) => (
        <Card key={b.currency}>
          <p className="text-sm text-muted">{m.balance_in({ currency: currencyName(b.currency) })}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{cents(b.availableCents, b.currency)}</p>
          {b.pendingCents > 0 && (
            <p className="mt-1 text-xs text-muted">{m.more_to_be_released({ amount: cents(b.pendingCents, b.currency) })}</p>
          )}
          <p className="mt-1 text-xs text-muted">{m.every_wednesday_the_team_sends_this()}</p>
        </Card>
      ))}
    </section>
  )
}

function PixKeyCard({ wallet }: { wallet: WalletSummary }) {
  const [editing, setEditing] = useState(!wallet.hasPixKey)
  return (
    <Card className="space-y-4">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound className="size-4 text-primary dark:text-primary-light" /> {m.pix_key()}
      </p>
      {!wallet.hasPixKey && (
        <p className="rounded-[var(--radius-control)] bg-warning/15 px-3 py-2.5 text-sm">
          {m.register_your_pix_key_to_become_available()}
        </p>
      )}
      {wallet.hasPixKey && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {wallet.pixKeyType && pixKeyTypeLabel[wallet.pixKeyType]} · <span className="font-medium">{wallet.pixKey}</span>
          </p>
          <Button variant="outline" size="md" onClick={() => setEditing(true)}>
            {m.change_key()}
          </Button>
        </div>
      )}
      {editing && <PixKeyForm replacing={wallet.hasPixKey} onDone={() => setEditing(false)} />}
    </Card>
  )
}

const keyHints: Record<PixKeyType, { placeholder: string; inputMode: 'numeric' | 'email' | 'tel' | 'text' }> = {
  cpf: { placeholder: '000.000.000-00', inputMode: 'numeric' },
  cnpj: { placeholder: '00.000.000/0000-00', inputMode: 'numeric' },
  email: { get placeholder() { return m.you_example_com() }, inputMode: 'email' },
  phone: { placeholder: '(11) 91234-5678', inputMode: 'tel' },
  random: { placeholder: '123e4567-e89b-12d3-a456-426614174000', inputMode: 'text' },
}

function PixKeyForm({ replacing, onDone }: { replacing: boolean; onDone: () => void }) {
  const toast = useToast()
  const setKey = useSetPixKey()
  const [keyType, setKeyType] = useState<PixKeyType>('cpf')
  const [key, setKeyValue] = useState('')
  const [password, setPassword] = useState('')
  const [confirming, setConfirming] = useState(false)

  const save = () =>
    setKey.mutate(
      { keyType, key, password },
      {
        onSuccess: () => {
          toast(replacing ? m.pix_key_changed() : m.pix_key_registered_you_can_now_become())
          setConfirming(false)
          onDone()
        },
        onError: () => setConfirming(false),
      },
    )
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (replacing) setConfirming(true)
    else save()
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={m.key_type()}>
        {(Object.keys(pixKeyTypeLabel) as PixKeyType[]).map((t) => (
          <Chip key={t} selected={t === keyType} onClick={() => setKeyType(t)}>
            {pixKeyTypeLabel[t]}
          </Chip>
        ))}
      </div>
      <TextField
        label={m.key()}
        required
        maxLength={140}
        value={key}
        onChange={(e) => setKeyValue(e.target.value)}
        {...keyHints[keyType]}
      />
      <TextField
        label={m.your_password()}
        type="password"
        required
        autoComplete="current-password"
        icon={<Lock />}
        hint={m.we_ask_for_the_password_to_protect()}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {setKey.isError && (
        <p role="alert" className="text-sm text-error">
          {errorMessage(setKey.error)}
        </p>
      )}
      <div className="flex gap-2">
        {replacing && (
          <Button variant="outline" size="md" onClick={onDone}>
            {m.cancel()}
          </Button>
        )}
        <Button type="submit" size="md" loading={setKey.isPending && !confirming}>
          {replacing ? m.change_key() : m.register_key()}
        </Button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={m.change_the_pix_key()}
        description={m.the_next_payouts_and_withdrawals_will_go()}
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setConfirming(false)}>
              {m.back()}
            </Button>
            <Button size="md" loading={setKey.isPending} onClick={save}>
              {m.confirm_change()}
            </Button>
          </>
        }
      >
        <p className="text-sm">
          {m.new_key()} <span className="font-medium">{pixKeyTypeLabel[keyType]} · {key}</span>
        </p>
      </Dialog>
    </form>
  )
}

function Balances({ wallet }: { wallet: WalletSummary }) {
  return (
    <section className="grid gap-3 sm:grid-cols-3">
      <Card>
        <p className="text-sm text-muted">{m.available_to_withdraw()}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{cents(wallet.availableCents)}</p>
      </Card>
      <Card>
        <p className="text-sm text-muted">{m.to_be_released()}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{cents(wallet.pendingCents)}</p>
        <p className="mt-1 text-xs text-muted">{m.each_service_is_released_7_days_after()}</p>
      </Card>
      <Card>
        <p className="text-sm text-muted">{m.automatic_payout()}</p>
        <p className="mt-2 text-lg font-semibold tracking-tight capitalize">{fmt.date(wallet.nextAutoPayoutAt)}</p>
        <p className="mt-1 text-xs text-muted">{m.every_wednesday_the_available_balance_goes_to()}</p>
      </Card>
    </section>
  )
}

function Withdraw({ wallet }: { wallet: WalletSummary }) {
  const toast = useToast()
  const request = useRequestPayout()
  const [amount, setAmount] = useState('')
  const [confirming, setConfirming] = useState(false)
  const amountCents = Math.round(Number(amount.replace(/\./g, '').replace(',', '.')) * 100) || 0
  const preview = useQuery({ ...payoutPreviewQuery(amountCents), enabled: confirming && amountCents > 0 })

  const error =
    amount === ''
      ? undefined
      : amountCents < wallet.minWithdrawalCents
        ? m.the_smallest_withdrawal_is({ minWithdrawalCents: cents(wallet.minWithdrawalCents) })
        : amountCents > wallet.availableCents
          ? m.amount_higher_than_the_available_balance()
          : undefined

  const confirm = () =>
    request.mutate(amountCents, {
      onSuccess: (p) => {
        toast(m.withdrawal_of_requested_to_your_pix_key({ netCents: cents(p.netCents) }))
        setConfirming(false)
        setAmount('')
      },
    })

  return (
    <Card className="space-y-4">
      <p className="flex items-center gap-2 font-semibold">
        <ArrowDownToLine className="size-4 text-primary dark:text-primary-light" /> {m.withdraw_now()}
      </p>
      <p className="text-sm text-muted">
        {wallet.freeWithdrawalsLeft > 0
          ? m.you_have_of_free_withdrawals_this_week({ freeWithdrawalsLeft: wallet.freeWithdrawalsLeft, freeWithdrawalsPerWeek: wallet.freeWithdrawalsPerWeek })
          : m.you_have_used_the_free_withdrawals_of({ freeWithdrawalsPerWeek: wallet.freeWithdrawalsPerWeek, withdrawalFeePercent: wallet.withdrawalFeePercent })}
      </p>
      <form
        className="flex flex-wrap items-start gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!error && amountCents > 0) setConfirming(true)
        }}
      >
        <div className="min-w-48 flex-1">
          <TextField
            label={m.amount_r()}
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            error={error}
            hint={m.minimum_available({ minWithdrawalCents: cents(wallet.minWithdrawalCents), availableCents: cents(wallet.availableCents) })}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,.]/g, ''))}
          />
        </div>
        <Button type="submit" className="mt-7" disabled={Boolean(error) || amountCents <= 0}>
          {m.continue_text()}
        </Button>
      </form>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={m.confirm_withdrawal()}
        description={m.it_goes_to_your_pix_key({ pixKey: wallet.pixKey })}
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setConfirming(false)}>
              {m.back()}
            </Button>
            <Button size="md" disabled={!preview.data} loading={request.isPending} onClick={confirm}>
              {m.confirm_withdrawal()}
            </Button>
          </>
        }
      >
        {preview.isPending ? (
          <Skeleton className="h-20" />
        ) : preview.isError ? (
          <p className="text-sm text-error">{errorMessage(preview.error)}</p>
        ) : (
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{m.amount()}</dt>
              <dd>{cents(preview.data.amountCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">
                {m.fee_3()} {preview.data.feeCents > 0 ? `(${wallet.withdrawalFeePercent}%)` : m.free_withdrawal()}
              </dt>
              <dd>- {cents(preview.data.feeCents)}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <dt>{m.you_receive()}</dt>
              <dd>{cents(preview.data.netCents)}</dd>
            </div>
          </dl>
        )}
        {request.isError && <p className="mt-3 text-sm text-error">{errorMessage(request.error)}</p>}
      </Dialog>
    </Card>
  )
}

function Statement({ wallet }: { wallet: WalletSummary }) {
  const now = Date.now()
  return (
    <>
      {wallet.payouts.length > 0 && (
        <section className="space-y-3">
          <SectionHeader title={m.withdrawals_and_payouts()} />
          <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
            {wallet.payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="flex-1">
                  <span className="block font-medium">{p.kind === 'auto' ? m.wednesday_payout() : m.withdrawal()}</span>
                  <span className="text-muted">
                    {fmt.dateTime(p.createdAt)}
                    {p.feeCents > 0 && m.fee_2({ feeCents: cents(p.feeCents, p.currency) })}
                    {p.failureReason && ` · ${p.failureReason}`}
                  </span>
                </span>
                <Badge tone={payoutStatus[p.status].tone}>{payoutStatus[p.status].label}</Badge>
                <span className="w-24 text-right font-semibold">{cents(p.netCents, p.currency)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-3">
        <SectionHeader title={m.statement()} />
        {wallet.entries.length === 0 ? (
          <p className="flex items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border p-6 text-sm text-muted">
            <Wallet className="size-4" /> {m.your_earnings_appear_here_when_you_complete()}
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
            {wallet.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 p-4 text-sm">
                <span className="flex-1">
                  <span className="block font-medium">
                    {e.kind === 'payout' && e.currency !== 'BRL' ? m.wednesday_payout() : entryLabel[e.kind]}
                  </span>
                  <span className="text-muted">
                    {e.note && e.note !== entryLabel[e.kind] && `${e.note} · `}
                    {fmt.dateTime(e.createdAt)}
                    {new Date(e.availableAt).getTime() > now && m.released_on({ availableAt: fmt.date(e.availableAt) })}
                  </span>
                </span>
                <span className={e.amountCents < 0 ? 'font-semibold' : 'font-semibold text-success'}>
                  {e.amountCents > 0 ? '+ ' : '- '}
                  {cents(Math.abs(e.amountCents), e.currency)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
