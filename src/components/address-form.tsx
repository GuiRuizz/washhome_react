import { useNavigate } from '@tanstack/react-router'
import { Briefcase, Building, House, LocateFixed, Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '~/lib/api'
import { masks, validate, validators } from '~/lib/format'
import { ADDRESS_KINDS, BASE_COUNTRY, addressKindLabel, type Address, type AddressKind, type Place } from '~/lib/models'
import { lookupCep, useSaveAddress } from '~/lib/queries'
import { CountrySelect } from './country'
import { DEFAULT_CENTER, PickerMap, type LatLng } from './map'
import { PlaceField } from './place-field'
import { useToast } from './providers'
import { Button, Chip, Field, Switch, TextArea, TextField } from './ui'
import { m } from '~/paraglide/messages'

const kindIcons = { home: <House />, work: <Briefcase />, other: <Building /> }

/** Best-effort geocoding (OpenStreetMap Nominatim) to center the map after a CEP lookup. */
export async function geocode(query: string, country = BASE_COUNTRY): Promise<LatLng | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=${country.toLowerCase()}&q=${encodeURIComponent(query)}`,
      { headers: { Accept: 'application/json' } },
    )
    const [hit] = (await res.json()) as Array<{ lat: string; lon: string }>
    return hit ? { lat: Number(hit.lat), lng: Number(hit.lon) } : null
  } catch {
    return null
  }
}

export function AddressForm({ address, returnTo = '/addresses' }: { address?: Address; returnTo?: string }) {
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveAddress()
  const [country, setCountry] = useState(address?.country ?? BASE_COUNTRY)
  const brazil = country === BASE_COUNTRY
  const [values, setValues] = useState({
    label: address?.label ?? '',
    zip: address?.zip ? (brazil ? masks.cep(address.zip) : address.zip) : '',
    street: address?.street ?? '',
    number: address?.number ?? '',
    complement: address?.complement ?? '',
    district: address?.district ?? '',
    city: address?.city ?? '',
    state: address?.state ?? '',
    notes: address?.notes ?? '',
  })
  const [kind, setKind] = useState<AddressKind>(address?.kind ?? 'home')
  const [hasWaterAndPower, setHasWaterAndPower] = useState(address?.hasWaterAndPower ?? false)
  const [position, setPosition] = useState<LatLng>(
    address ? { lat: address.lat, lng: address.lng } : DEFAULT_CENTER,
  )
  /** False while the pin is still where the form put it, not on this address. */
  const [placed, setPlaced] = useState(Boolean(address))
  const place = (at: LatLng) => (setPosition(at), setPlaced(true))
  const [errors, setErrors] = useState<Partial<typeof values>>({})
  const [cepLoading, setCepLoading] = useState(false)
  const [locating, setLocating] = useState(false)

  const set = (field: keyof typeof values, mask?: (v: string) => string) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: mask ? mask(e.target.value) : e.target.value }))

  const searchCep = async () => {
    const cepError = validators.cep(values.zip)
    setErrors((e) => ({ ...e, zip: cepError }))
    if (cepError) return
    setCepLoading(true)
    try {
      const info = await lookupCep(values.zip)
      setValues((v) => ({
        ...v,
        street: info.street || v.street,
        district: info.district || v.district,
        city: info.city || v.city,
        state: info.state || v.state,
      }))
      const found = await geocode(`${info.street}, ${info.city}, ${info.state}`)
      if (found) setPosition(found)
    } catch (e) {
      setErrors((prev) => ({ ...prev, zip: errorMessage(e, m.cep_postal_code_not_found()) }))
    } finally {
      setCepLoading(false)
    }
  }

  /** Abroad there is no CEP lookup: the typed address centers the map. */
  const findOnMap = async () => {
    setCepLoading(true)
    const found = await geocode([`${values.number} ${values.street}`, values.city, values.state, values.zip].filter((t) => t.trim()).join(', '), country)
    setCepLoading(false)
    if (found) place(found)
    else toast(m.address_not_found_on_the_map(), 'error')
    return found
  }

  /** A postal code fills the city and moves the map; a street address fills everything. */
  const fillPlace = (p: Place) => {
    setValues((v) => ({
      ...v,
      street: p.street || v.street,
      number: p.number || v.number,
      district: p.district || (p.street ? '' : v.district),
      city: p.city || v.city,
      state: p.state || v.state,
      zip: p.zip || v.zip,
    }))
    setErrors({})
    setPosition({ lat: p.lat, lng: p.lng })
    // The middle of a postal code is not the address yet.
    setPlaced(Boolean(p.street && p.number))
  }

  const changeCountry = (code: string) => {
    setCountry(code)
    setPlaced(false)
    setErrors({})
    setValues((v) => ({ ...v, zip: '', state: '' }))
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast(m.your_browser_does_not_allow_location_access(), 'error')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        place({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setLocating(false)
      },
      () => {
        toast(m.your_location_could_not_be_found(), 'error')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const found = validate(values, {
      label: validators.required(m.address_name()),
      zip: brazil ? validators.cep : validators.required(m.postal_code()),
      street: validators.required(m.street()),
      number: validators.required(m.number_text()),
      district: brazil ? validators.required(m.district()) : undefined,
      city: validators.required(m.city()),
      state: !brazil ? validators.required(m.state_or_region()) : (v) => (/^[A-Za-z]{2}$/.test(v.trim()) ? undefined : m.use_the_state_abbreviation_e_g_sp()),
    })
    setErrors(found)
    if (Object.keys(found).length) return
    // Abroad the pin would stay in São Paulo: find the address, or ask for the pin.
    const at = brazil || placed ? position : await findOnMap()
    if (!at) return
    save.mutate(
      {
        id: address?.id,
        label: values.label.trim(),
        kind,
        country,
        zip: brazil ? values.zip.replace(/\D/g, '') : values.zip.trim(),
        street: values.street.trim(),
        number: values.number.trim(),
        complement: values.complement.trim() || undefined,
        district: values.district.trim(),
        city: values.city.trim(),
        state: brazil ? values.state.trim().toUpperCase() : values.state.trim(),
        notes: values.notes.trim() || undefined,
        hasWaterAndPower,
        lat: at.lat,
        lng: at.lng,
      },
      {
        onSuccess: () => {
          toast(address ? m.address_updated() : m.address_saved(), 'success')
          navigate({ to: returnTo })
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-2" noValidate>
      <div className="space-y-4">
        <TextField
          label={m.address_name_2()}
          placeholder={m.home_office()}
          value={values.label}
          onChange={set('label')}
          error={errors.label}
        />
        <Field label={m.type_text()}>
          <div className="flex flex-wrap gap-2">
            {ADDRESS_KINDS.map((k) => (
              <Chip key={k} selected={k === kind} onClick={() => setKind(k)} icon={kindIcons[k]}>
                {addressKindLabel[k]}
              </Chip>
            ))}
          </div>
        </Field>
        <CountrySelect value={country} onChange={changeCountry} hint={m.the_country_sets_the_price_and_currency()} />
        {brazil ? (
          <TextField
            label="CEP"
            inputMode="numeric"
            placeholder="00000-000"
            maxLength={12}
            value={values.zip}
            onChange={set('zip', masks.cep)}
            onBlur={() => values.zip.replace(/\D/g, '').length === 8 && !values.street && searchCep()}
            error={errors.zip}
            trailing={
              <Button
                variant="ghost"
                size="sm"
                aria-label={m.find_cep()}
                loading={cepLoading}
                onClick={searchCep}
                icon={<Search className="size-4" />}
              />
            }
          />
        ) : (
          <PlaceField
            key={`zip-${country}`}
            kind="postal_code"
            country={country}
            label={m.postal_code()}
            maxLength={12}
            value={values.zip}
            onValueChange={(zip) => setValues((v) => ({ ...v, zip }))}
            onPlace={fillPlace}
            error={errors.zip}
          />
        )}
        <div className="grid grid-cols-[1fr_7rem] gap-4">
          {brazil ? (
            <TextField label={m.street_2()} value={values.street} onChange={set('street')} error={errors.street} />
          ) : (
            <PlaceField
              key={`street-${country}`}
              kind="address"
              country={country}
              near={values.city}
              label={m.street_2()}
              value={values.street}
              onValueChange={(street) => setValues((v) => ({ ...v, street }))}
              onPlace={fillPlace}
              error={errors.street}
            />
          )}
          <TextField label={m.number_text_2()} value={values.number} onChange={set('number')} error={errors.number} />
        </div>
        <TextField label={m.complement_optional()} value={values.complement} onChange={set('complement')} />
        <TextField label={brazil ? m.district_2() : m.district_optional()} value={values.district} onChange={set('district')} error={errors.district} />
        <div className="grid gap-4" style={{ gridTemplateColumns: brazil ? '1fr 6rem' : '1fr 1fr' }}>
          <TextField label={m.city_2()} value={values.city} onChange={set('city')} error={errors.city} />
          <TextField
            label={brazil ? 'UF' : m.state_or_region()}
            maxLength={brazil ? 2 : 60}
            value={values.state}
            onChange={set('state', brazil ? (v) => v.toUpperCase() : undefined)}
            error={errors.state}
          />
        </div>
      </div>

      <div className="space-y-4">
        <Field label={m.location_on_the_map()} hint={m.click_the_map_or_drag_the_pin()}>
          <PickerMap value={position} onChange={place} height={300} />
        </Field>
        <Button
          variant="secondary"
          size="md"
          loading={locating}
          icon={<LocateFixed className="size-4" />}
          onClick={useMyLocation}
        >
          {m.use_my_location()}
        </Button>
        <TextArea
          label={m.notes_for_the_washer_optional()}
          placeholder={m.blue_gate_parking_spot_12()}
          value={values.notes}
          onChange={set('notes')}
        />
        <label className="flex items-center justify-between gap-4 shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
          <span>
            <span className="block font-medium">{m.water_and_power_available()}</span>
            <span className="text-sm text-muted">{m.helps_the_washer_get_ready()}</span>
          </span>
          <Switch checked={hasWaterAndPower} onChange={setHasWaterAndPower} label={m.water_and_power_available_2()} />
        </label>

        {save.isError && <p className="text-sm text-error">{errorMessage(save.error)}</p>}
        <Button type="submit" block loading={save.isPending}>
          {address ? m.save_changes() : m.save_address()}
        </Button>
      </div>
    </form>
  )
}
