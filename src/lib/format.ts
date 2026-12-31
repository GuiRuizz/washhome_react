// Port of lib/core/utils/{formatters,masks,validators}.dart

import { dateFormat, decimal, numberFormat } from './i18n'
import { m } from '~/paraglide/messages'

// ISO 4217 decimals. Intl follows CLDR, which differs for some currencies.
const NO_DECIMALS = new Set('BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF'.split(' '))
const THREE_DECIMALS = new Set('BHD IQD JOD KWD LYD OMR TND'.split(' '))
export const currencyDecimals = (currency: string) => (NO_DECIMALS.has(currency) ? 0 : THREE_DECIMALS.has(currency) ? 3 : 2)

const currencyFmts: Record<string, ReturnType<typeof numberFormat>> = {}
/** The country's currency, written the way of the user's language. */
function formatCurrency(value: number, currency = 'BRL') {
  const digits = currencyDecimals(currency)
  const formatter = (currencyFmts[currency] ??= numberFormat({
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }))
  return formatter.format(value).replace('JP¥', '¥')
}

const dateFmt = dateFormat({ day: '2-digit', month: '2-digit', year: 'numeric' })
const dateLongFmt = dateFormat({ weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = dateFormat({ hour: '2-digit', minute: '2-digit' })
const weekdayShortFmt = dateFormat({ weekday: 'short' })

const toDate = (value: string | Date) => (typeof value === 'string' ? new Date(value) : value)

export const fmt = {
  currency: formatCurrency,
  /** An amount in the currency's minor unit, as the API sends it (cents; whole yen). */
  minor: (amount: number, currency = 'BRL') => formatCurrency(amount / 10 ** currencyDecimals(currency), currency),
  date: (value: string | Date) => dateFmt.format(toDate(value)),
  dateLong: (value: string | Date) => dateLongFmt.format(toDate(value)),
  time: (value: string | Date) => timeFmt.format(toDate(value)),
  dateTime: (value: string | Date) => m.at({ value: fmt.date(value), value2: fmt.time(value) }),
  weekdayShort: (value: string | Date) => weekdayShortFmt.format(toDate(value)).replace('.', ''),
  duration: (minutes: number) =>
    minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}min` : ''}`,
  initials: (name: string) =>
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => (part ? part[0]!.toUpperCase() : ''))
      .join(''),
  /** Order ids look like WH-6906564B; long ids (UUIDs) are shortened. */
  shortId: (id: string) => (id.length <= 12 ? id : `#${id.slice(0, 8).toUpperCase()}`),
}

/** YYYY-MM-DD in the browser's local timezone. */
export function isoDate(date: Date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// ---------------------------------------------------------------- typed amounts

/**
 * "1.234,50", "1,234.50" or "1234.5" in minor units; undefined when it is not
 * an amount in the currency. Works on the digits, never on a float.
 */
export function parseMinor(text: string, currency = 'BRL'): number | undefined {
  const digits = currencyDecimals(currency)
  const value = text.trim()
  if (!/^\d[\d.,]*$/.test(value)) return undefined
  const at = Math.max(value.lastIndexOf('.'), value.lastIndexOf(','))
  const tail = at < 0 ? '' : value.slice(at + 1)
  const mixed = value.includes('.') && value.includes(',')
  // A lone separator before exactly 3 digits groups thousands, unless the currency has 3 decimals.
  const grouped = at >= 0 && !mixed && tail.length === 3 && digits < 3
  const whole = grouped || at < 0 ? value : value.slice(0, at)
  const decimals = grouped || at < 0 ? '' : tail
  if (decimals.length > digits || !/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(whole)) return undefined
  const minor = Number(whole.replace(/[.,]/g, '') + decimals.padEnd(digits, '0'))
  return Number.isSafeInteger(minor) ? minor : undefined
}

const decimalSeparator = () => decimal.format(1.5).charAt(1)

/** Minor units as text for an input: 1050 in BRL is "10,50" (or "10.50" in English). */
export function minorText(amount: number, currency = 'BRL') {
  const digits = currencyDecimals(currency)
  if (!digits) return String(amount)
  const text = String(amount).padStart(digits + 1, '0')
  return text.slice(0, -digits) + decimalSeparator() + text.slice(-digits)
}

/** Exchange rate from the API ("0.2") as people write it here, and back. */
export const rateText = (rate: string) => rate.replace('.', decimalSeparator())
export const parseRate = (text: string) =>
  /^\d+([.,]\d{1,6})?$/.test(text.trim()) && Number(text.trim().replace(',', '.')) > 0 ? text.trim().replace(',', '.') : undefined

// ---------------------------------------------------------------- masks

const digits = (value: string) => value.replace(/\D/g, '')

function applyMask(value: string, mask: string) {
  const raw = digits(value)
  let out = ''
  let i = 0
  for (const ch of mask) {
    if (i >= raw.length) break
    if (ch === '#') out += raw[i++]
    else out += ch
  }
  return out
}

export const masks = {
  phone: (value: string) => applyMask(value, '(##) #####-####'),
  cep: (value: string) => applyMask(value, '#####-###'),
  /** Old plates become ABC-1234; Mercosul plates (ABC1D23) stay unseparated. */
  plate: (value: string) => {
    const clean = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 7)
    return /^[A-Z]{3}[0-9]{4}$/.test(clean) ? `${clean.slice(0, 3)}-${clean.slice(3)}` : clean
  },
}

// ---------------------------------------------------------------- validators

export type Validator = (value: string) => string | undefined

export const validators = {
  email: (value: string) => {
    const text = value.trim()
    if (!text) return m.enter_your_e_mail()
    if (!/^[\w.-]+@([\w-]+\.)+[\w-]{2,}$/.test(text)) return m.enter_a_valid_e_mail()
  },
  password: (value: string) => {
    if (!value) return m.enter_your_password()
    if (value.length < 6) return m.the_password_must_have_at_least_6()
  },
  name: (value: string) => {
    const text = value.trim()
    if (!text) return m.enter_your_name()
    if (text.length < 3) return m.the_name_must_have_at_least_3()
  },
  phone: (value: string) => {
    const n = digits(value).length
    if (n < 10 || n > 11) return m.enter_a_valid_phone_number()
  },
  required:
    (label = m.field()): Validator =>
    (value: string) => {
      if (!value.trim()) return m.enter_the({ label })
    },
  plate: (value: string) => {
    const text = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (!text) return m.enter_the_plate()
    if (!/^[A-Z]{3}[0-9]{4}$/.test(text) && !/^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(text)) {
      return m.invalid_plate_use_abc_1234_or_abc1d23()
    }
  },
  cep: (value: string) => {
    if (digits(value).length !== 8) return m.enter_a_valid_cep()
  },
}

/** Runs a map of validators and returns only the failing fields. */
export function validate<T extends Record<string, string>>(
  values: T,
  rules: Partial<Record<keyof T, Validator>>,
): Partial<Record<keyof T, string>> {
  const errors: Partial<Record<keyof T, string>> = {}
  for (const key in rules) {
    const message = rules[key]?.(values[key] ?? '')
    if (message) errors[key] = message
  }
  return errors
}

/** Only same-site paths are accepted as post-login redirects. */
export const safeRedirect = (target: string | undefined, fallback: string) =>
  target && target.startsWith('/') && !target.startsWith('//') ? target : fallback
