// TanStack Query definitions: the web counterpart of the Flutter repositories
// and Riverpod controllers (features/*/data/api_*.dart).
import { useState } from 'react'
import { keepPreviousData, queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchFipeBrands, fetchFipeModels } from '~/server/fipe'
import { fetchSessionUser } from '~/server/session'
import { api } from './api'
import type {
  Address,
  AddressInput,
  AdminStats,
  AppConfig,
  Catalog,
  CepInfo,
  CompletionDispute,
  Country,
  Coupon,
  Goal,
  GoalInput,
  ProviderGoals,
  CouponInput,
  CouponResult,
  CreateOrderInput,
  CreateDetailOrderInput,
  DetailShop,
  DetailShopCard,
  DetailShopInput,
  DetailShopSettings,
  DetailShopStatus,
  QuoteInput,
  EarningsSummary,
  OnlinePaymentMethod,
  Order,
  PayoutPreview,
  PayoutStatus,
  PixKeyType,
  WalletPayout,
  WalletSummary,
  OrderQuote,
  OrderQuoteInput,
  OrderStatus,
  Payment,
  PaymentIntentResponse,
  Place,
  PlaceSuggestion,
  PriceChange,
  Pricing,
  PricingCountryInput,
  PricingInput,
  PricingPreview,
  Review,
  Role,
  StatsGroupBy,
  TimeSlot,
  Tutorial,
  User,
  Vehicle,
  VehicleInput,
  Washer,
} from './models'
import { isActiveStatus, isClosedStatus } from './models'

export const keys = {
  session: ['session'] as const,
  config: ['config'] as const,
  catalog: ['catalog'] as const,
  pricing: ['admin', 'pricing'] as const,
  timeSlots: (date: string) => ['catalog', 'time-slots', date] as const,
  vehicles: ['vehicles'] as const,
  addresses: ['addresses'] as const,
  orders: ['orders'] as const,
  order: (id: string) => ['orders', id] as const,
  washer: ['washer'] as const,
  adminStats: (from: string, to: string, groupBy: string, currency: string) => ['admin', 'stats', from, to, groupBy, currency] as const,
}

// ---------------------------------------------------------------- queries

export const sessionQuery = queryOptions({
  queryKey: keys.session,
  queryFn: () => fetchSessionUser(),
  staleTime: 5 * 60_000,
})

export const configQuery = queryOptions({
  queryKey: keys.config,
  queryFn: () => api.get<AppConfig>('config'),
  staleTime: 60 * 60_000,
})

/** Keyed by role: a customer who becomes a Washer gets the Washer list. */
export const tutorialsQuery = (role: Role) =>
  queryOptions({
    queryKey: ['tutorials', role] as const,
    queryFn: () => api.get<Tutorial[]>('tutorials'),
    staleTime: Infinity,
  })

// Prices change at any moment: read them again on every screen and on focus.
const livePrices = { staleTime: 10_000, refetchOnWindowFocus: 'always' } as const

export const catalogQuery = (country: string) =>
  queryOptions({
    queryKey: [...keys.catalog, country] as const,
    queryFn: () => api.get<Catalog>(`catalog?country=${country}`),
    ...livePrices,
  })

export const countriesQuery = queryOptions({
  queryKey: ['countries'] as const,
  queryFn: () => api.get<Country[]>('countries'),
  ...livePrices,
})

export const orderQuoteQuery = (input: OrderQuoteInput) =>
  queryOptions({
    queryKey: [...keys.catalog, 'quote', input] as const,
    queryFn: () => api.post<OrderQuote>('orders/quote', input),
    ...livePrices,
    staleTime: 0,
    retry: false,
  })

// FIPE suggestions for the vehicle form (server functions, cached on the server).
export const fipeBrandsQuery = queryOptions({
  queryKey: ['fipe', 'brands'] as const,
  queryFn: () => fetchFipeBrands(),
  staleTime: Infinity,
  retry: 1,
})

export const fipeModelsQuery = (brandCode: string) =>
  queryOptions({
    queryKey: ['fipe', 'models', brandCode] as const,
    queryFn: () => fetchFipeModels({ data: brandCode }),
    staleTime: Infinity,
    retry: 1,
  })

