import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { geocode } from '~/components/address-form'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Chip, ErrorState, LoadingState, PageHeader, TextField } from '~/components/ui'
import { ApiError, errorMessage } from '~/lib/api'
import { FeatureUnavailable, useFeature } from '~/lib/features'
import { masks } from '~/lib/format'
import {
  SHOP_DAYS,
  detailShopStatusLabel,
  formatCnae,
  formatCnpj,
  shopHoursLabel,
  type DetailShopInput,
} from '~/lib/models'
import { lookupCep, myDetailShopQuery, useSaveDetailShop, useSaveDetailShopSettings } from '~/lib/queries'

export const Route = createFileRoute('/_app/washer/shop')({
  head: () => ({ meta: [{ title: 'Minha loja de detail · Wash Home' }] }),
  component: ShopPage,
})

const EMPTY: DetailShopInput = {
  cnpj: '',
  brandName: '',
  street: '',
  number: '',
  district: '',
  city: '',
  state: '',
  zip: '',
  openDays: '123456',
  opensAt: '08:00',
  closesAt: '18:00',
  drivers: 1,
  services: [],
}
const tone = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
} as const

function ShopPage() {
  const detailOn = useFeature('detail')
  const toast = useToast()
  const shop = useQuery(myDetailShopQuery)
  const save = useSaveDetailShop()
  const saveSettings = useSaveDetailShopSettings()
  const [form, setForm] = useState(EMPTY)
  const [newService, setNewService] = useState('')
  const [error, setError] = useState<string>()
  const missing = shop.error instanceof ApiError && shop.error.status === 404

  useEffect(() => {
    if (shop.data) setForm({ ...shop.data, cnpj: formatCnpj(shop.data.cnpj), services: shop.data.services ?? [] })
  }, [shop.data])

  if (!detailOn) return <FeatureUnavailable home="/washer" />
  if (shop.isPending) return <LoadingState />
  if (shop.isError && !missing) return <ErrorState message={errorMessage(shop.error)} onRetry={() => shop.refetch()} />

  const set = (key: keyof DetailShopInput) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))
  const locked = shop.data?.status === 'approved'

  const hoursFields = (
    <>
      <p className="font-semibold">Quando a loja busca carros</p>
      <div className="flex flex-wrap gap-2">
        {SHOP_DAYS.map(([d, label]) => (
          <Chip
            key={d}
            selected={form.openDays.includes(d)}
            onClick={() =>
              setForm((f) => ({
                ...f,
                openDays: SHOP_DAYS.map(([x]) => x)
                  .filter((x) => (x === d ? !f.openDays.includes(d) : f.openDays.includes(x)))
                  .join(''),
              }))
            }
          >
            {label}
          </Chip>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Das" type="time" value={form.opensAt} onChange={set('opensAt')} />
        <TextField label="Até" type="time" value={form.closesAt} onChange={set('closesAt')} />
      </div>
      <TextField
        label="Motoristas"
        type="number"
        min={1}
        max={20}
        value={String(form.drivers)}
        onChange={(e) => setForm((f) => ({ ...f, drivers: Number(e.target.value) || 1 }))}
        hint="Quantos carros a loja busca ao mesmo tempo. Cada busca ocupa um motorista por 2 horas."
      />
      <p className="font-semibold">Serviços que a loja faz</p>
      <p className="-mt-2 text-sm text-muted">O cliente escolhe desta lista. O preço vem no seu orçamento.</p>
      {form.services.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {form.services.map((name) => (
            <Chip
              key={name}
              selected
              onClick={() => setForm((f) => ({ ...f, services: f.services.filter((x) => x !== name) }))}
            >
              {name} <X className="size-3.5" />
            </Chip>
          ))}
        </div>
      )}
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <TextField
            placeholder="Ex.: Vitrificação de pintura"
            maxLength={60}
            value={newService}
            onChange={(e) => setNewService(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addService())}
          />
        </div>
        <Button variant="secondary" className="!h-14" onClick={addService}>
          Adicionar
        </Button>
      </div>
    </>
  )

  function addService() {
    const name = newService.trim()
    if (name.length < 2) return
    setForm((f) =>
      f.services.some((x) => x.toLowerCase() === name.toLowerCase()) ? f : { ...f, services: [...f.services, name] },
    )
    setNewService('')
  }

  const saveSettingsNow = () => {
    setError(undefined)
    const { openDays, opensAt, closesAt, drivers, services } = form
    saveSettings.mutate(
      { openDays, opensAt, closesAt, drivers, services },
      { onSuccess: () => toast('Loja atualizada', 'success'), onError: (e) => setError(errorMessage(e)) },
    )
  }

  const fillCep = async () => {
    if (form.zip.replace(/\D/g, '').length !== 8) return
    try {
      const info = await lookupCep(form.zip)
      setForm((f) => ({
        ...f,
        street: info.street || f.street,
        district: info.district || f.district,
        city: info.city || f.city,
        state: info.state || f.state,
      }))
    } catch {
      // The Washer can still type the address.
    }
  }

  const submit = async () => {
    setError(undefined)
    const at = await geocode(`${form.street}, ${form.number}, ${form.city}, ${form.state}`)
    save.mutate(
      {
        ...form,
        cnpj: form.cnpj.replace(/\D/g, ''),
        state: form.state.toUpperCase(),
        ...(at ?? {}),
      },
      {
        onSuccess: () => toast('Loja enviada para análise', 'success'),
        onError: (e) => setError(errorMessage(e)),
      },
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader
        title="Minha loja de detail"
        subtitle="Com uma loja aprovada você recebe pedidos de detail: busca o carro, faz o serviço na loja e devolve."
        back="/washer"
      />

      {shop.data && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold">{shop.data.brandName}</p>
            <Badge tone={tone[shop.data.status]}>{detailShopStatusLabel[shop.data.status]}</Badge>
          </div>
          <p className="text-sm text-muted">
            {shop.data.legalName} · CNAE {formatCnae(shop.data.cnae)}
          </p>
          <p className="text-sm text-muted">Busca carros: {shopHoursLabel(shop.data)}</p>
          {shop.data.status === 'pending' && (
            <p className="text-sm">O CNPJ está ativo. Falta a aprovação da equipe Wash Home.</p>
          )}
          {shop.data.status === 'rejected' && (
            <p className="text-sm text-error">Recusada: {shop.data.rejectReason}. Corrija e envie de novo.</p>
          )}
          {locked && (
            <p className="text-sm text-muted">
              Para mudar os outros dados de uma loja aprovada, fale com o suporte. Horário, motoristas e serviços você
              muda abaixo.
            </p>
          )}
        </Card>
      )}

      {locked && (
        <Card className="space-y-4">
          {hoursFields}
          <p className="text-xs text-muted">Pedidos já feitos mantêm o horário e os serviços combinados.</p>
          {error && <p className="text-sm text-error">{error}</p>}
          <Button block loading={saveSettings.isPending} onClick={saveSettingsNow}>
            Salvar
          </Button>
        </Card>
      )}

      {!locked && (
        <Card className="space-y-4">
          <p className="text-sm text-muted">
            O CNPJ precisa estar ativo na Receita, ter o CNAE de serviços de lavagem e polimento de veículos e ser de
            uma marca sua.
          </p>
          <TextField label="CNPJ" inputMode="numeric" value={form.cnpj} onChange={set('cnpj')} />
          <TextField label="Nome da marca" value={form.brandName} onChange={set('brandName')} />
          <TextField
            label="CEP da loja"
            inputMode="numeric"
            value={form.zip}
            onChange={(e) => setForm((f) => ({ ...f, zip: masks.cep(e.target.value) }))}
            onBlur={fillCep}
          />
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <TextField label="Rua" value={form.street} onChange={set('street')} />
            <TextField label="Número" value={form.number} onChange={set('number')} />
          </div>
          <TextField label="Bairro" value={form.district} onChange={set('district')} />
          <div className="grid grid-cols-[1fr_90px] gap-3">
            <TextField label="Cidade" value={form.city} onChange={set('city')} />
            <TextField label="UF" maxLength={2} value={form.state} onChange={set('state')} />
          </div>
          {hoursFields}
          {error && <p className="text-sm text-error">{error}</p>}
          <Button block loading={save.isPending} onClick={submit}>
            {shop.data ? 'Enviar de novo' : 'Enviar para análise'}
          </Button>
        </Card>
      )}
    </div>
  )
}
