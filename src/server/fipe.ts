import { createServerFn } from '@tanstack/react-start'

// Brand/model suggestions for the vehicle form, from the public FIPE table
// (parallelum.com.br, no API key). It is rate limited, so every lookup goes
// through the server and is cached in memory: the table changes once a month.

const FIPE_URL = 'https://parallelum.com.br/fipe/api/v1/carros'
const TTL_MS = 24 * 60 * 60_000

export interface FipeBrand {
  code: string
  name: string
}

const cache = new Map<string, { at: number; value: Promise<unknown> }>()

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value as Promise<T>
  const value = load().catch((err) => {
    cache.delete(key) // don't keep failures around
    throw err
  })
  cache.set(key, { at: Date.now(), value })
  return value
}

async function fipe<T>(path: string): Promise<T> {
  const res = await fetch(`${FIPE_URL}/${path}`, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`FIPE ${res.status}`)
  return (await res.json()) as T
}

/** "GM - Chevrolet" → "Chevrolet", "ASTON MARTIN" → "Aston Martin", "BMW" stays. */
function brandName(raw: string) {
  const name = raw.replace(/^.+? - /, '').trim()
  if (name.toLowerCase() === 'volkswagen') return 'Volkswagen'
  const shouty = name === name.toUpperCase() && (name.length > 4 || name.includes(' '))
  return shouty ? name.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (c) => c.toUpperCase()) : name
}

// Words that only make sense together with the next one ("Grand Siena", "Range Rover").
const PREFIXES = new Set(['grand', 'gran', 'new', 'nova', 'novo', 'range', 'santa', 'space', 'land', 'cross', 'serie', 'série', 'classe'])

/** FIPE lists versions ("Civic Sedan EXL 2.0 Flex 16V Aut."); suggest the model ("Civic"). */
function modelFamily(version: string) {
  const words = version.trim().split(/\s+/)
  const take = words.length > 1 && PREFIXES.has(words[0].toLowerCase()) ? 2 : 1
  return words.slice(0, take).join(' ')
}

export const fetchFipeBrands = createServerFn({ method: 'GET' }).handler(() =>
  cached('brands', async () => {
    const list = await fipe<Array<{ codigo: string; nome: string }>>('marcas')
    const brands = list.map((b) => ({ code: String(b.codigo), name: brandName(b.nome) }))
    return brands.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }),
)

export const fetchFipeModels = createServerFn({ method: 'GET' })
  .validator((code: unknown) => {
    if (typeof code !== 'string' || !/^\d{1,6}$/.test(code)) throw new Error('código de marca inválido')
    return code
  })
  .handler(({ data: code }) =>
    cached(`models:${code}`, async () => {
      const { modelos } = await fipe<{ modelos: Array<{ nome: string }> }>(`marcas/${code}/modelos`)
      const families = new Set(modelos.map((m) => modelFamily(m.nome)))
      return [...families].sort((a, b) => a.localeCompare(b, 'pt-BR'))
    }),
  )
