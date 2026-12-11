// Port of lib/core/utils/{formatters,masks,validators}.dart

const currencyFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const dateFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
const dateLongFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
const timeFmt = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const weekdayShortFmt = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' })

const toDate = (value: string | Date) => (typeof value === 'string' ? new Date(value) : value)

export const fmt = {
  currency: (value: number) => currencyFmt.format(value),
  date: (value: string | Date) => dateFmt.format(toDate(value)),
  dateLong: (value: string | Date) => dateLongFmt.format(toDate(value)),
  time: (value: string | Date) => timeFmt.format(toDate(value)),
  dateTime: (value: string | Date) => `${fmt.date(value)} às ${fmt.time(value)}`,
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
    if (!text) return 'Informe seu e-mail'
    if (!/^[\w.-]+@([\w-]+\.)+[\w-]{2,}$/.test(text)) return 'Informe um e-mail válido'
  },
  password: (value: string) => {
    if (!value) return 'Informe sua senha'
    if (value.length < 6) return 'A senha deve ter pelo menos 6 caracteres'
  },
  name: (value: string) => {
    const text = value.trim()
    if (!text) return 'Informe seu nome'
    if (text.length < 3) return 'O nome deve ter pelo menos 3 caracteres'
  },
  phone: (value: string) => {
    const n = digits(value).length
    if (n < 10 || n > 11) return 'Informe um telefone válido'
  },
  required:
    (label = 'campo'): Validator =>
    (value: string) => {
      if (!value.trim()) return `Informe o ${label}`
    },
  plate: (value: string) => {
    const text = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
    if (!text) return 'Informe a placa'
    if (!/^[A-Z]{3}[0-9]{4}$/.test(text) && !/^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(text)) {
      return 'Placa inválida (use ABC-1234 ou ABC1D23)'
    }
  },
  cep: (value: string) => {
    if (digits(value).length !== 8) return 'Informe um CEP válido'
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
