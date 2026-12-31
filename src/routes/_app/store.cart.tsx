import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ShoppingCart, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { ProductImage, QuantityStepper } from '~/components/store/catalog'
import { Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { cartQuery, money, useClearCart, useSetCartItem, type CartLine } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/store/cart')({
  head: () => ({ meta: [{ title: m.cart_wash_home_store() }] }),
  component: CartPage,
})

function CartPage() {
  const cart = useQuery(cartQuery)
  const clear = useClearCart()
  const [confirmClear, setConfirmClear] = useState(false)

  return (
    <div>
      <PageHeader
        title={m.cart_2()}
        back="/store"
        action={
          cart.data && cart.data.items.length > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(true)}>
              {m.empty_cart()}
            </Button>
          ) : undefined
        }
      />

      {cart.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : cart.isError ? (
        <ErrorState message={errorMessage(cart.error)} onRetry={() => cart.refetch()} />
      ) : cart.data.items.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart />}
          title={m.your_cart_is_empty()}
          message={m.find_cleaning_products_equipment_and_safety_gear()}
          action={
            <Link to="/store" className="inline-flex h-11 items-center rounded-[var(--radius-control)] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark">
              {m.see_products()}
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
          <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface">
            {cart.data.items.map((line) => (
              <CartRow key={line.product.id} line={line} />
            ))}
          </ul>

          <aside className="shadow-card space-y-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 lg:sticky lg:top-6">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">
                  {m.subtotal_2()}{cart.data.itemCount} {cart.data.itemCount === 1 ? m.item() : m.items()})
                </dt>
                <dd className="tabular-nums">{money(cart.data.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">{m.shipping()}</dt>
                <dd className="font-medium text-success">{m.free()}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
                <dt>{m.total()}</dt>
                <dd className="tabular-nums">{money(cart.data.subtotalCents)}</dd>
              </div>
            </dl>
            {cart.data.canCheckout ? (
              <Link
                to="/store/checkout"
                className="flex h-12 w-full items-center justify-center rounded-[var(--radius-control)] bg-primary font-semibold text-white shadow-card transition hover:bg-primary-dark"
              >
                {m.continue_to_payment()}
              </Link>
            ) : (
              <p role="alert" className="rounded-[var(--radius-control)] bg-warning/12 px-3 py-2.5 text-sm text-warning">
                {m.adjust_the_items_shown_to_continue()}
              </p>
            )}
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => clear.mutate(undefined, { onSuccess: () => setConfirmClear(false) })}
        title={m.empty_the_cart()}
        description={m.all_products_will_be_removed()}
        confirmLabel={m.empty_cart()}
        destructive
        loading={clear.isPending}
      />
    </div>
  )
}

function CartRow({ line }: { line: CartLine }) {
  const setItem = useSetCartItem()
  const toast = useToast()
  const { product } = line
  const update = (quantity: number) =>
    setItem.mutate({ productId: product.id, quantity }, { onError: (e) => toast(errorMessage(e), 'error') })

  return (
    <li className="flex gap-4 p-4">
      <Link
        to="/store/products/$slug"
        params={{ slug: product.slug }}
        className="size-20 shrink-0 overflow-hidden rounded-[var(--radius-control)] border border-border sm:size-24"
      >
        <ProductImage product={product} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to="/store/products/$slug" params={{ slug: product.slug }} className="line-clamp-2 font-semibold hover:underline">
              {product.name}
            </Link>
            <p className="text-xs text-muted">
              {money(product.priceCents)} {m.each()}{product.seller ? ` · ${product.seller.name}` : ''}
            </p>
          </div>
          <p className="shrink-0 font-bold tabular-nums">{money(line.totalCents)}</p>
        </div>
        {line.problem && <p className="text-sm font-medium text-error">{line.problem}</p>}
        <div className="mt-auto flex items-center gap-2">
          <QuantityStepper
            value={line.quantity}
            onChange={update}
            max={Math.max(line.quantity, product.stock)}
            disabled={setItem.isPending}
          />
          <Button
            variant="ghost"
            size="sm"
            aria-label={m.remove_2({ name: product.name })}
            icon={<Trash2 className="size-4" />}
            disabled={setItem.isPending}
            onClick={() => update(0)}
          >
            <span className="hidden sm:inline">{m.remove()}</span>
          </Button>
        </div>
      </div>
    </li>
  )
}