export const timeSlotsQuery = (date: string) =>
  queryOptions({
    queryKey: keys.timeSlots(date),
    queryFn: () =>
      api.get<TimeSlot[]>(
        `catalog/time-slots?${new URLSearchParams({ date, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })}`,
      ),
    staleTime: 60_000,
  })

export const vehiclesQuery = queryOptions({
  queryKey: keys.vehicles,
  queryFn: () => api.get<Vehicle[]>('vehicles'),
})

export const addressesQuery = queryOptions({
  queryKey: keys.addresses,
  queryFn: () => api.get<Address[]>('addresses'),
})

export const ordersQuery = queryOptions({
  queryKey: keys.orders,
  queryFn: () => api.get<Order[]>('orders?pageSize=100'),
})

export const orderQuery = (id: string) =>
  queryOptions({
    queryKey: keys.order(id),
    queryFn: () => api.get<Order>(`orders/${id}`),
  })

/** Order payment; the API refreshes an open Stripe intent before answering. */
export const orderPaymentQuery = (orderId: string) =>
  queryOptions({
    queryKey: [...keys.order(orderId), 'payment'] as const,
    queryFn: () => api.get<Payment>(`orders/${orderId}/payment`),
    retry: false,
  })

export function useCreatePaymentIntent(orderId: string) {
  return useMutation({
    mutationFn: (method: OnlinePaymentMethod) =>
      api.post<PaymentIntentResponse>(`orders/${orderId}/payment-intent`, { method }),
  })
}

export const lookupCep = (cep: string) => api.get<CepInfo>(`cep/${cep.replace(/\D/g, '')}`)

export const placesQuery = (country: string, kind: 'postal_code' | 'address', q: string, session: string) =>
  queryOptions({
    queryKey: ['places', country, kind, q] as const,
    queryFn: () => api.get<PlaceSuggestion[]>(`places?${new URLSearchParams({ country, kind, q: q.slice(0, 120), session })}`),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    retry: false,
  })

export const getPlace = (id: string, session: string) =>
  api.get<Place>(`places/${encodeURIComponent(id)}?${new URLSearchParams({ session })}`)

export const validateCoupon = (code: string) =>
  api.post<CouponResult>('catalog/coupons/validate', { code: code.trim().toUpperCase() })

// ---------------------------------------------------------------- auth

export function useLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      api.post<{ user: User }>('auth/login', input),
    onSuccess: ({ user }) => qc.setQueryData(keys.session, user),
  })
}

export function useRegister() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { name: string; email: string; phone: string; password: string; role: 'customer' | 'provider' }) =>
      api.post<{ user: User }>('auth/register', input),
    onSuccess: ({ user }) => qc.setQueryData(keys.session, user),
  })
}

/** Google sign-in: customers only (the API refuses any other role). */
export function useGoogleLogin() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (idToken: string) => api.post<{ user: User }>('auth/google', { idToken, role: 'customer' }),
    onSuccess: ({ user }) => qc.setQueryData(keys.session, user),
  })
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) =>
      api.post<{ message: string; resetCode?: string }>('auth/forgot-password', { email }),
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: (input: { email: string; code: string; newPassword: string }) =>
      api.post('auth/reset-password', input),
  })
}

export function useLogout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => api.post('auth/logout'),
    onSettled: () => {
      qc.clear()
      qc.setQueryData(keys.session, null)
    },
  })
}

export function useUpdateProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: { name?: string; phone?: string; tutorialDone?: boolean }) => api.patch<User>('users/me', input),
    onSuccess: (user) => qc.setQueryData(keys.session, user),
  })
}

/** Uploads (File) or removes (null) the profile photo. */
export function useProfilePhoto() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File | null) => {
      if (!file) return api.delete<User>('users/me/photo')
      const form = new FormData()
      form.append('photo', file)
      return api.put<User>('users/me/photo', form)
    },
    onSuccess: (user) => qc.setQueryData(keys.session, user),
  })
}

// ---------------------------------------------------------------- vehicles

export function useSaveVehicle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: VehicleInput & { id?: string }) =>
      id ? api.put<Vehicle>(`vehicles/${id}`, input) : api.post<Vehicle>('vehicles', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.vehicles }),
  })
}

