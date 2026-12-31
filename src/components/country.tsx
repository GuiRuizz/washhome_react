import { useQuery } from '@tanstack/react-query'
import { countryName } from '~/lib/i18n'
import { countriesQuery } from '~/lib/queries'
import { m } from '~/paraglide/messages'
import { Field, cx } from './ui'

/**
 * Countries where washes are on sale; nothing while there is only one to pick.
 * `value` is always listed, even when its country was switched off.
 */
export function CountrySelect({
  value,
  onChange,
  label = m.country(),
  hint,
  className,
}: {
  value: string
  onChange: (code: string) => void
  label?: string
  hint?: string
  className?: string
}) {
  const countries = useQuery(countriesQuery)
  const codes = [...new Set([value, ...(countries.data ?? []).map((c) => c.code)])]
  if (codes.length < 2) return null
  return (
    <div className={className}>
      <Field label={label} hint={hint} htmlFor="country">
        <select
          id="country"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cx(
            'h-12 w-full cursor-pointer rounded-[var(--radius-control)] border border-border bg-surface px-4 text-base text-fg',
            'outline-none focus:border-primary focus:ring-3 focus:ring-primary/15',
          )}
        >
          {codes
            .map((code) => ({ code, name: countryName(code) }))
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
        </select>
      </Field>
    </div>
  )
}
