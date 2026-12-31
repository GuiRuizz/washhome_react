import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { errorMessage } from '~/lib/api'
import type { Place } from '~/lib/models'
import { getPlace, placesQuery } from '~/lib/queries'
import { m } from '~/paraglide/messages'
import { useToast } from './providers'
import { Autocomplete } from './ui'

/**
 * Address field that searches Google while typing, for countries without CEP.
 * Without a key in the API there are no suggestions and it is a plain field.
 */
export function PlaceField({
  kind,
  country,
  near = '',
  value,
  onValueChange,
  onPlace,
  ...props
}: {
  kind: 'postal_code' | 'address'
  country: string
  /** City or postal code already known, to narrow the search. */
  near?: string
  label: string
  error?: string
  maxLength?: number
  value: string
  onValueChange: (value: string) => void
  onPlace: (place: Place) => void
}) {
  const toast = useToast()
  // Google bills the searches of one address together, from typing to picking.
  const [session, setSession] = useState(() => crypto.randomUUID())
  const [typed, setTyped] = useState('')
  const [query, setQuery] = useState('')
  const [picking, setPicking] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setQuery(typed.trim()), 300)
    return () => clearTimeout(timer)
  }, [typed])

  const text = query && near ? `${query}, ${near}` : query
  const places = useQuery({ ...placesQuery(country, kind, text, session), enabled: query.length >= 3 })
  const found = query.length >= 3 ? (places.data ?? []) : []

  const pick = async (suggestion: string) => {
    const hit = found.find((p) => p.text === suggestion)
    if (!hit) return
    setTyped('')
    setPicking(true)
    try {
      onPlace(await getPlace(hit.id, session))
    } catch (e) {
      toast(errorMessage(e), 'error')
    } finally {
      setPicking(false)
      setSession(crypto.randomUUID())
    }
  }

  return (
    <Autocomplete
      {...props}
      value={value}
      onValueChange={(v) => {
        onValueChange(v)
        setTyped(v)
      }}
      suggestions={[...new Set(found.map((p) => p.text))]}
      onPick={pick}
      loading={picking || places.isFetching}
      // Google asks for its name next to the suggestions.
      footer={<span translate="no">Google Maps</span>}
      placeholder={kind === 'address' ? m.type_the_number_and_the_street() : undefined}
    />
  )
}