export function useDeleteVehicle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`vehicles/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.vehicles }),
  })
}

export function useSetPrimaryVehicle() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.post<Vehicle>(`vehicles/${id}/primary`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.vehicles }),
  })
}

// ---------------------------------------------------------------- addresses

export function useSaveAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...input }: AddressInput & { id?: string }) =>
      id ? api.put<Address>(`addresses/${id}`, input) : api.post<Address>('addresses', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.addresses }),
  })
}

export function useDeleteAddress() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.delete(`addresses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.addresses }),
  })
}

// ---------------------------------------------------------------- orders

/**
 * One Idempotency-Key per attempt: a retry after a lost response (or a double
 * submit) returns the order already created; a new key comes after a success.
 */
export function useIdempotencyKey() {
  const [key, setKey] = useState(() => crypto.randomUUID())
  return { headers: { 'Idempotency-Key': key }, renew: () => setKey(crypto.randomUUID()) }
}

export function useCreateOrder() {
  const qc = useQueryClient()
  const idem = useIdempotencyKey()
  return useMutation({
    mutationFn: (input: CreateOrderInput) => api.post<Order>('orders', input, idem.headers),
    onSuccess: (order) => {
      idem.renew()
      qc.setQueryData(keys.order(order.id), order)
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

// ---------------------------------------------------------------- detail

/** Approved shops whose Washer is taking work, nearest to the address first. */
/** Shops open and free at pickupAt (now when omitted). */
export const detailShopsQuery = (addressId?: string, pickupAt?: string) =>
  queryOptions({
    queryKey: ['detail-shops', addressId ?? '', pickupAt ?? ''] as const,
    queryFn: () => {
      const q = new URLSearchParams({ timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone })
      if (addressId) q.set('addressId', addressId)
      if (pickupAt) q.set('pickupAt', pickupAt)
      return api.get<DetailShopCard[]>(`detail-shops?${q}`)
    },
  })

export function useCreateDetailOrder() {
  const qc = useQueryClient()
  const idem = useIdempotencyKey()
  return useMutation({
    mutationFn: (input: CreateDetailOrderInput) => api.post<Order>('orders/detail', input, idem.headers),
    onSuccess: (order) => {
      idem.renew()
      qc.setQueryData(keys.order(order.id), order)
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

/** The customer takes the car back after the pickup (no refund). */
export function useRequestReturn() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => api.post<Order>(`orders/${id}/return`),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order)
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

export function useCancelOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason = '' }: { id: string; reason?: string }) =>
      api.post<Order>(`orders/${id}/cancel`, { reason }),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(order.id), order)
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

export function useReviewOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, ...input }: Omit<Review, 'comment'> & { comment?: string }) =>
      api.post<Review>(`orders/${orderId}/review`, input),
    onSuccess: (_review, { orderId }) => {
      qc.invalidateQueries({ queryKey: keys.order(orderId) })
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

export type OrdersTab = 'active' | 'completed' | 'cancelled'

export function filterOrders(orders: Order[], tab: OrdersTab) {
  const match: Record<OrdersTab, (s: OrderStatus) => boolean> = {
    active: isActiveStatus,
    completed: (s) => s === 'completed',
    cancelled: isClosedStatus,
  }
  return orders.filter((o) => match[tab](o.status))
}

// ---------------------------------------------------------------- Washer (provider)

export const washerProfileQuery = queryOptions({
  queryKey: [...keys.washer, 'me'],
  queryFn: () => api.get<Washer>('provider/me'),
})

export const washerJobsQuery = queryOptions({
  queryKey: [...keys.washer, 'jobs'],
  queryFn: () => api.get<Order[]>('provider/orders?pageSize=100'),
})

export const availableJobsQuery = queryOptions({
  queryKey: [...keys.washer, 'available'],
  queryFn: () => api.get<Order[]>('provider/orders/available?pageSize=50'),
})

export const earningsQuery = queryOptions({
  queryKey: [...keys.washer, 'earnings'],
  queryFn: () => api.get<EarningsSummary>('provider/earnings'),
})

/** Every Washer mutation refreshes the Washer area and the cached orders. */
function useWasherMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.washer })
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

export const useSetAvailability = () =>
  useWasherMutation((isAvailable: boolean) => api.post<Washer>('provider/me/availability', { isAvailable }))

export const useSetWasherCountry = () =>
  useWasherMutation((country: string) => api.patch<Washer>('provider/me', { country }))

export const useAcceptJob = () => useWasherMutation((id: string) => api.post<Order>(`orders/${id}/accept`))

export const useAdvanceJob = () => useWasherMutation((id: string) => api.post<Order>(`orders/${id}/advance`))

export const useCompleteJob = (id: string) =>
  useWasherMutation((code: string) => api.post<Order>(`orders/${id}/complete`, { code }))

export const useOpenDispute = (id: string) =>
  useWasherMutation((form: FormData) => api.upload<CompletionDispute>(`orders/${id}/completion-dispute`, form))

/** Before photos (customer) or after photos (Washer); returns the order. */
export function useAddServicePhotos(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (form: FormData) => api.upload<Order>(`orders/${id}/photos`, form),
    onSuccess: (order) => {
      qc.setQueryData(keys.order(id), order)
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

export const walletQuery = queryOptions({
  queryKey: [...keys.washer, 'wallet'],
  queryFn: () => api.get<WalletSummary>('provider/wallet'),
})

export const payoutPreviewQuery = (amountCents: number) =>
  queryOptions({
    queryKey: [...keys.washer, 'wallet', 'preview', amountCents],
    queryFn: () => api.get<PayoutPreview>(`provider/wallet/preview?amountCents=${amountCents}`),
  })

export const useSetPixKey = () =>
  useWasherMutation((input: { keyType: PixKeyType; key: string; password: string }) =>
    api.put<WalletSummary>('provider/pix-key', input),
  )

/** Manual withdrawal; the Idempotency-Key makes a double click one withdrawal. */
export function useRequestPayout() {
  const idem = useIdempotencyKey()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (amountCents: number) => api.post<WalletPayout>('provider/wallet/payouts', { amountCents }, idem.headers),
    onSuccess: () => {
      idem.renew()
      qc.invalidateQueries({ queryKey: keys.washer })
    },
  })
}

export const providerGoalsQuery = queryOptions({
  queryKey: [...keys.washer, 'goals'],
  queryFn: () => api.get<ProviderGoals>('provider/goals'),
})

/** The Washer's detail shop; 404 until they open one. */
export const myDetailShopQuery = queryOptions({
  queryKey: [...keys.washer, 'detail-shop'],
  queryFn: () => api.get<DetailShop>('provider/detail-shop'),
  retry: false,
})

export const useSaveDetailShop = () =>
  useWasherMutation((input: DetailShopInput) => api.put<DetailShop>('provider/detail-shop', input))

/** Hours, drivers and options change at any time, even after approval. */
export const useSaveDetailShopSettings = () =>
  useWasherMutation((input: DetailShopSettings) => api.put<DetailShop>('provider/detail-shop/settings', input))

export const useQuoteJob = (id: string) =>
  useWasherMutation((input: QuoteInput) => api.post<Order>(`orders/${id}/quote`, input))

export const useDeclineJob = (id: string) =>
  useWasherMutation((reason: string) => api.post<Order>(`orders/${id}/decline`, { reason }))

export const sendWasherLocation = (id: string, lat: number, lng: number) =>
  api.post<Order>(`orders/${id}/location`, { lat, lng })

// ---------------------------------------------------------------- Admin

export const adminCouponsQuery = queryOptions({
  queryKey: ['admin', 'coupons'] as const,
  queryFn: () => api.get<Coupon[]>('admin/coupons'),
})

export function useCreateCoupon() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: CouponInput) => api.post<Coupon>('admin/coupons', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminCouponsQuery.queryKey }),
  })
}

