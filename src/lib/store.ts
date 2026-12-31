// Store (marketplace): types, labels and TanStack Query hooks. Money is in
// cents here, unlike the service orders.
import {
  infiniteQueryOptions,
  keepPreviousData,
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { api } from './api'
import { fmt } from './format'
import { useIdempotencyKey } from './queries'
import type { OnlinePaymentMethod, PaymentState, Role } from './models'
import { m } from '~/paraglide/messages'

// ---------------------------------------------------------------- types

export type SellerKind = 'platform' | 'sponsor'
export type SellerStatus = 'active' | 'suspended'

export interface SellerSummary {
  id: string
  name: string
  slug: string
  kind: SellerKind
}

export interface Seller extends SellerSummary {
  email: string
  phone: string
  document: string
  status: SellerStatus
  commissionPercent: number
  plan: string
  createdAt: string
  productCount: number
  members?: Array<{ id: string; name: string; email: string }>
}

export interface Category {
  id: string
  parentId: string | null
  name: string
  slug: string
  position: number
  active: boolean
  children?: Category[]
}

export type ProductStatus = 'draft' | 'pending_review' | 'published' | 'inactive'

export interface ProductSpec {
  label: string
  value: string
}

export interface Product {
  id: string
  slug: string
  sku: string
  name: string
  summary: string
  description: string
  brand: string
  priceCents: number
  compareAtPriceCents: number
  stock: number
  status: ProductStatus
  featured: boolean
  sponsored: boolean
  specs: ProductSpec[]
  /** API paths; load with mediaUrl(). The first one is the cover. */
  images: string[]
  soldCount: number
  categoryId: string
  category?: Category
  seller?: SellerSummary
  approvedAt?: string
  publishedAt?: string
  createdAt: string
  updatedAt: string
}

export interface ProductFacets {
  brands: Array<{ brand: string; count: number }>
  minPriceCents: number
  maxPriceCents: number
}

export interface CartLine {
  product: Product
  quantity: number
  problem?: string
  totalCents: number
}

export interface Cart {
  items: CartLine[]
  itemCount: number
  subtotalCents: number
  canCheckout: boolean
}

export type StoreOrderStatus = 'pending_payment' | 'paid' | 'completed' | 'cancelled'
export type FulfillmentStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'

export interface StoreOrderItem {
  id: string
  productId: string
  productName: string
  sku: string
  image?: string
  unitPriceCents: number
  quantity: number
  totalCents: number
}

export interface ShippingAddress {
  label: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
  zip: string
}

export interface SellerOrder {
  id: string
  storeOrderId: string
  seller?: SellerSummary
  status: FulfillmentStatus
  subtotalCents: number
  commissionCents: number
  sellerAmountCents: number
  trackingCode: string
  shippedAt?: string
  deliveredAt?: string
  createdAt: string
  items: StoreOrderItem[]
  order?: StoreOrder
}

export interface StoreOrder {
  id: string
  status: StoreOrderStatus
  subtotalCents: number
  shippingCents: number
  totalCents: number
  paymentMethod: OnlinePaymentMethod
  paymentStatus: PaymentState
  paidAt?: string
  cancelledAt?: string
  shippingAddress: ShippingAddress
  createdAt: string
  buyer?: { id: string; name: string; phone: string }
  sellerOrders?: SellerOrder[]
  itemCount: number
}

export interface StoreCheckout {
  order: StoreOrder
  clientSecret?: string
  publishableKey?: string
}

export interface StoreStats {
  orders: number
  revenueCents: number
  commissionCents: number
  netCents: number
  itemsSold: number
  averageCents: number
  pendingShipment: number
  products: number
  published: number
  lowStock: number
  awaitingReview: number
  series: Array<{ date: string; orders: number; revenueCents: number }>
  topProducts: Array<{ productId: string; name: string; quantity: number; revenueCents: number }>
}

export interface ProductChange {
  id: string
  action: string
  changes: Record<string, unknown> | null
  actorName: string
  createdAt: string
}

// ---------------------------------------------------------------- labels and helpers

export const money = (cents: number) => fmt.currency(cents / 100)

/** "49,90" or "49.90" typed in a form → cents; NaN when invalid. */
export const parseMoney = (value: string) => {
  const clean = value.replace(/[^\d,.]/g, '')
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean
  const n = Number(normalized)
  return normalized && Number.isFinite(n) ? Math.round(n * 100) : NaN
}

/** Cents → "49,90" for an input. */
export const moneyInput = (cents: number) => (cents ? (cents / 100).toFixed(2).replace('.', ',') : '')

export const discountPercent = (p: Pick<Product, 'priceCents' | 'compareAtPriceCents'>) =>
  p.compareAtPriceCents > p.priceCents ? Math.round((1 - p.priceCents / p.compareAtPriceCents) * 100) : 0

export const productStatusLabel: Record<ProductStatus, string> = {
  get draft() { return m.draft() },
  get pending_review() { return m.waiting_for_approval() },
  get published() { return m.published_2() },
  get inactive() { return m.inactive_2() },
}

export const productStatusTone: Record<ProductStatus, 'neutral' | 'warning' | 'success' | 'error'> = {
  draft: 'neutral',
  pending_review: 'warning',
  published: 'success',
  inactive: 'error',
}

export const orderStatusLabel: Record<StoreOrderStatus, string> = {
  get pending_payment() { return m.waiting_for_payment() },
  get paid() { return m.paid() },
  get completed() { return m.delivered_2() },
  get cancelled() { return m.cancelled_2() },
}

export const orderStatusTone: Record<StoreOrderStatus, 'warning' | 'primary' | 'success' | 'error'> = {
  pending_payment: 'warning',
  paid: 'primary',
  completed: 'success',
  cancelled: 'error',
}

export const fulfillmentLabel: Record<FulfillmentStatus, string> = {
  get pending() { return m.waiting_to_be_packed() },
  get processing() { return m.being_packed() },
  get shipped() { return m.shipped_2() },
  get delivered() { return m.delivered_2() },
  get cancelled() { return m.cancelled_2() },
}

export const fulfillmentTone: Record<FulfillmentStatus, 'warning' | 'primary' | 'success' | 'error' | 'neutral'> = {
  pending: 'warning',
  processing: 'primary',
  shipped: 'primary',
  delivered: 'success',
  cancelled: 'error',
}

export const FULFILLMENT_FLOW: FulfillmentStatus[] = ['pending', 'processing', 'shipped', 'delivered']

export const SORTS = {
  get relevance() { return m.relevance() },
  get best_selling() { return m.best_sellers() },
  get newest() { return m.newest() },
  get price_asc() { return m.lowest_price() },
  get price_desc() { return m.highest_price() },
} as const
export type StoreSort = keyof typeof SORTS

/** Buyers: who may use the cart and checkout. */
export const canBuy = (role?: Role) => role === 'customer' || role === 'provider'

export interface ProductFilters {
  q?: string
  category?: string
  brand?: string[]
  minPrice?: number
  maxPrice?: number
  inStock?: boolean
  sort?: StoreSort
}

function filterParams(f: ProductFilters & { status?: string; sellerId?: string }) {
  const p = new URLSearchParams()
  if (f.q?.trim()) p.set('q', f.q.trim())
  if (f.category) p.set('category', f.category)
  if (f.brand?.length) p.set('brand', f.brand.join(','))
  if (f.minPrice) p.set('minPrice', String(f.minPrice))
  if (f.maxPrice) p.set('maxPrice', String(f.maxPrice))
  if (f.inStock) p.set('inStock', 'true')
  if (f.sort && f.sort !== 'relevance') p.set('sort', f.sort)
  if (f.status) p.set('status', f.status)
  if (f.sellerId) p.set('sellerId', f.sellerId)
  return p
}

// ---------------------------------------------------------------- keys

export const storeKeys = {
  all: ['store'] as const,
  categories: ['store', 'categories'] as const,
  cart: ['store', 'cart'] as const,
  orders: ['store', 'orders'] as const,
  order: (id: string) => ['store', 'orders', id] as const,
  panel: (base: PanelBase) => ['store-panel', base] as const,
}

// ---------------------------------------------------------------- public catalog

export const storeCategoriesQuery = queryOptions({
  queryKey: storeKeys.categories,
  queryFn: () => api.get<Category[]>('store/categories'),
  staleTime: 10 * 60_000,
})

export const storeFeaturedQuery = queryOptions({
  queryKey: ['store', 'featured'],
  queryFn: () => api.get<Product[]>('store/featured'),
  staleTime: 60_000,
})

const PAGE_SIZE = 24

export const storeProductsQuery = (f: ProductFilters) =>
  infiniteQueryOptions({
    queryKey: ['store', 'products', f],
    queryFn: ({ pageParam }) => {
      const p = filterParams(f)
      p.set('page', String(pageParam))
      p.set('pageSize', String(PAGE_SIZE))
      return api.page<Product>(`store/products?${p}`)
    },
    initialPageParam: 1,
    getNextPageParam: (last) => (last.meta.page < last.meta.totalPages ? last.meta.page + 1 : undefined),
    placeholderData: keepPreviousData,
  })

export const storeFacetsQuery = (f: ProductFilters) =>
  queryOptions({
    queryKey: ['store', 'facets', { q: f.q, category: f.category, inStock: f.inStock, brand: f.brand }],
    queryFn: () => api.get<ProductFacets>(`store/products/facets?${filterParams({ ...f, minPrice: 0, maxPrice: 0 })}`),
    placeholderData: keepPreviousData,
  })

export const storeProductQuery = (slug: string) =>
  queryOptions({
    queryKey: ['store', 'product', slug],
    queryFn: () => api.get<{ product: Product; related: Product[] }>(`store/products/${encodeURIComponent(slug)}`),
  })

// ---------------------------------------------------------------- cart and orders

export const cartQuery = queryOptions({
  queryKey: storeKeys.cart,
  queryFn: () => api.get<Cart>('store/cart'),
})

export function useSetCartItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      api.put<Cart>(`store/cart/items/${productId}`, { quantity }),
    onSuccess: (cart) => qc.setQueryData(storeKeys.cart, cart),
  })
}

