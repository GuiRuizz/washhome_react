import { m } from '~/paraglide/messages'
import { getLocale, type Locale } from '~/paraglide/runtime'

// The language is in the wh_lang cookie, so the server renders in it too. On
// the server it changes per request: read texts inside functions or getters,
// never in a module constant.

// Type error here: this text is in messages/pt-BR.json but not in messages/en.json.
type Missing = Exclude<
  keyof typeof import('../../messages/pt-BR.json'),
  keyof typeof import('../../messages/en.json')
>
true satisfies [Missing] extends [never] ? true : Missing

/** Names of the languages, each in its own language. */
export const localeNames: Record<Locale, string> = { 'pt-BR': 'Português', en: 'English' }

/** Intl formatters that follow the language. */
export function dateFormat(options: Intl.DateTimeFormatOptions) {
  const cache: Partial<Record<Locale, Intl.DateTimeFormat>> = {}
  return { format: (date: Date) => (cache[getLocale()] ??= new Intl.DateTimeFormat(getLocale(), options)).format(date) }
}

export function numberFormat(options?: Intl.NumberFormatOptions) {
  const cache: Partial<Record<Locale, Intl.NumberFormat>> = {}
  return { format: (value: number) => (cache[getLocale()] ??= new Intl.NumberFormat(getLocale(), options)).format(value) }
}

export const decimal = numberFormat()

const displayName = (type: 'region' | 'currency', code: string) =>
  new Intl.DisplayNames([getLocale()], { type }).of(code) ?? code
export const countryName = (code: string) => displayName('region', code)
export const currencyName = (code: string) => displayName('currency', code)

// Colours and review tags are saved in Portuguese; only what is shown changes.
const savedTexts: Record<string, () => string> = {
  Preto: m.color_black,
  Branco: m.color_white,
  Prata: m.color_silver,
  Grafite: m.color_graphite,
  Cinza: m.color_gray,
  Vermelho: m.color_red,
  Vinho: m.color_wine,
  Azul: m.color_blue,
  'Azul-marinho': m.color_navy,
  Verde: m.color_green,
  Amarelo: m.color_yellow,
  Laranja: m.color_orange,
  Dourado: m.color_gold,
  Bege: m.color_beige,
  Marrom: m.color_brown,
  Roxo: m.color_purple,
  Rosa: m.color_pink,
  Pontual: m.tag_on_time,
  Cuidadoso: m.tag_careful,
  Educado: m.tag_polite,
}

/** Text of a saved colour or review tag; what people typed stays as it is. */
export const savedText = (value: string) => (Object.hasOwn(savedTexts, value) ? savedTexts[value]!() : value)
