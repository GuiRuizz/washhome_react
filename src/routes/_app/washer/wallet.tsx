import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ArrowDownToLine, KeyRound, Lock, Wallet } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { GoalsCard } from '~/components/goals'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Chip, Dialog, ErrorState, PageHeader, SectionHeader, Skeleton, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { pixKeyTypeLabel, type PayoutStatus, type PixKeyType, type WalletEntryKind, type WalletSummary } from '~/lib/models'
import { payoutPreviewQuery, useRequestPayout, useSetPixKey, walletQuery } from '~/lib/queries'
import { useFeature } from '~/lib/features'

export const Route = createFileRoute('/_app/washer/wallet')({
  head: () => ({ meta: [{ title: 'Carteira · Wash Home' }] }),
  component: WalletPage,
})

const cents = (value: number) => fmt.currency(value / 100)

const entryLabel: Record<WalletEntryKind, string> = {
  service_credit: 'Serviço concluído',
  payout: 'Saque Pix',
  payout_fee: 'Taxa de saque',
  payout_reversal: 'Saque devolvido',
  adjustment: 'Ajuste',
  goal_bonus: 'Bônus de meta',
}

const payoutStatus: Record<PayoutStatus, { label: string; tone: 'warning' | 'success' | 'error' }> = {
  pending: { label: 'Enviando', tone: 'warning' },
  sent: { label: 'Enviado', tone: 'success' },
  failed: { label: 'Falhou · valor devolvido', tone: 'error' },
}