export function useClearCart() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.delete<Cart>('store/cart'),
    onSuccess: (cart) => qc.setQueryData(storeKeys.cart, cart),
  })
}

export function useCheckout() {
  const qc = useQueryClient()
  const idem = useIdempotencyKey()
  return useMutation({
    mutationFn: (input: { addressId: string; paymentMethod: OnlinePaymentMethod }) =>
      api.post<StoreCheckout>('store/checkout', input, idem.headers),
    onSuccess: (out) => {
      idem.renew()
      qc.invalidateQueries({ queryKey: storeKeys.cart })
      qc.invalidateQueries({ queryKey: storeKeys.orders })
      qc.invalidateQueries({ queryKey: ['store', 'products'] })
      qc.setQueryData(storeKeys.order(out.order.id), out.order)
    },
  })
}

export const storeOrdersQuery = queryOptions({
  queryKey: storeKeys.orders,
  queryFn: () => api.page<StoreOrder>('store/orders?pageSize=50'),
})

export const storeOrderQuery = (id: string) =>
  queryOptions({
    queryKey: storeKeys.order(id),
    queryFn: () => api.get<StoreOrder>(`store/orders/${id}`),
  })

export function usePayStoreOrder(id: string) {
  return useMutation({
    mutationFn: (paymentMethod: OnlinePaymentMethod) => api.post<StoreCheckout>(`store/orders/${id}/pay`, { paymentMethod }),
  })
}

