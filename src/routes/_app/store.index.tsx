import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Receipt, Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { CartLink, ProductCard, ProductGridSkeleton } from '~/components/store/catalog'
import { Button, Dialog, EmptyState, ErrorState, PageHeader, Switch, TextField, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import {
  SORTS,
  money,
  moneyInput,
  parseMoney,
  storeCategoriesQuery,
  storeFacetsQuery,
  storeFeaturedQuery,
  storeProductsQuery,
  type ProductFacets,
  type ProductFilters,
  type StoreSort,
} from '~/lib/store'
import { m } from '~/paraglide/messages'

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  brand: z.string().optional().catch(undefined),
  min: z.number().int().positive().optional().catch(undefined),
  max: z.number().int().positive().optional().catch(undefined),
  inStock: z.boolean().optional().catch(undefined),
  sort: z.enum(Object.keys(SORTS) as [StoreSort, ...StoreSort[]]).optional().catch(undefined),
})
type StoreSearch = z.infer<typeof searchSchema>

export const Route = createFileRoute('/_app/store/')({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: m.store_wash_home() }] }),
  component: StorePage,
})

const toFilters = (s: StoreSearch): ProductFilters => ({
  q: s.q,
  category: s.category,
  brand: s.brand ? s.brand.split(',').filter(Boolean) : undefined,
  minPrice: s.min,
  maxPrice: s.max,
  inStock: s.inStock,
  sort: s.sort,
})

