import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useMemo, useState, type FormEvent } from 'react'
import { errorMessage } from '~/lib/api'
import { masks, validate, validators } from '~/lib/format'
import { VEHICLE_TYPES, vehicleTypeInfo, type Vehicle, type VehicleType } from '~/lib/models'
import { fipeBrandsQuery, fipeModelsQuery, useSaveVehicle } from '~/lib/queries'
import { ColorSelect } from './color-select'
import { useToast } from './providers'
import { paintFor } from './service-car/paint'
import { Autocomplete, Button, Chip, Field, Switch, TextField } from './ui'

export function VehicleForm({ vehicle, returnTo = '/vehicles' }: { vehicle?: Vehicle; returnTo?: string }) {
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveVehicle()
  const [values, setValues] = useState({
    brand: vehicle?.brand ?? '',
    model: vehicle?.model ?? '',
    color: vehicle?.color ?? '',
    colorHex: vehicle?.colorHex || paintFor(vehicle?.color),
    plate: vehicle?.plate ?? '',
  })
  const [type, setType] = useState<VehicleType>(vehicle?.type ?? 'hatch')
  const [isPrimary, setIsPrimary] = useState(vehicle?.isPrimary ?? false)
  const [errors, setErrors] = useState<Partial<typeof values>>({})

  // Suggestions only: brand and model stay free text if FIPE is down or lacks the car.
  const brands = useQuery(fipeBrandsQuery)
  const brandCode = brands.data?.find((b) => b.name.toLowerCase() === values.brand.trim().toLowerCase())?.code
  const models = useQuery({ ...fipeModelsQuery(brandCode ?? ''), enabled: Boolean(brandCode) })
  const brandNames = useMemo(() => brands.data?.map((b) => b.name) ?? [], [brands.data])

  const set = (field: keyof typeof values, mask?: (v: string) => string) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: mask ? mask(e.target.value) : e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(values, {
      brand: validators.required('marca'),
      model: validators.required('modelo'),
      color: validators.required('cor'),
      plate: validators.plate,
    })
    setErrors(found)
    if (Object.keys(found).length) return
    save.mutate(
      {
        id: vehicle?.id,
        brand: values.brand.trim(),
        model: values.model.trim(),
        color: values.color.trim(),
        colorHex: values.colorHex,
        plate: masks.plate(values.plate),
        type,
        isPrimary,
      },
      {
        onSuccess: () => {
          toast(vehicle ? 'Veículo atualizado' : 'Veículo cadastrado', 'success')
          navigate({ to: returnTo })
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Autocomplete
          label="Marca"
          placeholder="Honda"
          value={values.brand}
          onValueChange={(brand) => setValues((v) => ({ ...v, brand }))}
          suggestions={brandNames}
          loading={brands.isFetching}
          error={errors.brand}
        />
        <Autocomplete
          label="Modelo"
          placeholder={brandCode ? 'Comece a digitar o modelo' : 'Civic'}
          value={values.model}
          onValueChange={(model) => setValues((v) => ({ ...v, model }))}
          suggestions={models.data ?? []}
          loading={models.isFetching}
          error={errors.model}
        />
        <ColorSelect
          value={{ name: values.color, hex: values.colorHex }}
          onChange={({ name, hex }) => setValues((v) => ({ ...v, color: name, colorHex: hex }))}
          error={errors.color}
        />
        <TextField
          label="Placa"
          placeholder="ABC-1234 ou ABC1D23"
          value={values.plate}
          onChange={set('plate', masks.plate)}
          error={errors.plate}
          autoCapitalize="characters"
        />
      </div>

      <Field label="Tipo do veículo" hint="O tipo define o multiplicador de preço do serviço.">
        <div className="flex flex-wrap gap-2">
          {VEHICLE_TYPES.map((t) => (
            <Chip key={t} selected={t === type} onClick={() => setType(t)}>
              {vehicleTypeInfo[t].label}
            </Chip>
          ))}
        </div>
      </Field>

      <label className="flex items-center justify-between gap-4 shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
        <span>
          <span className="block font-medium">Veículo principal</span>
          <span className="text-sm text-muted">Selecionado por padrão nos novos pedidos.</span>
        </span>
        <Switch checked={isPrimary} onChange={setIsPrimary} label="Veículo principal" />
      </label>

      {save.isError && <p className="text-sm text-error">{errorMessage(save.error)}</p>}

      <Button type="submit" block loading={save.isPending}>
        {vehicle ? 'Salvar alterações' : 'Cadastrar veículo'}
      </Button>
    </form>
  )
}