export function useCancelStoreOrder(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post<StoreOrder>(`store/orders/${id}/cancel`),
    onSuccess: (order) => {
      qc.setQueryData(storeKeys.order(id), order)
      qc.invalidateQueries({ queryKey: storeKeys.orders })
    },
  })
}

// ---------------------------------------------------------------- panels (admin and sponsor)

/** API prefix of a panel: the admin store or the sponsor's own seller. */
export type PanelBase = 'admin/store' | 'sponsor'

export const panelProductsQuery = (
  base: PanelBase,
  f: ProductFilters & { status?: string; sellerId?: string },
  page: number,
) =>
  queryOptions({
    queryKey: [...storeKeys.panel(base), 'products', f, page],
    queryFn: () => {
      const p = filterParams(f)
      p.set('page', String(page))
      p.set('pageSize', '20')
      return api.page<Product>(`${base}/products?${p}`)
    },
    placeholderData: keepPreviousData,
  })

export const panelProductQuery = (base: PanelBase, id: string) =>
  queryOptions({
    queryKey: [...storeKeys.panel(base), 'product', id],
    queryFn: () => api.get<Product>(`${base}/products/${id}`),
  })

export const productHistoryQuery = (base: PanelBase, id: string) =>
  queryOptions({
    queryKey: [...storeKeys.panel(base), 'product', id, 'history'],
    queryFn: () => api.get<ProductChange[]>(`${base}/products/${id}/history`),
  })

export interface ProductInput {
  name?: string
  sku?: string
  categoryId?: string
  summary?: string
  description?: string
  brand?: string
  priceCents?: number
  compareAtPriceCents?: number
  stock?: number
  specs?: ProductSpec[]
  featured?: boolean
  sponsored?: boolean
  sellerId?: string
}

/** Every product change refreshes the panel and the public catalog. */
function usePanelMutation<TIn, TOut>(base: PanelBase, fn: (input: TIn) => Promise<TOut>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: storeKeys.panel(base) })
      qc.invalidateQueries({ queryKey: storeKeys.all })
    },
  })
}

export const useSaveProduct = (base: PanelBase, id?: string) =>
  usePanelMutation(base, (input: ProductInput) =>
    id ? api.patch<Product>(`${base}/products/${id}`, input) : api.post<Product>(`${base}/products`, input),
  )

export const useProductStatus = (base: PanelBase, id: string) =>
  usePanelMutation(base, (status: ProductStatus) => api.post<Product>(`${base}/products/${id}/status`, { status }))

