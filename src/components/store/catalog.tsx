// Buyer-facing store pieces: product image, card, price and quantity.
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  Cog,
  HardHat,
  Layers,
  Lightbulb,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Sparkles,
  SprayCan,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import { mediaUrl } from '~/lib/api'
import {
  cartQuery,
  discountPercent,
  money,
  storeCategoriesQuery,
  type Category,
  type Product,
} from '~/lib/store'
import { cx } from '../ui'
import { m } from '~/paraglide/messages'

const rootIcons: Record<string, LucideIcon> = {
  limpeza: SprayCan,
  equipamentos: Wrench,
  insumos: Layers,
  epis: HardHat,
  acessorios: Lightbulb,
  pecas: Cog,
  detalhamento: Sparkles,
}

/** Root category of a category id (itself when it is a root). */
export function rootOf(categories: Category[] | undefined, id: string) {
  for (const root of categories ?? []) {
    if (root.id === id || root.children?.some((c) => c.id === id)) return root
  }
  return undefined
}

export function categoryIcon(categories: Category[] | undefined, id: string) {
  return rootIcons[rootOf(categories, id)?.slug ?? ''] ?? Package
}

/** Product cover, or a tinted tile with the category icon when there is none. */
export function ProductImage({
  product,
  index = 0,
  className,
  sizes = 'thumb',
}: {
  product: Pick<Product, 'images' | 'name' | 'categoryId'>
  index?: number
  className?: string
  sizes?: 'thumb' | 'large'
}) {
  const categories = useQuery(storeCategoriesQuery)
  const src = product.images[index]
  if (src) {
    return (
      <img
        src={mediaUrl(src)}
        alt={index === 0 ? product.name : m.photo_3({ name: product.name, value: index + 1 })}
        loading="lazy"
        className={cx('size-full bg-elevated object-contain', className)}
      />
    )
  }
  const Icon = categoryIcon(categories.data, product.categoryId)
  return (
    <div
      role="img"
      aria-label={product.name}
      className={cx('grid size-full place-items-center bg-primary/8 text-primary/45 dark:bg-primary/15 dark:text-primary-light/50', className)}
    >
      <Icon className={sizes === 'large' ? 'size-20' : 'size-10'} strokeWidth={1.5} />
    </div>
  )
}

export function Price({ product, size = 'md' }: { product: Pick<Product, 'priceCents' | 'compareAtPriceCents'>; size?: 'md' | 'lg' }) {
  const off = discountPercent(product)
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      {off > 0 && <span className={cx('text-muted line-through', size === 'lg' ? 'text-base' : 'text-xs')}>{money(product.compareAtPriceCents)}</span>}
      <span className={cx('font-extrabold tabular-nums', size === 'lg' ? 'text-3xl' : 'text-lg')}>{money(product.priceCents)}</span>
    </div>
  )
}

export function ProductCard({ product }: { product: Product }) {
  const off = discountPercent(product)
  const soldOut = product.stock <= 0
  return (
    <Link
      to="/store/products/$slug"
      params={{ slug: product.slug }}
      className="group shadow-card flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface transition-colors hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none"
    >
      <div className="relative aspect-square overflow-hidden border-b border-border">
        <ProductImage product={product} className={cx('transition-transform duration-300 group-hover:scale-[1.03]', soldOut && 'opacity-60')} />
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {product.sponsored && (
            <span className="rounded-full bg-signal px-2 py-0.5 text-[11px] font-bold text-ink">{m.sponsored()}</span>
          )}
          {off > 0 && <span className="rounded-full bg-success px-2 py-0.5 text-[11px] font-bold text-white">-{off}%</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        {product.brand && <p className="text-xs font-medium text-muted">{product.brand}</p>}
        <h3 className="line-clamp-2 text-sm leading-snug font-semibold">{product.name}</h3>
        <div className="mt-auto pt-2">
          <Price product={product} />
          <p className={cx('mt-0.5 text-xs', soldOut ? 'font-medium text-error' : 'text-muted')}>
            {soldOut ? m.out_of_stock() : product.stock <= 5 ? m.last_units({ stock: product.stock }) : product.seller ? m.sold_by({ name: product.seller.name }) : ''}
          </p>
        </div>
      </div>
    </Link>
  )
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
          <div className="shimmer aspect-square" />
          <div className="space-y-2 p-3.5">
            <div className="shimmer h-3 w-1/3 rounded" />
            <div className="shimmer h-4 w-4/5 rounded" />
            <div className="shimmer h-5 w-1/2 rounded" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function QuantityStepper({
  value,
  onChange,
  max,
  disabled,
  label = m.quantity(),
}: {
  value: number
  onChange: (value: number) => void
  max: number
  disabled?: boolean
  label?: string
}) {
  const btn =
    'grid size-10 cursor-pointer place-items-center text-fg transition-colors hover:bg-elevated disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <div role="group" aria-label={label} className="inline-flex h-10 items-stretch overflow-hidden rounded-[var(--radius-control)] border border-border bg-surface">
      <button type="button" aria-label={m.decrease()} className={btn} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)}>
        <Minus className="size-4" />
      </button>
      <output aria-live="polite" className="grid w-10 place-items-center border-x border-border text-sm font-semibold tabular-nums">
        {value}
      </output>
      <button type="button" aria-label={m.increase()} className={btn} disabled={disabled || value >= max} onClick={() => onChange(value + 1)}>
        <Plus className="size-4" />
      </button>
    </div>
  )
}

/** Header link to the cart with the item count. */
export function CartLink() {
  const cart = useQuery(cartQuery)
  const count = cart.data?.itemCount ?? 0
  return (
    <Link
      to="/store/cart"
      aria-label={count ? m.cart({ count, value: count === 1 ? m.item() : m.items() }) : m.cart_2()}
      className="relative grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface text-fg transition-colors hover:border-primary/50"
    >
      <ShoppingCart className="size-5" />
      {count > 0 && (
        <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-signal px-1 text-[11px] font-bold text-ink tabular-nums">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  )
}