export function useSetCouponActive() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.patch<Coupon>(`admin/coupons/${id}`, { active }),
    onSuccess: (coupon) =>
      qc.setQueryData<Coupon[]>(adminCouponsQuery.queryKey, (list) => list?.map((c) => (c.id === coupon.id ? coupon : c))),
  })
}

export const adminGoalsQuery = queryOptions({
  queryKey: ['admin', 'goals'] as const,
  queryFn: () => api.get<Goal[]>('admin/goals'),
})

/** Creates a goal, or replaces it when `id` is given. */
export function useSaveGoal() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: GoalInput }) =>
      id ? api.put<Goal>(`admin/goals/${id}`, input) : api.post<Goal>('admin/goals', input),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminGoalsQuery.queryKey }),
  })
}

export const adminDisputesQuery = (status: 'pending' | 'all') =>
  queryOptions({
    queryKey: ['admin', 'disputes', status] as const,
    queryFn: () => api.get<CompletionDispute[]>(`admin/disputes?status=${status}`),
  })

export function useReviewDispute() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, approve, note }: { id: string; approve: boolean; note: string }) =>
      api.post<CompletionDispute>(`admin/disputes/${id}/${approve ? 'approve' : 'reject'}`, { note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin'] })
      qc.invalidateQueries({ queryKey: keys.orders })
    },
  })
}

