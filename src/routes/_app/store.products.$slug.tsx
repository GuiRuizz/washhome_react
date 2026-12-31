import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { BadgeCheck, PackageCheck, PackageX, ShoppingCart, Store, Truck } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { CartLink, Price, ProductCard, ProductImage, QuantityStepper, rootOf } from '~/components/store/catalog'
import { Badge, Button, ErrorState, PageHeader, Skeleton, cx } from '~/components/ui'
import { ApiError, errorMessage } from '~/lib/api'
import { canBuy, cartQuery, discountPercent, money, storeCategoriesQuery, storeProductQuery, useSetCartItem } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/store/products/$slug')({
  head: () => ({ meta: [{ title: m.product_wash_home_store() }] }),
  component: ProductPage,
})

function ProductPage() {
  const { slug } = Route.useParams()
  const { user } = Route.useRouteContext()
  const query = useQuery(storeProductQuery(slug))
  const categories = useQuery(storeCategoriesQuery)
  const cart = useQuery({ ...cartQuery, enabled: canBuy(user?.role) })
  const setItem = useSetCartItem()
  const toast = useToast()
  const navigate = useNavigate()
  const [photo, setPhoto] = useState(0)
  const [qty, setQty] = useState(1)

  if (query.isPending) {
    return (
      <div className="grid gap-8 md:grid-cols-2">
        <Skeleton className="aspect-square" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-3/4" />
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-32" />
        </div>
      </div>
    )
  }
  if (query.isError) {
    const gone = query.error instanceof ApiError && query.error.status === 404
    return (
      <div>
        <PageHeader title={m.store()} back="/store" />
        <ErrorState
          message={gone ? m.this_product_is_no_longer_available() : errorMessage(query.error)}
          onRetry={gone ? undefined : () => query.refetch()}
        />
      </div>
    )
  }

  const { product, related } = query.data
  const inCart = cart.data?.items.find((l) => l.product.id === product.id)?.quantity ?? 0
  const available = Math.max(0, product.stock - inCart)
  const soldOut = product.stock <= 0
  const root = rootOf(categories.data, product.categoryId)
  const sub = root?.children?.find((c) => c.id === product.categoryId)
  const off = discountPercent(product)

  const add = (goToCart: boolean) =>
    setItem.mutate(
      { productId: product.id, quantity: inCart + qty },
      {
        onSuccess: () => {
          setQty(1)
          if (goToCart) navigate({ to: '/store/cart' })
          else toast(m.to_the_cart({ qty, value: qty === 1 ? m.unit_added() : m.units_added() }), 'success')
        },
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )

  return (
    <div>
      <PageHeader title={product.name} back action={canBuy(user?.role) ? <CartLink /> : undefined} />

      <nav aria-label={m.category()} className="-mt-5 mb-6 flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <Link to="/store" className="hover:text-fg">
          {m.store()}
        </Link>
        {root && (
          <>
            <span aria-hidden>/</span>
            <Link to="/store" search={{ category: root.slug }} className="hover:text-fg">
              {root.name}
            </Link>
          </>
        )}
        {sub && (
          <>
            <span aria-hidden>/</span>
            <Link to="/store" search={{ category: sub.slug }} className="hover:text-fg">
              {sub.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 md:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-[var(--radius-card)] border border-border bg-surface">
            <ProductImage product={product} index={photo} sizes="large" />
            {product.sponsored && (
              <span className="absolute top-3 left-3 rounded-full bg-signal px-2.5 py-1 text-xs font-bold text-ink">{m.sponsored()}</span>
            )}
          </div>
          {product.images.length > 1 && (
            <div className="mt-3 grid grid-cols-5 gap-2">
              {product.images.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={m.photo_2({ value: i + 1 })}
                  aria-pressed={i === photo}
                  onClick={() => setPhoto(i)}
                  className={cx(
                    'aspect-square cursor-pointer overflow-hidden rounded-[var(--radius-control)] border-2 bg-surface',
                    i === photo ? 'border-primary' : 'border-border hover:border-primary/50',
                  )}
                >
                  <ProductImage product={product} index={i} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Buy box */}
        <div className="space-y-5">
          <div>
            <p className="text-sm text-muted">
              {product.brand && <span className="font-semibold text-fg">{product.brand}</span>}
              {product.brand && ' · '}{m.code_2()} {product.sku}
            </p>
            {product.summary && <p className="mt-2 text-fg/85">{product.summary}</p>}
          </div>

          <div>
            <Price product={product} size="lg" />
            {off > 0 && <p className="mt-1 text-sm font-semibold text-success">{m.save_2()} {money(product.compareAtPriceCents - product.priceCents)} ({off}%)</p>}
          </div>

          <p className={cx('flex items-center gap-2 text-sm font-medium', soldOut ? 'text-error' : 'text-success')}>
            {soldOut ? <PackageX className="size-5" /> : <PackageCheck className="size-5" />}
            {soldOut ? m.out_of_stock_right_now() : product.stock <= 5 ? m.in_stock_last_units({ stock: product.stock }) : m.in_stock()}
          </p>

          {canBuy(user?.role) ? (
            !soldOut && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <QuantityStepper value={Math.min(qty, Math.max(1, available))} onChange={setQty} max={available} disabled={available === 0} />
                  {inCart > 0 && (
                    <span className="text-sm text-muted">
                      {inCart} {m.in_the()} <Link to="/store/cart" className="font-medium text-primary hover:underline dark:text-primary-light">{m.cart_3()}</Link>
                    </span>
                  )}
                </div>
                {available === 0 ? (
                  <p className="text-sm text-muted">{m.all_the_available_stock_is_already_in()}</p>
                ) : (
                  <div className="flex flex-col gap-2 xl:flex-row">
                    <Button className="flex-1" loading={setItem.isPending} onClick={() => add(true)}>
                      {m.buy_now()}
                    </Button>
                    <Button variant="secondary" className="flex-1" icon={<ShoppingCart className="size-5" />} disabled={setItem.isPending} onClick={() => add(false)}>
                      {m.add_to_cart()}
                    </Button>
                  </div>
                )}
              </div>
            )
          ) : (
            <p className="rounded-[var(--radius-control)] bg-elevated px-4 py-3 text-sm text-muted">
              {m.purchases_are_available_to_customers_and_washers()}
            </p>
          )}

          <ul className="space-y-2.5 rounded-[var(--radius-card)] border border-border p-4 text-sm">
            {product.seller && (
              <li className="flex items-center gap-2.5">
                <Store className="size-4 shrink-0 text-muted" />
                <span>
                  {m.sold_and_delivered_by()} <span className="font-semibold">{product.seller.name}</span>
                </span>
                {product.seller.kind === 'platform' && <Badge icon={<BadgeCheck />}>{m.official()}</Badge>}
              </li>
            )}
            <li className="flex items-center gap-2.5">
              <Truck className="size-4 shrink-0 text-muted" />
              <span>{m.free_shipping_the_seller_sends_the_tracking()}</span>
            </li>
          </ul>
        </div>
      </div>

      {(product.description || product.specs.length > 0) && (
        <div className="mt-12 grid gap-8 md:grid-cols-[1fr_minmax(0,22rem)]">
          {product.description && (
            <section aria-labelledby="descricao">
              <h2 id="descricao" className="mb-3 text-lg font-bold tracking-tight">
                {m.description()}
              </h2>
              <div className="max-w-prose space-y-3 leading-relaxed whitespace-pre-line text-fg/85">{product.description}</div>
            </section>
          )}
          {product.specs.length > 0 && (
            <section aria-labelledby="ficha">
              <h2 id="ficha" className="mb-3 text-lg font-bold tracking-tight">
                {m.specifications()}
              </h2>
              <dl className="overflow-hidden rounded-[var(--radius-card)] border border-border text-sm">
                {product.specs.map((s, i) => (
                  <div key={i} className="grid grid-cols-2 gap-3 border-b border-border px-4 py-2.5 last:border-b-0 odd:bg-elevated/60">
                    <dt className="text-muted">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>
      )}

      {related.length > 0 && (
        <section aria-labelledby="relacionados" className="mt-12">
          <h2 id="relacionados" className="mb-3 text-lg font-bold tracking-tight">
            {m.you_may_also_like()}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