export const useDeleteProduct = (base: PanelBase) =>
  usePanelMutation(base, (id: string) => api.delete(`${base}/products/${id}`))

export const useUploadProductImages = (base: PanelBase, id: string) =>
  usePanelMutation(base, (files: File[]) => {
    const form = new FormData()
    for (const f of files) form.append('images', f)
    return api.upload<Product>(`${base}/products/${id}/images`, form)
  })

export const useDeleteProductImage = (base: PanelBase, id: string) =>
  usePanelMutation(base, (index: number) => api.delete<Product>(`${base}/products/${id}/images/${index}`))

export const useReorderProductImages = (base: PanelBase, id: string) =>
  usePanelMutation(base, (order: number[]) => api.put<Product>(`${base}/products/${id}/images/order`, { order }))

export const panelDeliveriesQuery = (base: PanelBase, status: string, page: number) =>
  queryOptions({
    queryKey: [...storeKeys.panel(base), 'deliveries', status, page],
    queryFn: () =>
      api.page<SellerOrder>(`${base}/deliveries?page=${page}&pageSize=20${status ? `&status=${status}` : ''}`),
    placeholderData: keepPreviousData,
  })

export const panelDeliveryQuery = (base: PanelBase, id: string) =>
  queryOptions({
    queryKey: [...storeKeys.panel(base), 'delivery', id],
    queryFn: () => api.get<SellerOrder>(`${base}/deliveries/${id}`),
  })

export const useUpdateDelivery = (base: PanelBase) =>
  usePanelMutation(base, ({ id, status, trackingCode }: { id: string; status: FulfillmentStatus; trackingCode?: string }) =>
    api.post<SellerOrder>(`${base}/deliveries/${id}/status`, { status, trackingCode }),
  )

export const panelStatsQuery = (base: PanelBase, days: number) =>
  queryOptions({
    queryKey: [...storeKeys.panel(base), 'stats', days],
    queryFn: () => api.get<StoreStats>(`${base}/stats?days=${days}`),
    placeholderData: keepPreviousData,
  })

export const sponsorMeQuery = queryOptions({
  queryKey: ['store-panel', 'sponsor', 'me'],
  queryFn: () => api.get<Seller>('sponsor/me'),
  staleTime: 5 * 60_000,
})

// ---------------------------------------------------------------- admin only

export const adminCategoriesQuery = queryOptions({
  queryKey: ['store-panel', 'admin/store', 'categories'],
  queryFn: () => api.get<Category[]>('admin/store/categories'),
})

export const useSaveCategory = () =>
  usePanelMutation('admin/store', ({ id, ...input }: { id?: string; name?: string; parentId?: string; position?: number; active?: boolean }) =>
    id ? api.patch<Category>(`admin/store/categories/${id}`, input) : api.post<Category>('admin/store/categories', input),
  )

export const useDeleteCategory = () =>
  usePanelMutation('admin/store', (id: string) => api.delete(`admin/store/categories/${id}`))

export const adminSellersQuery = queryOptions({
  queryKey: ['store-panel', 'admin/store', 'sellers'],
  queryFn: () => api.get<Seller[]>('admin/store/sellers'),
})

export interface SellerInput {
  name?: string
  email?: string
  phone?: string
  document?: string
  status?: SellerStatus
  commissionPercent?: number
  plan?: string
}

export const useCreateSponsor = () =>
  usePanelMutation('admin/store', (input: SellerInput & { ownerName: string; ownerEmail: string; ownerPassword: string }) =>
    api.post<Seller>('admin/store/sellers', input),
  )

export const useUpdateSeller = () =>
  usePanelMutation('admin/store', ({ id, ...input }: SellerInput & { id: string }) =>
    api.patch<Seller>(`admin/store/sellers/${id}`, input),
  )

export const adminStoreOrdersQuery = (status: string, q: string, page: number) =>
  queryOptions({
    queryKey: ['store-panel', 'admin/store', 'orders', status, q, page],
    queryFn: () => {
      const p = new URLSearchParams({ page: String(page), pageSize: '20' })
      if (status) p.set('status', status)
      if (q.trim()) p.set('q', q.trim())
      return api.page<StoreOrder>(`admin/store/orders?${p}`)
    },
    placeholderData: keepPreviousData,
  })

export const adminStoreOrderQuery = (id: string) =>
  queryOptions({
    queryKey: ['store-panel', 'admin/store', 'order', id],
    queryFn: () => api.get<StoreOrder>(`admin/store/orders/${id}`),
  })

export const useAdminCancelStoreOrder = () =>
  usePanelMutation('admin/store', (id: string) => api.post<StoreOrder>(`admin/store/orders/${id}/cancel`))
