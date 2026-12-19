import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Plus, TicketPercent } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, Switch, TextField, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import type { Coupon } from '~/lib/models'
import { adminCouponsQuery, useCreateCoupon, useSetCouponActive } from '~/lib/queries'

export const Route = createFileRoute('/_app/admin_/coupons')({
  head: () => ({ meta: [{ title: 'Cupons · Wash Home' }] }),
  component: CouponsPage,
})

function CouponsPage() {
  const coupons = useQuery(adminCouponsQuery)
  const [creating, setCreating] = useState(false)

  return (
    <div>
      <PageHeader
        title="Cupons"
        subtitle="Desconto percentual no agendamento. Cada cliente usa um cupom uma vez; pedido cancelado devolve o uso."
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            <span className="hidden sm:inline">Novo cupom</span>
          </Button>
        }
      />
      {coupons.isPending ? (
        <Skeleton className="h-96" />
      ) : coupons.isError ? (
        <ErrorState message={errorMessage(coupons.error)} onRetry={() => coupons.refetch()} />
      ) : coupons.data.length === 0 ? (
        <EmptyState icon={<TicketPercent />} title="Nenhum cupom" />
      ) : (
        <Card className="!p-0">
          <ul className="divide-y divide-border">
            {coupons.data.map((c) => (
              <CouponRow key={c.id} coupon={c} />
            ))}
          </ul>
        </Card>
      )}
      {creating && <CouponDialog onClose={() => setCreating(false)} />}
    </div>
  )
}

function CouponRow({ coupon: c }: { coupon: Coupon }) {
  const toast = useToast()
  const setActive = useSetCouponActive()
  const expired = c.expiresAt !== null && new Date(c.expiresAt) < new Date()
  const exhausted = c.maxUses > 0 && c.usedCount >= c.maxUses

  return (
    <li className="flex items-center gap-4 p-4 sm:p-5">
      <div className="min-w-0 flex-1">
        <p className={cx('font-semibold', !c.active && 'text-muted')}>
          {c.code} · {c.percent}%
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {c.usedCount} {c.maxUses > 0 ? `de ${c.maxUses}` : ''} usos
          {c.expiresAt ? ` · válido até ${fmt.date(c.expiresAt)}` : ' · sem validade'}
        </p>
      </div>
      {expired && <Badge tone="neutral">Expirado</Badge>}
      {exhausted && <Badge tone="neutral">Esgotado</Badge>}
      <Switch
        checked={c.active}
        label={`Cupom ${c.code} ativo`}
        onChange={(active) =>
          !setActive.isPending &&
          setActive.mutate(
            { id: c.id, active },
            {
              onSuccess: () => toast(`${c.code} ${active ? 'ativado' : 'desativado'}`, 'success'),
              onError: (e) => toast(errorMessage(e), 'error'),
            },
          )
        }
      />
    </li>
  )
}

function CouponDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateCoupon()
  const toast = useToast()
  const [code, setCode] = useState('')
  const [percent, setPercent] = useState('')
  const [maxUses, setMaxUses] = useState('')
  const [expires, setExpires] = useState('')
  const pct = Number(percent)
  const valid = code.length >= 3 && pct >= 1 && pct <= 100

  const submit = () =>
    create.mutate(
      {
        code,
        percent: pct,
        maxUses: Number(maxUses) || 0,
        // End of the chosen day, in the admin's timezone.
        expiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null,
      },
      {
        onSuccess: (c) => {
          toast(`Cupom ${c.code} criado`, 'success')
          onClose()
        },
      },
    )

  return (
    <Dialog
      open
      onClose={onClose}
      title="Novo cupom"
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="md" loading={create.isPending} disabled={!valid} onClick={submit}>
            Criar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField
          label="Código"
          hint="Letras e números, sem espaços."
          value={code}
          maxLength={40}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
          autoFocus
        />
        <TextField
          label="Desconto (%)"
          inputMode="numeric"
          value={percent}
          maxLength={3}
          onChange={(e) => setPercent(e.target.value.replace(/\D/g, ''))}
        />
        <TextField
          label="Limite de usos"
          hint="Total entre todos os clientes. Vazio = sem limite."
          inputMode="numeric"
          value={maxUses}
          onChange={(e) => setMaxUses(e.target.value.replace(/\D/g, ''))}
        />
        <TextField label="Válido até" hint="Vazio = sem validade." type="date" value={expires} onChange={(e) => setExpires(e.target.value)} />
        {create.isError && (
          <p role="alert" className="text-sm text-error">
            {errorMessage(create.error)}
          </p>
        )}
      </div>
    </Dialog>
  )
}
