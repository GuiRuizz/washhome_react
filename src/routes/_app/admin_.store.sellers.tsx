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
import { decimal } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/sellers')({
  head: () => ({ meta: [{ title: m.partners_store() }] }),
  component: SellersPage,
})

function SellersPage() {
  const sellers = useQuery(adminSellersQuery)
  const [editing, setEditing] = useState<Seller | 'new'>()

  return (
    <div>
      <PageHeader
        title={m.partners()}
        subtitle={m.sellers_of_the_store_wash_home_and()}
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            <span className="hidden sm:inline">{m.new_partner()}</span>
          </Button>
        }
      />
      {sellers.isPending ? (
        <Skeleton className="h-64" />
      ) : sellers.isError ? (
        <ErrorState message={errorMessage(sellers.error)} onRetry={() => sellers.refetch()} />
      ) : sellers.data.length === 0 ? (
        <EmptyState icon={<Building2 />} title={m.no_partners()} />
      ) : (
        <TableCard>
          <thead>
            <tr className="border-b border-border">
              <th className={th}>{m.seller()}</th>
              <th className={th}>{m.panel_access()}</th>
              <th className={cx(th, 'text-right')}>{m.commission_2()}</th>
              <th className={cx(th, 'text-right')}>{m.products()}</th>
              <th className={th}>{m.status()}</th>
              <th className={th}>
                <span className="sr-only">{m.actions()}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sellers.data.map((s) => (
              <tr key={s.id} className="border-b border-border last:border-b-0">
                <td className={td}>
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-xs text-muted">
                    {s.kind === 'platform' ? m.official_store() : m.sponsor({ value: s.plan ? m.plan({ plan: s.plan }) : '' })}
                  </p>
                </td>
                <td className={cx(td, 'text-muted')}>
                  {s.members?.length ? s.members.map((m) => <p key={m.id}>{m.email}</p>) : '-'}
                </td>
                <td className={cx(td, 'text-right tabular-nums')}>{s.kind === 'platform' ? '-' : `${decimal.format(s.commissionPercent)}%`}</td>
                <td className={cx(td, 'text-right tabular-nums')}>
                  <Link to="/admin/store/products" className="hover:underline">
                    {s.productCount}
                  </Link>
                </td>
                <td className={td}>
                  <Badge tone={s.status === 'active' ? 'success' : 'error'}>{s.status === 'active' ? m.active() : m.suspended()}</Badge>
                </td>
                <td className={cx(td, 'text-right')}>
                  <Button variant="ghost" size="sm" aria-label={m.edit_2({ name: s.name })} icon={<Pencil className="size-4" />} onClick={() => setEditing(s)} />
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
    if (f.name.trim().length < 2) errs.name = m.enter_the_name()
    if (f.email && validators.email(f.email)) errs.email = validators.email(f.email)
    if (!platform && (!Number.isFinite(commission) || commission < 0 || commission > 100)) errs.commission = 'Entre 0 e 100'
    if (!seller) {
      if (f.ownerName.trim().length < 2) errs.ownerName = m.enter_the_name()
      const emailErr = validators.email(f.ownerEmail)
      if (emailErr) errs.ownerEmail = emailErr
      if (f.ownerPassword.length < 6) errs.ownerPassword = m.at_least_6_characters()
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
        toast(seller ? m.partner_saved() : m.partner_created_send_the_access_to_the(), 'success')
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
      title={seller ? m.edit_2({ name: seller.name }) : m.new_partner()}
      description={seller ? undefined : m.creates_the_seller_and_the_account_that()}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button size="md" loading={pending} onClick={submit}>
            {seller ? m.save() : m.create_partner()}
          </Button>
        </>
      }
    >
      <div className="max-h-[60dvh] space-y-4 overflow-y-auto pr-1">
        <TextField label={m.company_name()} value={f.name} error={errors.name} maxLength={120} onChange={(e) => set('name', e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={m.business_e_mail()} type="email" value={f.email} error={errors.email} onChange={(e) => set('email', e.target.value)} />
          <TextField label={m.phone_2()} inputMode="tel" value={f.phone} onChange={(e) => set('phone', masks.phone(e.target.value))} />
        </div>
        <TextField label={m.cnpj_or_cpf()} value={f.document} maxLength={20} onChange={(e) => set('document', e.target.value)} />
        {!platform && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label={m.commission_3()} inputMode="decimal" value={f.commission} error={errors.commission} onChange={(e) => set('commission', e.target.value.replace(/[^\d,.]/g, ''))} />
            <TextField label={m.plan_2()} placeholder={m.e_g_partner()} value={f.plan} maxLength={40} onChange={(e) => set('plan', e.target.value)} />
          </div>
        )}
        {seller && !platform && (
          <label className="flex items-center justify-between gap-4">
            <span>
              <span className="block font-medium">{m.partner_active()}</span>
              <span className="text-sm text-muted">{m.when_suspended_it_loses_access_to_the()}</span>
            </span>
            <Switch label={m.partner_active()} checked={f.active} onChange={(v) => set('active', v)} />
          </label>
        )}
        {!seller && (
          <fieldset className="space-y-4 border-t border-border pt-4">
            <legend className="sr-only">{m.account_of_the_person_in_charge()}</legend>
            <p className="font-semibold">{m.account_of_the_person_in_charge()}</p>
            <TextField label={m.name()} value={f.ownerName} error={errors.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
            <TextField label={m.access_e_mail()} type="email" value={f.ownerEmail} error={errors.ownerEmail} onChange={(e) => set('ownerEmail', e.target.value)} />
            <TextField label={m.initial_password()} type="password" autoComplete="new-password" value={f.ownerPassword} error={errors.ownerPassword} onChange={(e) => set('ownerPassword', e.target.value)} />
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
