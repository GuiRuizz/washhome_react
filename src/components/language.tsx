import { localeNames } from '~/lib/i18n'
import { m } from '~/paraglide/messages'
import { getLocale, locales, setLocale } from '~/paraglide/runtime'
import { cx } from './ui'

/** Language of the site, saved in a cookie; the page reloads in it. */
export function LanguageSelect({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <select
      aria-label={m.language()}
      value={getLocale()}
      onChange={(e) => setLocale(e.target.value as (typeof locales)[number])}
      className={cx(
        'h-9 cursor-pointer rounded-[var(--radius-control)] border bg-transparent px-2 text-sm font-medium',
        onDark ? 'border-white/15 text-white/85 hover:text-white [&>option]:text-ink' : 'border-border text-fg [&>option]:bg-surface',
        className,
      )}
    >
      {locales.map((locale) => (
        <option key={locale} value={locale} lang={locale}>
          {localeNames[locale]}
        </option>
      ))}
    </select>
  )
}