function StorePage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const filters = toFilters(search)
  const set = (patch: Partial<StoreSearch>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false })

  const categories = useQuery(storeCategoriesQuery)
  const products = useInfiniteQuery(storeProductsQuery(filters))
  const facets = useQuery(storeFacetsQuery(filters))
  const featured = useQuery(storeFeaturedQuery)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const browsing = !search.q && !search.category && !search.brand && !search.min && !search.max && !search.inStock
  const root = categories.data?.find((c) => c.slug === search.category || c.children?.some((ch) => ch.slug === search.category))
  const total = products.data?.pages[0]?.meta.total
  const items = products.data?.pages.flatMap((p) => p.data) ?? []
  const activeFilters = (search.brand ? search.brand.split(',').length : 0) + (search.min || search.max ? 1 : 0) + (search.inStock ? 1 : 0)

  // Load the next page when the end of the list scrolls into view.
  const sentinel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = sentinel.current
    if (!el || !products.hasNextPage) return
    const io = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting && !products.isFetchingNextPage) products.fetchNextPage()
    }, { rootMargin: '400px' })
    io.observe(el)
    return () => io.disconnect()
  }, [products.hasNextPage, products.isFetchingNextPage, products.fetchNextPage])

  return (
    <div>
      <PageHeader
        title={m.store()}
        subtitle={m.products_equipment_and_safety_gear_for_washing()}
        action={
          <div className="flex items-center gap-2">
            <Link
              to="/store/orders"
              className="hidden h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-semibold transition-colors hover:border-primary/50 sm:inline-flex"
            >
              <Receipt className="size-4" /> {m.my_purchases()}
            </Link>
            <CartLink />
          </div>
        }
      />

      <SearchBox value={search.q ?? ''} onSearch={(q) => set({ q: q || undefined })} />

      {/* Categories, then subcategories of the chosen one */}
      <nav aria-label={m.categories()} className="-mx-5 mt-4 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2 pb-1">
          <CategoryChip selected={!search.category} onClick={() => set({ category: undefined, brand: undefined })}>
            {m.everything()}
          </CategoryChip>
          {categories.data?.map((c) => (
            <CategoryChip key={c.id} selected={root?.id === c.id} onClick={() => set({ category: c.slug, brand: undefined })}>
              {c.name}
            </CategoryChip>
          ))}
        </div>
      </nav>
      {root?.children?.length ? (
        <div className="-mx-5 mt-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
          <div className="flex w-max gap-1.5 pb-1">
            {root.children.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={search.category === c.slug}
                onClick={() => set({ category: search.category === c.slug ? root.slug : c.slug, brand: undefined })}
                className={cx(
                  'h-8 cursor-pointer rounded-full px-3 text-xs font-semibold transition-colors',
                  search.category === c.slug ? 'bg-primary/15 text-primary dark:text-primary-light' : 'text-muted hover:bg-elevated hover:text-fg',
                )}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {browsing && featured.data && featured.data.length > 0 && (
        <section aria-labelledby="destaques" className="mt-8">
          <h2 id="destaques" className="mb-3 text-lg font-bold tracking-tight">
            {m.featured_4()}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {featured.data.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <div className="mt-8 lg:grid lg:grid-cols-[210px_1fr] lg:gap-8">
        <aside aria-label={m.filters()} className="hidden lg:block">
          <Filters search={search} facets={facets.data} set={set} />
        </aside>

        <section aria-label={m.products()} className="min-w-0">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <p className="mr-auto text-sm text-muted" aria-live="polite">
              {total === undefined ? ' ' : total === 1 ? m.n_1_product() : m.products_2({ total })}
            </p>
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              icon={<SlidersHorizontal className="size-4" />}
              onClick={() => setFiltersOpen(true)}
            >
              {m.filters()}{activeFilters ? ` (${activeFilters})` : ''}
            </Button>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-muted">{m.sort_by()}</span>
              <select
                value={search.sort ?? 'relevance'}
                onChange={(e) => set({ sort: e.target.value === 'relevance' ? undefined : (e.target.value as StoreSort) })}
                className="h-9 cursor-pointer rounded-[var(--radius-control)] border border-border bg-surface px-2 text-sm font-medium text-fg outline-none focus:border-primary"
              >
                {Object.entries(SORTS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {products.isPending ? (
            <ProductGridSkeleton />
          ) : products.isError ? (
            <ErrorState message={errorMessage(products.error)} onRetry={() => products.refetch()} />
          ) : items.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title={m.no_products_found()}
              message={m.try_another_word_or_remove_some_filters()}
              action={
                <Button variant="secondary" size="md" onClick={() => navigate({ search: {}, replace: true })}>
                  {m.clear_search_and_filters()}
                </Button>
              }
            />
          ) : (
            <>
              <div className={cx('grid grid-cols-2 gap-3 sm:grid-cols-3', products.isPlaceholderData && 'opacity-60 transition-opacity')}>
                {items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              <div ref={sentinel} className="mt-6 flex justify-center">
                {products.hasNextPage ? (
                  <Button variant="outline" size="md" loading={products.isFetchingNextPage} onClick={() => products.fetchNextPage()}>
                    {m.load_more_products()}
                  </Button>
                ) : items.length > 12 ? (
                  <p className="text-sm text-muted">{m.you_have_reached_the_end_of_the()}</p>
                ) : null}
              </div>
            </>
          )}
        </section>
      </div>

      <Dialog open={filtersOpen} onClose={() => setFiltersOpen(false)} title={m.filters()}>
        <Filters search={search} facets={facets.data} set={set} />
        <Button block className="mt-6" onClick={() => setFiltersOpen(false)}>
          {total === undefined ? m.see_products() : m.see({ total, value: total === 1 ? m.product_3() : m.products_3() })}
        </Button>
      </Dialog>
    </div>
  )
}

function SearchBox({ value, onSearch }: { value: string; onSearch: (q: string) => void }) {
  const [text, setText] = useState(value)
  useEffect(() => setText(value), [value])
  // Search as the user types, after a short pause.
  useEffect(() => {
    if (text.trim() === value.trim()) return
    const t = setTimeout(() => onSearch(text.trim()), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault()
        onSearch(text.trim())
      }}
    >
      <TextField
        aria-label={m.search_products()}
        type="search"
        placeholder={m.search_by_name_brand_or_code()}
        icon={<Search />}
        value={text}
        onChange={(e) => setText(e.target.value)}
        trailing={
          text ? (
            <button
              type="button"
              aria-label={m.clear_search()}
              onClick={() => {
                setText('')
                onSearch('')
              }}
              className="grid size-8 cursor-pointer place-items-center rounded-full text-muted hover:bg-elevated"
            >
              <X className="size-4" />
            </button>
          ) : undefined
        }
      />
    </form>
  )
}

function CategoryChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'h-9 cursor-pointer rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors',
        selected ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-fg hover:border-primary/50',
      )}
    >
      {children}
    </button>
  )
}

function Filters({
  search,
  facets,
  set,
}: {
  search: StoreSearch
  facets?: ProductFacets
  set: (patch: Partial<StoreSearch>) => void
}) {
  const brands = search.brand ? search.brand.split(',') : []
  const [min, setMin] = useState(moneyInput(search.min ?? 0))
  const [max, setMax] = useState(moneyInput(search.max ?? 0))
  useEffect(() => setMin(moneyInput(search.min ?? 0)), [search.min])
  useEffect(() => setMax(moneyInput(search.max ?? 0)), [search.max])

  const toggleBrand = (b: string) => {
    const next = brands.includes(b) ? brands.filter((x) => x !== b) : [...brands, b]
    set({ brand: next.length ? next.join(',') : undefined })
  }
  const applyPrice = () => {
    const lo = parseMoney(min)
    const hi = parseMoney(max)
    set({ min: lo > 0 ? lo : undefined, max: hi > 0 ? hi : undefined })
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{m.price()}</legend>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            applyPrice()
          }}
        >
          <PriceInput label={m.minimum()} value={min} onChange={setMin} onBlur={applyPrice} placeholder={facets ? money(facets.minPriceCents).replace(/\s/g, ' ') : 'R$ 0'} />
          <PriceInput label={m.maximum()} value={max} onChange={setMax} onBlur={applyPrice} placeholder={facets ? money(facets.maxPriceCents).replace(/\s/g, ' ') : ''} />
        </form>
      </fieldset>

      <div className="flex items-center justify-between gap-3">
        <span id="in-stock" className="text-sm font-semibold">
          {m.in_stock_only()}
        </span>
        <Switch label={m.in_stock_only()} checked={Boolean(search.inStock)} onChange={(v) => set({ inStock: v || undefined })} />
      </div>

      {facets && facets.brands.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">{m.brand()}</legend>
          <div className="space-y-1">
            {facets.brands.map((b) => (
              <label key={b.brand} className="flex cursor-pointer items-center gap-2.5 rounded-[7px] py-1 text-sm">
                <input
                  type="checkbox"
                  checked={brands.includes(b.brand)}
                  onChange={() => toggleBrand(b.brand)}
                  className="size-4 cursor-pointer accent-[var(--color-primary)]"
                />
                <span className="flex-1">{b.brand}</span>
                <span className="text-xs text-muted tabular-nums">{b.count}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {(brands.length > 0 || search.min || search.max || search.inStock) && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => set({ brand: undefined, min: undefined, max: undefined, inStock: undefined })}
        >
          {m.clear_filters()}
        </Button>
      )}
    </div>
  )
}

function PriceInput({
  label,
  value,
  onChange,
  onBlur,
  placeholder,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  onBlur: () => void
  placeholder?: string
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <input
        inputMode="decimal"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value.replace(/[^\d,.]/g, ''))}
        onBlur={onBlur}
        className="h-10 w-full min-w-0 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-fg outline-none placeholder:text-muted/70 focus:border-primary"
      />
    </label>
  )
}