export const adminDetailShopsQuery = (status: DetailShopStatus | 'all') =>
  queryOptions({
    queryKey: ['admin', 'detail-shops', status] as const,
    queryFn: () => api.get<DetailShop[]>(`admin/detail-shops?status=${status}`),
  })

export function useReviewDetailShop() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, approve, reason }: { id: string; approve: boolean; reason?: string }) =>
      api.post<DetailShop>(`admin/detail-shops/${id}/review`, { approve, reason }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'detail-shops'] }),
  })
}

export const adminPayoutsQuery = (status: PayoutStatus | '') =>
  queryOptions({
    queryKey: ['admin', 'payouts', status] as const,
    queryFn: () => api.get<WalletPayout[]>(`admin/payouts?status=${status}`),
  })

export function useSetPayoutStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; status: 'sent' | 'failed'; ref?: string; reason?: string }) =>
      api.post<WalletPayout>(`admin/payouts/${id}/status`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'payouts'] }),
  })
}

export const adminStatsQuery = (from: string, to: string, groupBy: StatsGroupBy, currency: string) =>
  queryOptions({
    queryKey: keys.adminStats(from, to, groupBy, currency),
    queryFn: () => api.get<AdminStats>(`admin/stats?from=${from}&to=${to}&groupBy=${groupBy}&currency=${currency}`),
  })

export const pricingQuery = queryOptions({
  queryKey: keys.pricing,
  queryFn: () => api.get<Pricing>('admin/pricing'),
})

/** Final prices of changes not saved yet, from the same calculation as the orders. */
export const pricingPreviewQuery = (version: string, input: PricingInput) =>
  queryOptions({
    queryKey: [...keys.pricing, 'preview', version, input] as const,
    queryFn: () => api.post<PricingPreview>('admin/pricing/preview', input),
    retry: false,
  })

export const pricingHistoryQuery = (page: number) =>
  queryOptions({
    queryKey: [...keys.pricing, 'history', page] as const,
    queryFn: () => api.page<PriceChange>(`admin/pricing/history?page=${page}&pageSize=10`),
  })

/** Every change answers with the whole page, and customers' prices are read again. */
function usePricingMutation<TInput>(fn: (input: TInput) => Promise<Pricing>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (pricing) => {
      qc.setQueryData(keys.pricing, pricing)
      qc.invalidateQueries({ queryKey: [...keys.pricing, 'history'] })
      qc.invalidateQueries({ queryKey: keys.catalog })
      qc.invalidateQueries({ queryKey: countriesQuery.queryKey })
    },
  })
}

export const useSavePricing = () =>
  usePricingMutation((input: PricingInput & { version: string; confirmLargeChange: boolean }) => api.put<Pricing>('admin/pricing', input))

export const useCreateCountry = () =>
  usePricingMutation((input: PricingCountryInput) => api.post<Pricing>('admin/pricing/countries', input))

export const useSetCountryActive = () =>
  usePricingMutation(({ code, active }: { code: string; active: boolean }) =>
    api.patch<Pricing>(`admin/pricing/countries/${code}`, { active }),
  )

export const useDeleteCountry = () =>
  usePricingMutation((code: string) => api.delete<Pricing>(`admin/pricing/countries/${code}`))