function WalletPage() {
  const wallet = useQuery(walletQuery)
  const payoutsOn = useFeature('wallet_payouts')

  return (
    <div className="space-y-8">
      <PageHeader title="Carteira" subtitle="Seus ganhos e saques por Pix" back="/washer" />
      {wallet.isPending ? (
        <Skeleton className="h-64" />
      ) : wallet.isError ? (
        <ErrorState message={errorMessage(wallet.error)} onRetry={() => wallet.refetch()} />
      ) : (
        <>
          <GoalsCard />
          <PixKeyCard wallet={wallet.data} />
          {wallet.data.hasPixKey && (
            <>
              <Balances wallet={wallet.data} />
              {payoutsOn ? (
                <Withdraw wallet={wallet.data} />
              ) : (
                <Card>
                  <p className="font-semibold">Saques pausados</p>
                  <p className="mt-1 text-sm text-muted">
                    Os saques avulsos estão desativados no momento. O repasse automático continua na data acima.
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

function PixKeyCard({ wallet }: { wallet: WalletSummary }) {
  const [editing, setEditing] = useState(!wallet.hasPixKey)
  return (
    <Card className="space-y-4">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound className="size-4 text-primary dark:text-primary-light" /> Chave Pix
      </p>
      {!wallet.hasPixKey && (
        <p className="rounded-[var(--radius-control)] bg-warning/15 px-3 py-2.5 text-sm">
          Cadastre sua chave Pix para ficar disponível, aceitar serviços e receber seus ganhos.
        </p>
      )}
      {wallet.hasPixKey && !editing && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm">
            {wallet.pixKeyType && pixKeyTypeLabel[wallet.pixKeyType]} · <span className="font-medium">{wallet.pixKey}</span>
          </p>
          <Button variant="outline" size="md" onClick={() => setEditing(true)}>
            Trocar chave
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
  email: { placeholder: 'voce@exemplo.com', inputMode: 'email' },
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
          toast(replacing ? 'Chave Pix trocada.' : 'Chave Pix cadastrada. Agora você pode ficar disponível.')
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
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de chave">
        {(Object.keys(pixKeyTypeLabel) as PixKeyType[]).map((t) => (
          <Chip key={t} selected={t === keyType} onClick={() => setKeyType(t)}>
            {pixKeyTypeLabel[t]}
          </Chip>
        ))}
      </div>
      <TextField
        label="Chave"
        required
        maxLength={140}
        value={key}
        onChange={(e) => setKeyValue(e.target.value)}
        {...keyHints[keyType]}
      />
      <TextField
        label="Sua senha"
        type="password"
        required
        autoComplete="current-password"
        icon={<Lock />}
        hint="Pedimos a senha para proteger para onde vai o seu dinheiro."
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
            Cancelar
          </Button>
        )}
        <Button type="submit" size="md" loading={setKey.isPending && !confirming}>
          {replacing ? 'Trocar chave' : 'Cadastrar chave'}
        </Button>
      </div>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Trocar a chave Pix?"
        description="Os próximos repasses e saques irão para a nova chave. Saques já enviados não mudam."
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setConfirming(false)}>
              Voltar
            </Button>
            <Button size="md" loading={setKey.isPending} onClick={save}>
              Confirmar troca
            </Button>
          </>
        }
      >
        <p className="text-sm">
          Nova chave: <span className="font-medium">{pixKeyTypeLabel[keyType]} · {key}</span>
        </p>
      </Dialog>
    </form>
  )
}

function Balances({ wallet }: { wallet: WalletSummary }) {
  return (
    <section className="grid gap-3 sm:grid-cols-3">
      <Card>
        <p className="text-sm text-muted">Disponível para saque</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{cents(wallet.availableCents)}</p>
      </Card>
      <Card>
        <p className="text-sm text-muted">A liberar</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight">{cents(wallet.pendingCents)}</p>
        <p className="mt-1 text-xs text-muted">Cada serviço é liberado 7 dias após a conclusão.</p>
      </Card>
      <Card>
        <p className="text-sm text-muted">Repasse automático</p>
        <p className="mt-2 text-lg font-semibold tracking-tight capitalize">{fmt.date(wallet.nextAutoPayoutAt)}</p>
        <p className="mt-1 text-xs text-muted">Toda quarta, o disponível vai para sua chave Pix, sem taxa.</p>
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
        ? `O saque mínimo é de ${cents(wallet.minWithdrawalCents)}.`
        : amountCents > wallet.availableCents
          ? 'Valor maior que o disponível.'
          : undefined

  const confirm = () =>
    request.mutate(amountCents, {
      onSuccess: (p) => {
        toast(`Saque de ${cents(p.netCents)} solicitado para sua chave Pix.`)
        setConfirming(false)
        setAmount('')
      },
    })

  return (
    <Card className="space-y-4">
      <p className="flex items-center gap-2 font-semibold">
        <ArrowDownToLine className="size-4 text-primary dark:text-primary-light" /> Sacar agora
      </p>
      <p className="text-sm text-muted">
        {wallet.freeWithdrawalsLeft > 0
          ? `Você tem ${wallet.freeWithdrawalsLeft} de ${wallet.freeWithdrawalsPerWeek} saques grátis nesta semana (quarta a terça).`
          : `Você já usou os ${wallet.freeWithdrawalsPerWeek} saques grátis desta semana: os próximos têm taxa de ${wallet.withdrawalFeePercent}%. O repasse de quarta continua grátis.`}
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
            label="Valor (R$)"
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            error={error}
            hint={`Mínimo ${cents(wallet.minWithdrawalCents)} · disponível ${cents(wallet.availableCents)}`}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d,.]/g, ''))}
          />
        </div>
        <Button type="submit" className="mt-7" disabled={Boolean(error) || amountCents <= 0}>
          Continuar
        </Button>
      </form>
      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Confirmar saque"
        description={`Vai para sua chave Pix ${wallet.pixKey}.`}
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setConfirming(false)}>
              Voltar
            </Button>
            <Button size="md" disabled={!preview.data} loading={request.isPending} onClick={confirm}>
              Confirmar saque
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
              <dt className="text-muted">Valor</dt>
              <dd>{cents(preview.data.amountCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">
                Taxa {preview.data.feeCents > 0 ? `(${wallet.withdrawalFeePercent}%)` : '(saque grátis)'}
              </dt>
              <dd>- {cents(preview.data.feeCents)}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
              <dt>Você recebe</dt>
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
          <SectionHeader title="Saques e repasses" />
          <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
            {wallet.payouts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="flex-1">
                  <span className="block font-medium">{p.kind === 'auto' ? 'Repasse de quarta' : 'Saque'}</span>
                  <span className="text-muted">
                    {fmt.dateTime(p.createdAt)}
                    {p.feeCents > 0 && ` · taxa ${cents(p.feeCents)}`}
                    {p.failureReason && ` · ${p.failureReason}`}
                  </span>
                </span>
                <Badge tone={payoutStatus[p.status].tone}>{payoutStatus[p.status].label}</Badge>
                <span className="w-24 text-right font-semibold">{cents(p.netCents)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-3">
        <SectionHeader title="Extrato" />
        {wallet.entries.length === 0 ? (
          <p className="flex items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border p-6 text-sm text-muted">
            <Wallet className="size-4" /> Seus ganhos aparecem aqui quando você concluir um serviço.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
            {wallet.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 p-4 text-sm">
                <span className="flex-1">
                  <span className="block font-medium">{entryLabel[e.kind]}</span>
                  <span className="text-muted">
                    {e.note && e.note !== entryLabel[e.kind] && `${e.note} · `}
                    {fmt.dateTime(e.createdAt)}
                    {new Date(e.availableAt).getTime() > now && ` · libera em ${fmt.date(e.availableAt)}`}
                  </span>
                </span>
                <span className={e.amountCents < 0 ? 'font-semibold' : 'font-semibold text-success'}>
                  {e.amountCents > 0 ? '+ ' : '- '}
                  {cents(Math.abs(e.amountCents))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
