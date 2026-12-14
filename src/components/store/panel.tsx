// Store management pieces shared by the admin store and the sponsor panel.
// Every call goes to `base` (admin/store or sponsor); the API scopes the data.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight, Package, Plus, Search, Trophy } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import type { PageMeta } from '~/lib/api'
import { errorMessage } from '~/lib/api'
import { BarChart } from '../bar-chart'
import { Badge, Button, EmptyState, ErrorState, Skeleton, TextField, cx } from '../ui'
import { useToast } from '../providers'
import {
  FULFILLMENT_FLOW,
  fulfillmentLabel,
  money,
  panelProductsQuery,
  panelStatsQuery,
  productStatusLabel,
  productStatusTone,
  useUpdateDelivery,
  type FulfillmentStatus,
  type PanelBase,
  type ProductStatus,
  type SellerOrder,
} from '~/lib/store'
import { ProductImage } from './catalog'

const compactCurrency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
})
const shortDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const longDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' })

// ---------------------------------------------------------------- small pieces

export function Tile({ label, value, note, tone }: { label: string; value: string; note?: ReactNode; tone?: 'warning' }) {
  return (
    <div className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={cx('mt-2 text-2xl font-semibold tracking-tight tabular-nums', tone === 'warning' && 'text-warning')}>{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  )
}

export function Tabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: Array<{ id: T; label: string }>
  value: T
  onChange: (id: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">
      <div className="inline-flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={o.id === value}
            onClick={() => onChange(o.id)}
            className={cx(
              'h-9 cursor-pointer rounded-[7px] px-3 text-sm font-medium whitespace-nowrap transition',
              o.id === value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Pager({ meta, onPage }: { meta?: PageMeta; onPage: (page: number) => void }) {
  if (!meta || meta.totalPages <= 1) return null
  return (
    <nav aria-label="Paginação" className="mt-4 flex items-center justify-end gap-2 text-sm">
      <span className="mr-2 text-muted">
        Página {meta.page} de {meta.totalPages}
      </span>
      <Button variant="outline" size="sm" aria-label="Página anterior" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} icon={<ChevronLeft className="size-4" />} />
      <Button variant="outline" size="sm" aria-label="Próxima página" disabled={meta.page >= meta.totalPages} onClick={() => onPage(meta.page + 1)} icon={<ChevronRight className="size-4" />} />
    </nav>
  )
}

/** Text input that reports its value after a short pause. */
export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [text, setText] = useState(value)
  useEffect(() => {
    if (text === value) return
    const t = setTimeout(() => onChange(text), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  return (
    <TextField aria-label={placeholder} type="search" placeholder={placeholder} icon={<Search />} value={text} onChange={(e) => setText(e.target.value)} />
  )
}

export function TableCard({ children }: { children: ReactNode }) {
  return (
    <div className="shadow-card overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface">
      <table className="w-full text-sm">{children}</table>
    </div>
  )
}

export const th = 'px-4 py-3 text-left font-medium text-muted whitespace-nowrap'
export const td = 'px-4 py-3 align-middle'

// ---------------------------------------------------------------- dashboard

const PERIODS = [
  { id: '7', label: '7 dias' },
  { id: '30', label: '30 dias' },
  { id: '90', label: '90 dias' },
] as const

export function StoreDashboard({ base, extra }: { base: PanelBase; extra?: ReactNode }) {
  const [days, setDays] = useState<'7' | '30' | '90'>('30')
  const stats = useQuery({ ...panelStatsQuery(base, Number(days)), placeholderData: keepPreviousData })
  const s = stats.data
  const admin = base === 'admin/store'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs label="Período" options={[...PERIODS]} value={days} onChange={setDays} />
        {stats.isFetching && <span className="text-xs text-muted">Atualizando…</span>}
      </div>

      {stats.isPending ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : stats.isError ? (
        <ErrorState message={errorMessage(stats.error)} onRetry={() => stats.refetch()} />
      ) : (
        <>
          <section aria-label="Vendas" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Vendas" value={money(s!.revenueCents)} note={`${s!.orders} ${s!.orders === 1 ? 'pedido pago' : 'pedidos pagos'}`} />
            {admin ? (
              <Tile label="Comissões da plataforma" value={money(s!.commissionCents)} note="Sobre vendas de parceiros" />
            ) : (
              <Tile label="Você recebe" value={money(s!.netCents)} note={`Comissão: ${money(s!.commissionCents)}`} />
            )}
            <Tile label="Ticket médio" value={money(s!.averageCents)} note={`${s!.itemsSold} itens vendidos`} />
            <Tile
              label="A enviar"
              value={String(s!.pendingShipment)}
              tone={s!.pendingShipment ? 'warning' : undefined}
              note={s!.pendingShipment ? 'Pedidos pagos aguardando envio' : 'Nenhum envio pendente'}
            />
          </section>
          <section aria-label="Catálogo" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Tile label="Produtos" value={String(s!.products)} />
            <Tile label="Publicados" value={String(s!.published)} />
            <Tile label="Aguardando aprovação" value={String(s!.awaitingReview)} tone={admin && s!.awaitingReview ? 'warning' : undefined} />
            <Tile label="Estoque baixo" value={String(s!.lowStock)} tone={s!.lowStock ? 'warning' : undefined} note="Publicados com até 5 unidades" />
          </section>

          {extra}

          <div className="grid gap-4 xl:grid-cols-2">
            <BarChart
              title="Pedidos pagos"
              format={(v) => (Number.isInteger(v) ? String(v) : '')}
              bars={s!.series.map((p) => ({ key: p.date, label: shortDate.format(new Date(p.date)), title: longDate.format(new Date(p.date)), value: p.orders }))}
            />
            <BarChart
              title="Vendas"
              format={(v) => compactCurrency.format(v)}
              bars={s!.series.map((p) => ({ key: p.date, label: shortDate.format(new Date(p.date)), title: longDate.format(new Date(p.date)), value: p.revenueCents / 100 }))}
            />
          </div>

          <section className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <p className="mb-4 flex items-center gap-2 font-semibold">
              <Trophy className="size-5 text-primary" /> Mais vendidos no período
            </p>
            {s!.topProducts.length === 0 ? (
              <EmptyState title="Nenhuma venda no período" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted">
                      <th className="w-10 py-2 font-medium">#</th>
                      <th className="py-2 font-medium">Produto</th>
                      <th className="py-2 text-right font-medium">Unidades</th>
                      <th className="py-2 text-right font-medium">Vendas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s!.topProducts.map((p, i) => (
                      <tr key={p.productId} className="border-t border-border">
                        <td className="py-3 font-semibold text-muted">{i + 1}</td>
                        <td className="py-3 font-medium">{p.name}</td>
                        <td className="py-3 text-right tabular-nums">{p.quantity}</td>
                        <td className="py-3 text-right tabular-nums">{money(p.revenueCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- products table

const STATUS_TABS: Array<{ id: '' | ProductStatus; label: string }> = [
  { id: '', label: 'Todos' },
  { id: 'published', label: 'Publicados' },
  { id: 'pending_review', label: 'Em análise' },
  { id: 'draft', label: 'Rascunhos' },
  { id: 'inactive', label: 'Inativos' },
]

export function ProductsTable({
  base,
  sellerFilter,
  initialStatus = '',
}: {
  base: PanelBase
  /** Admin only: a seller select. */
  sellerFilter?: Array<{ id: string; name: string }>
  initialStatus?: '' | ProductStatus
}) {
  const [status, setStatus] = useState<'' | ProductStatus>(initialStatus)
  const [q, setQ] = useState('')
  const [sellerId, setSellerId] = useState('')
  const [page, setPage] = useState(1)
  const list = useQuery(panelProductsQuery(base, { q, status, sellerId }, page))
  const admin = base === 'admin/store'
  const detail = admin ? '/admin/store/products/$productId' : '/sponsor/products/$productId'

  useEffect(() => setPage(1), [status, q, sellerId])

  return (
    <div className="space-y-4">
      <Tabs label="Situação" options={STATUS_TABS} value={status} onChange={setStatus} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <SearchInput value={q} onChange={setQ} placeholder="Buscar por nome, código ou marca" />
        </div>
        {sellerFilter && (
          <select
            aria-label="Vendedor"
            value={sellerId}
            onChange={(e) => setSellerId(e.target.value)}
            className="h-12 rounded-[var(--radius-control)] border border-border bg-surface px-3 text-sm text-fg outline-none focus:border-primary"
          >
            <option value="">Todos os vendedores</option>
            {sellerFilter.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {list.isPending ? (
        <Skeleton className="h-80" />
      ) : list.isError ? (
        <ErrorState message={errorMessage(list.error)} onRetry={() => list.refetch()} />
      ) : list.data.data.length === 0 ? (
        <EmptyState icon={<Package />} title="Nenhum produto aqui" message={q ? 'Tente outra busca.' : undefined} />
      ) : (
        <>
          <TableCard>
            <thead>
              <tr className="border-b border-border">
                <th className={th}>Produto</th>
                {admin && <th className={th}>Vendedor</th>}
                <th className={cx(th, 'text-right')}>Preço</th>
                <th className={cx(th, 'text-right')}>Estoque</th>
                <th className={cx(th, 'text-right')}>Vendidos</th>
                <th className={th}>Situação</th>
              </tr>
            </thead>
            <tbody className={cx(list.isPlaceholderData && 'opacity-60')}>
              {list.data.data.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-b-0 hover:bg-elevated/50">
                  <td className={td}>
                    <Link to={detail} params={{ productId: p.id }} className="flex items-center gap-3">
                      <span className="size-11 shrink-0 overflow-hidden rounded-[7px] border border-border">
                        <ProductImage product={p} />
                      </span>
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-semibold hover:underline">{p.name}</span>
                        <span className="text-xs text-muted">
                          {p.sku}
                          {p.featured && ' · Destaque'}
                          {p.sponsored && ' · Patrocinado'}
                        </span>
                      </span>
                    </Link>
                  </td>
                  {admin && <td className={cx(td, 'whitespace-nowrap text-muted')}>{p.seller?.name}</td>}
                  <td className={cx(td, 'text-right tabular-nums')}>{money(p.priceCents)}</td>
                  <td className={cx(td, 'text-right tabular-nums', p.stock <= 5 && 'font-semibold text-warning')}>{p.stock}</td>
                  <td className={cx(td, 'text-right tabular-nums')}>{p.soldCount}</td>
                  <td className={td}>
                    <Badge tone={productStatusTone[p.status]}>{productStatusLabel[p.status]}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableCard>
          <Pager meta={list.data.meta} onPage={setPage} />
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- fulfillment

/** Next forward step of a delivery, or undefined at the end. */
export const nextStep = (s: FulfillmentStatus) => {
  const i = FULFILLMENT_FLOW.indexOf(s)
  return i >= 0 && i < FULFILLMENT_FLOW.length - 1 ? FULFILLMENT_FLOW[i + 1] : undefined
}

const stepAction: Partial<Record<FulfillmentStatus, string>> = {
  processing: 'Começar separação',
  shipped: 'Marcar como enviado',
  delivered: 'Confirmar entrega',
}

/** Moves one seller's delivery forward; shipping asks for the tracking code. */
export function FulfillmentControl({
  base,
  sellerOrder: so,
  onCancel,
}: {
  base: PanelBase
  sellerOrder: SellerOrder
  /** Admin only: cancel and refund this part. */
  onCancel?: () => void
}) {
  const update = useUpdateDelivery(base)
  const toast = useToast()
  const [tracking, setTracking] = useState(so.trackingCode)
  const next = nextStep(so.status)
  const orderPaid = so.order ? so.order.status !== 'pending_payment' && so.order.status !== 'cancelled' : true

  if (!orderPaid || so.status === 'cancelled') return null

  const save = (status: FulfillmentStatus) =>
    update.mutate(
      { id: so.id, status, trackingCode: status === 'shipped' ? tracking.trim() : undefined },
      {
        onSuccess: () => toast(`Pedido ${fulfillmentLabel[status].toLowerCase()}`, 'success'),
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )

  return (
    <div className="space-y-3">
      {next === 'shipped' && (
        <TextField
          label="Código de rastreio"
          hint="Opcional. O comprador vê o código no pedido."
          value={tracking}
          maxLength={60}
          onChange={(e) => setTracking(e.target.value)}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {next && (
          <Button size="md" loading={update.isPending} onClick={() => save(next)}>
            {stepAction[next]}
          </Button>
        )}
        {onCancel && (so.status === 'pending' || so.status === 'processing') && (
          <Button size="md" variant="destructive" disabled={update.isPending} onClick={onCancel}>
            Cancelar e reembolsar esta parte
          </Button>
        )}
      </div>
    </div>
  )
}

export function NewProductLink({ to }: { to: '/sponsor/products/new' | '/admin/store/products/new' }) {
  return (
    <Link to={to} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-[var(--radius-control)] bg-primary px-4 text-sm font-semibold text-white shadow-card hover:bg-primary-dark">
      <Plus className="size-4" /> <span className="hidden sm:inline">Novo produto</span>
    </Link>
  )
}
