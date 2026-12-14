import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Building2, Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { TableCard, td, th } from '~/components/store/panel'
import { Badge, Button, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, Switch, TextField, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { masks, validators } from '~/lib/format'
import { adminSellersQuery, useCreateSponsor, useUpdateSeller, type Seller } from '~/lib/store'

export const Route = createFileRoute('/_app/admin_/store/sellers')({
  head: () => ({ meta: [{ title: 'Parceiros · Loja' }] }),
  component: SellersPage,
})

function SellersPage() {
  const sellers = useQuery(adminSellersQuery)
  const [editing, setEditing] = useState<Seller | 'new'>()

  return (
    <div>
      <PageHeader
        title="Parceiros"
        subtitle="Vendedores da loja: a Wash Home e os patrocinadores com painel próprio."
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            <span className="hidden sm:inline">Novo parceiro</span>
          </Button>
        }
      />
      {sellers.isPending ? (
        <Skeleton className="h-64" />
      ) : sellers.isError ? (
        <ErrorState message={errorMessage(sellers.error)} onRetry={() => sellers.refetch()} />
      ) : sellers.data.length === 0 ? (
        <EmptyState icon={<Building2 />} title="Nenhum parceiro" />
      ) : (
        <TableCard>
          <thead>
            <tr className="border-b border-border">
              <th className={th}>Vendedor</th>
              <th className={th}>Acesso ao painel</th>
              <th className={cx(th, 'text-right')}>Comissão</th>
              <th className={cx(th, 'text-right')}>Produtos</th>
              <th className={th}>Situação</th>
              <th className={th}>
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sellers.data.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-b-0">
                <td className={td}>
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-xs text-muted">
                    {s.kind === 'platform' ? 'Loja oficial' : `Patrocinador${s.plan ? ` · plano ${s.plan}` : ''}`}
                  </p>
                </td>
                <td className={cx(td, 'text-muted')}>
                  {s.members?.length ? s.members.map((m) => <p key={m.id}>{m.email}</p>) : '-'}
                </td>
                <td className={cx(td, 'text-right tabular-nums')}>{s.kind === 'platform' ? '-' : `${s.commissionPercent.toLocaleString('pt-BR')}%`}</td>
                <td className={cx(td, 'text-right tabular-nums')}>
                  <Link to="/admin/store/products" className="hover:underline">
                    {s.productCount}
                  </Link>
                </td>
                <td className={td}>
                  <Badge tone={s.status === 'active' ? 'success' : 'error'}>{s.status === 'active' ? 'Ativo' : 'Suspenso'}</Badge>
                </td>
                <td className={cx(td, 'text-right')}>
                  <Button variant="ghost" size="sm" aria-label={`Editar ${s.name}`} icon={<Pencil className="size-4" />} onClick={() => setEditing(s)} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableCard>
      )}
      {editing && <SellerDialog seller={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

function SellerDialog({ seller, onClose }: { seller?: Seller; onClose: () => void }) {
  const create = useCreateSponsor()
  const update = useUpdateSeller()
  const toast = useToast()
  const [f, setF] = useState({
    name: seller?.name ?? '',
    email: seller?.email ?? '',
    phone: seller?.phone ?? '',
    document: seller?.document ?? '',
    commission: String(seller?.commissionPercent ?? 10).replace('.', ','),
    plan: seller?.plan ?? '',
    active: (seller?.status ?? 'active') === 'active',
    ownerName: '',
    ownerEmail: '',
    ownerPassword: '',
  })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof f, string>>>({})
  const set = (k: keyof typeof f, v: string | boolean) => {
    setF((x) => ({ ...x, [k]: v }))
    setErrors((e) => ({ ...e, [k]: undefined }))
  }
  const platform = seller?.kind === 'platform'
  const pending = create.isPending || update.isPending
  const error = create.error ?? update.error

  const submit = () => {
    const commission = Number(f.commission.replace(',', '.'))
    const errs: typeof errors = {}
    if (f.name.trim().length < 2) errs.name = 'Informe o nome'
    if (f.email && validators.email(f.email)) errs.email = validators.email(f.email)
    if (!platform && (!Number.isFinite(commission) || commission < 0 || commission > 100)) errs.commission = 'Entre 0 e 100'
    if (!seller) {
      if (f.ownerName.trim().length < 2) errs.ownerName = 'Informe o nome'
      const emailErr = validators.email(f.ownerEmail)
      if (emailErr) errs.ownerEmail = emailErr
      if (f.ownerPassword.length < 6) errs.ownerPassword = 'Mínimo de 6 caracteres'
    }
    setErrors(errs)
    if (Object.keys(errs).length) return

    const base = {
      name: f.name.trim(),
      email: f.email.trim(),
      phone: f.phone,
      document: f.document.trim(),
      plan: f.plan.trim(),
      ...(platform ? {} : { commissionPercent: commission }),
    }
    const opts = {
      onSuccess: () => {
        toast(seller ? 'Parceiro salvo' : 'Parceiro criado. Envie o acesso ao responsável.', 'success')
        onClose()
      },
    }
    if (seller) update.mutate({ id: seller.id, ...base, ...(platform ? {} : { status: f.active ? 'active' : 'suspended' }) }, opts)
    else create.mutate({ ...base, ownerName: f.ownerName.trim(), ownerEmail: f.ownerEmail.trim(), ownerPassword: f.ownerPassword }, opts)
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={seller ? `Editar ${seller.name}` : 'Novo parceiro'}
      description={seller ? undefined : 'Cria o vendedor e a conta de acesso ao painel do parceiro.'}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="md" loading={pending} onClick={submit}>
            {seller ? 'Salvar' : 'Criar parceiro'}
          </Button>
        </>
      }
    >
      <div className="max-h-[60dvh] space-y-4 overflow-y-auto pr-1">
        <TextField label="Nome da empresa" value={f.name} error={errors.name} maxLength={120} onChange={(e) => set('name', e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="E-mail comercial" type="email" value={f.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
          <TextField label="Telefone" inputMode="tel" value={f.phone} onChange={(e) => set('phone', masks.phone(e.target.value))} />
        </div>
        <TextField label="CNPJ ou CPF" value={f.document} maxLength={20} onChange={(e) => set('document', e.target.value)} />
        {!platform && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Comissão (%)" inputMode="decimal" value={f.commission} error={errors.commission} onChange={(e) => set('commission', e.target.value.replace(/[^\d,.]/g, ''))} />
            <TextField label="Plano" placeholder="Ex.: parceiro" value={f.plan} maxLength={40} onChange={(e) => set('plan', e.target.value)} />
          </div>
        )}
        {seller && !platform && (
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block font-medium">Parceiro ativo</span>
              <span className="text-sm text-muted">Suspenso, perde o acesso ao painel e os produtos saem da loja.</span>
            </span>
            <Switch label="Parceiro ativo" checked={f.active} onChange={(v) => set('active', v)} />
          </label>
        )}
        {!seller && (
          <fieldset className="space-y-4 border-t border-border pt-4">
            <legend className="sr-only">Conta do responsável</legend>
            <p className="font-semibold">Conta do responsável</p>
            <TextField label="Nome" value={f.ownerName} error={errors.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
            <TextField label="E-mail de acesso" type="email" value={f.ownerEmail} error={errors.ownerEmail} onChange={(e) => set('ownerEmail', e.target.value)} />
            <TextField label="Senha inicial" type="password" autoComplete="new-password" value={f.ownerPassword} error={errors.ownerPassword} onChange={(e) => set('ownerPassword', e.target.value)} />
          </fieldset>
        )}
        {error && (
          <p role="alert" className="text-sm text-error">
            {errorMessage(error)}
          </p>
        )}
      </div>
    </Dialog>
  )
}
