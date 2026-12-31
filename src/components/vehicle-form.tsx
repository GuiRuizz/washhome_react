import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useMemo, useState, type FormEvent } from 'react'
import { errorMessage } from '~/lib/api'
import { masks, validate, validators } from '~/lib/format'
import { VEHICLE_TYPES, vehicleTypeInfo, type Vehicle, type VehicleType } from '~/lib/models'
import { countriesQuery, fipeBrandsQuery, fipeModelsQuery, useSaveVehicle } from '~/lib/queries'
import { ColorSelect } from './color-select'
import { useToast } from './providers'
import { paintFor } from './service-car/paint'
import { Autocomplete, Button, Chip, Field, Switch, TextField } from './ui'
import { m } from '~/paraglide/messages'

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

  // Other countries write plates in their own ways.
  const abroad = (useQuery(countriesQuery).data?.length ?? 1) > 1
  const maskPlate = abroad ? (v: string) => v.toUpperCase().slice(0, 12) : masks.plate

  const set = (field: keyof typeof values, mask?: (v: string) => string) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: mask ? mask(e.target.value) : e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(values, {
      brand: validators.required(m.brand_2()),
      model: validators.required(m.model()),
      color: validators.required(m.color_2()),
      plate: abroad ? validators.required(m.plate()) : validators.plate,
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
        plate: maskPlate(values.plate),
        type,
        isPrimary,
      },
      {
        onSuccess: () => {
          toast(vehicle ? m.vehicle_updated() : m.vehicle_registered(), 'success')
          navigate({ to: returnTo })
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="max-w-xl space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Autocomplete
          label={m.brand()}
          placeholder="Honda"
          value={values.brand}
          onValueChange={(brand) => setValues((v) => ({ ...v, brand }))}
          suggestions={brandNames}
          loading={brands.isFetching}
          error={errors.brand}
        />
        <Autocomplete
          label={m.model_2()}
          placeholder={brandCode ? m.start_typing_the_model() : 'Civic'}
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
          label={m.plate()}
          placeholder={m.abc_1234_or_abc1d23()}
          value={values.plate}
          onChange={set('plate', maskPlate)}
          error={errors.plate}
          autoCapitalize="characters"
        />
      </div>

      <Field label={m.vehicle_type()} hint={m.the_type_sets_the_price_multiplier_of()}>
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
          <span className="block font-medium">{m.main_vehicle()}</span>
          <span className="text-sm text-muted">{m.selected_by_default_in_new_orders()}</span>
        </span>
        <Switch checked={isPrimary} onChange={setIsPrimary} label={m.main_vehicle()} />
      </label>

      {save.isError && <p className="text-sm text-error">{errorMessage(save.error)}</p>}

      <Button type="submit" block loading={save.isPending}>
        {vehicle ? m.save_changes() : m.register_vehicle()}
      </Button>
    </form>
  )
}
