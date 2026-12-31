// Domain models ported from washhome_flutter (lib/core/domain/entities) and
// aligned with the washhome_go DTOs (internal/dto). Enum string values match
// the Flutter @JsonValue's and the Go API.

// ---------------------------------------------------------------- enums

import { countryName } from './i18n'
import { m } from '~/paraglide/messages'

export const VEHICLE_TYPES = ['hatch', 'sedan', 'suv', 'pickup', 'van', 'moto'] as const
export type VehicleType = (typeof VEHICLE_TYPES)[number]

export const vehicleTypeInfo: Record<VehicleType, { label: string }> = {
  hatch: { get label() { return m.hatchback() } },
  sedan: { get label() { return m.sedan() } },
  suv: { label: 'SUV' },
  pickup: { get label() { return m.pickup_2() } },
  van: { get label() { return m.van() } },
  moto: { get label() { return m.motorcycle() } },
}

/** Services and add-ons flagged carOnly (interior, glass, seats) are not offered for motorcycles. */
export const fitsVehicle = (entry: { carOnly?: boolean }, type?: VehicleType) => type !== 'moto' || !entry.carOnly

export const ORDER_PROGRESSION = [
  'requested',
  'accepted',
  'onTheWay',
  'arrived',
  'washing',
  'completed',
] as const
/** Detail orders: quoted by the shop, approved (paid), then picked up and brought back. */
/** Booking's serviceId for a detail order: not a catalog service, the shop quotes it. */
export const DETAIL_SERVICE = 'detail'

export const DETAIL_PROGRESSION = [
  'quoteRequested',
  'quoted',
  'accepted',
  'pickingUp',
  'atShop',
  'delivering',
  'completed',
] as const

export type OrderStatus =
  | (typeof ORDER_PROGRESSION)[number]
  | (typeof DETAIL_PROGRESSION)[number]
  | 'cancelled'
  | 'expired'

export const orderStatusLabel: Record<OrderStatus, string> = {
  get requested() { return m.requested() },
  get accepted() { return m.accepted() },
  get onTheWay() { return m.on_the_way() },
  get arrived() { return m.arrived() },
  get washing() { return m.washing() },
  get completed() { return m.completed() },
  get cancelled() { return m.cancelled_2() },
  get expired() { return m.expired() },
  get quoteRequested() { return m.waiting_for_quote() },
  get quoted() { return m.quote_sent() },
  get pickingUp() { return m.picking_up_the_car() },
  get atShop() { return m.at_the_shop() },
  get delivering() { return m.returning_the_car() },
}

export const progressionFor = (kind: OrderKind): readonly OrderStatus[] =>
  kind === 'detail' ? DETAIL_PROGRESSION : ORDER_PROGRESSION

/** The status in which the Washer finishes with the customer's code. */
export const finalStage = (kind: OrderKind): OrderStatus => (kind === 'detail' ? 'delivering' : 'washing')

/** Cancelled by someone, or expired with no Washer (or payment) in time. */
export const isClosedStatus = (status: OrderStatus) => status === 'cancelled' || status === 'expired'

export function isActiveStatus(status: OrderStatus) {
  return status !== 'completed' && !isClosedStatus(status)
}

export function statusProgressIndex(status: OrderStatus, kind: OrderKind = 'scheduled') {
  const index = progressionFor(kind).indexOf(status)
  return index < 0 ? 0 : index
}

/** Semantic tone used by badges: mirrors OrderStatus.color in Flutter. */
export function statusTone(status: OrderStatus): 'success' | 'error' | 'warning' | 'primary' {
  if (status === 'completed') return 'success'
  if (isClosedStatus(status)) return 'error'
  if (status === 'requested' || status === 'quoteRequested' || status === 'quoted') return 'warning'
  return 'primary'
}

/** 'cash' only appears on old orders: new orders are paid online. */
export const PAYMENT_METHODS = ['pix', 'creditCard', 'cash'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  pix: 'Pix',
  get creditCard() { return m.credit_card() },
  get cash() { return m.cash_pix_on_site() },
}

export type PaymentState =
  | 'pending'
  | 'requires_action'
  | 'processing'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'refunded'

export const paymentStateLabel: Record<PaymentState, string> = {
  get pending() { return m.pending() },
  get requires_action() { return m.action_needed() },
  get processing() { return m.processing() },
  get paid() { return m.paid() },
  get failed() { return m.failed() },
  get cancelled() { return m.cancelled_2() },
  get refunded() { return m.refunded() },
}

export const ADDRESS_KINDS = ['home', 'work', 'other'] as const
export type AddressKind = (typeof ADDRESS_KINDS)[number]

export const addressKindLabel: Record<AddressKind, string> = {
  get home() { return m.home() },
  get work() { return m.work() },
  get other() { return m.other() },
}

/** sponsor: a store partner managing its own products and sales. */
export type Role = 'customer' | 'provider' | 'admin' | 'sponsor'

export const THEME_PREFERENCES = ['system', 'light', 'dark'] as const
export type ThemePreference = (typeof THEME_PREFERENCES)[number]

export const themePreferenceLabel: Record<ThemePreference, string> = {
  get system() { return m.system() },
  get light() { return m.light() },
  get dark() { return m.dark() },
}

// ---------------------------------------------------------------- entities

export interface User {
  id: string
  name: string
  email: string
  phone: string
  photoUrl?: string
  role: Role
  emailVerified: boolean
  /** Closed the tips shown after login. */
  tutorialDone?: boolean
  createdAt: string
  provider?: Washer
}

/** How-to card served by GET tutorials for the user's role. */
export interface Tutorial {
  id: string
  title: string
  steps: string[]
  /** Feature flag it depends on; hidden when off. */
  feature?: string
}

export interface Vehicle {
  id: string
  brand: string
  model: string
  color: string
  /** Empty on vehicles saved before the colour dropdown. */
  colorHex?: string
  plate: string
  type: VehicleType
  isPrimary: boolean
  createdAt?: string
}

export type VehicleInput = Omit<Vehicle, 'id' | 'createdAt'>

export const vehicleDisplayName = (v: Pick<Vehicle, 'brand' | 'model'>) => `${v.brand} ${v.model}`

export interface Address {
  id: string
  label: string
  kind: AddressKind
  street: string
  number: string
  complement?: string
  district: string
  city: string
  state: string
  zip: string
  /** ISO code; it sets the prices and the currency of a wash there. */
  country: string
  lat: number
  lng: number
  notes?: string
  hasWaterAndPower: boolean
  createdAt?: string
}

export type AddressInput = Omit<Address, 'id' | 'createdAt'>

/** Where prices are set, and the only country with Pix, detail and the store. */
export const BASE_COUNTRY = 'BR'

export const shortAddress = (a: Address) => `${a.street}, ${a.number} - ${a.district || a.city}`
export const fullAddress = (a: Address) =>
  `${a.street}, ${a.number}${a.complement ? `, ${a.complement}` : ''} - ${a.district ? `${a.district}, ` : ''}${a.city} - ${a.state}${a.country === BASE_COUNTRY ? '' : `, ${countryName(a.country)}`}`

/** Search result of an address abroad. */
export interface PlaceSuggestion {
  id: string
  text: string
}

/** Fields the place does not have come empty. */
export interface Place extends CepInfo {
  number: string
  lat: number
  lng: number
}

export interface CepInfo {
  street: string
  district: string
  city: string
  state: string
  zip: string
}

export interface WashService {
  id: string
  name: string
  description: string
  durationMin: number
  /** By vehicle type, in minor units of the catalog's currency. */
  prices: Record<VehicleType, number>
  icon: string
  carOnly?: boolean
}

export interface AddOn {
  id: string
  name: string
  /** In minor units of the catalog's currency. */
  priceCents: number
  icon: string
  carOnly?: boolean
}

export interface Catalog {
  services: WashService[]
  addOns: AddOn[]
  country: string
  currency: string
}

/** One where washes can be ordered. */
export interface Country {
  code: string
  currency: string
}

/** Price of an order before creating it, in the currency's minor unit; items follows the request. */
export interface OrderQuote {
  country: string
  currency: string
  items: number[]
  subtotalCents: number
  discountCents: number
  totalCents: number
}

export interface OrderQuoteInput {
  items: CreateOrderInput['items']
  addressId: string
  couponCode?: string
}

export interface TimeSlot {
  start: string
  available: boolean
}

export interface Coupon {
  id: string
  code: string
  percent: number
  active: boolean
  maxUses: number
  usedCount: number
  expiresAt: string | null
  createdAt: string
}

export interface CouponInput {
  code: string
  percent: number
  maxUses: number
  expiresAt: string | null
}

export interface CouponResult {
  valid: boolean
  rate: number
  message: string
}

/** Provider profile; the Flutter app calls it "Washer". */
export interface Washer {
  id: string
  name: string
  photoUrl?: string
  rating: number
  ratingCount: number
  phone: string
  bio?: string
  tools: string
  lat: number
  lng: number
  isAvailable: boolean
  isVerified: boolean
  /** Only on the Washer's own profile: without a Pix key they can't work. */
  hasPixKey?: boolean
  /** Where they work: they only see orders from it. */
  country: string
}

export interface OrderAddOn {
  id: string
  addOnId: string
  name: string
  price: number
}

export interface Review {
  orderId: string
  rating: number
  tags: string[]
  comment?: string
}

export interface Payment {
  id: string
  orderId: string
  amount: number
  amountCents: number
  currency: string
  method: PaymentMethod
  status: PaymentState
  paidAt?: string
  refundedAt?: string
  clientSecret?: string
}

export type DisputeStatus = 'pending' | 'approved' | 'rejected' | 'closed'

export const disputeStatusLabel: Record<DisputeStatus, string> = {
  get pending() { return m.under_review() },
  get approved() { return m.approved() },
  get rejected() { return m.declined() },
  get closed() { return m.closed() },
}

/** Washer's request to finish an order without the customer's code. */
export interface CompletionDispute {
  id: string
  orderId: string
  reason: string
  /** API paths; load them through the BFF at /api/<path>. */
  photos: string[]
  status: DisputeStatus
  reviewNote?: string
  reviewedAt?: string
  createdAt: string
  order?: Order
  washer?: { id: string; name: string; phone: string; photoUrl?: string }
}

/** POST /orders/:id/payment-intent */
export interface PaymentIntentResponse {
  payment: Payment
  paymentIntentId?: string
  clientSecret?: string
  publishableKey?: string
}

/** Payment methods charged online through Stripe. */
export const ONLINE_PAYMENT_METHODS = ['creditCard', 'pix'] as const satisfies readonly PaymentMethod[]
export type OnlinePaymentMethod = (typeof ONLINE_PAYMENT_METHODS)[number]
/** Pix only exists in BRL. */
export const onlineMethods = (currency: string): readonly OnlinePaymentMethod[] =>
  currency === 'BRL' ? ONLINE_PAYMENT_METHODS : ['creditCard']

export type OrderKind = 'scheduled' | 'on_demand' | 'detail'

/** Before (customer) or after (Washer) evidence photo; url is an API path. */
export interface ServicePhoto {
  id: string
  stage: 'before' | 'after'
  /** The car in the photo (missing on photos from before multi-car orders). */
  orderItemId?: string
  uploaderId: string
  url: string
  createdAt: string
}

/** At most this many cars per order (the API enforces it). */
export const MAX_ORDER_ITEMS = 5

/** One car of an order with its own service; price is before the coupon. */
export interface OrderItem {
  id: string
  vehicle: Vehicle | null
  service: WashService | null
  addOns: OrderAddOn[]
  price: number
  priceCents: number
}

export interface Order {
  id: string
  customerId: string
  /** Every car of the order; vehicle/service below repeat the first one. */
  items: OrderItem[]
  kind: OrderKind
  /** While requested: when the order expires if no Washer accepts it. */
  respondBy?: string
  photos: ServicePhoto[]
  vehicle: Vehicle | null
  service: WashService | null
  addOns: OrderAddOn[]
  address: Address | null
  scheduledAt: string
  /** Prices are zero for Washers: they get `earnings` (their share) instead. */
  price: number
  discount: number
  total: number
  earnings?: number
  priceCents: number
  discountCents: number
  totalCents: number
  country: string
  currency: string
  paymentMethod: PaymentMethod
  paymentStatus: PaymentState
  status: OrderStatus
  washer?: Washer
  providerLat?: number
  providerLng?: number
  createdAt: string
  couponCode?: string
  notes?: string
  acceptedAt?: string
  startedAt?: string
  completedAt?: string
  cancelledAt?: string
  cancellationReason?: string
  review?: Review
  payment?: Payment
  /** Customer only, while washing: the code the Washer needs to finish. */
  completionCode?: string
  /** Washer/admin only, while washing. 0 = locked, support review only. */
  completionAttemptsLeft?: number
  completionDispute?: CompletionDispute
  customer?: { id: string; name: string; phone: string }
  /** Washer only: the customer's coupon lowers their share. */
  hasCoupon?: boolean
  /** Detail orders: the shop and its quote (valid until respondBy while quoted). */
  shop?: DetailShopCard
  /** The shop's options the customer picked. */
  detailServices?: string[]
  quoteNotes?: string
  /** Days until the car is back. */
  quoteDays?: number
  quotedAt?: string
  /** The customer asked for the car back before the work was done. */
  returnRequestedAt?: string
}

/** Order headline: its service, or how many cars it has. */
export const orderTitle = (o: Pick<Order, 'items' | 'service' | 'kind'>) =>
  o.kind === 'detail'
    ? o.items.length > 1
      ? m.detail_for_cars({ count: o.items.length })
      : m.detail()
    : o.items.length > 1
      ? m.wash_for_cars({ count: o.items.length })
      : (o.service?.name ?? m.wash_2())

// ---------------------------------------------------------------- detail shops

export type DetailShopStatus = 'pending' | 'approved' | 'rejected'

export const detailShopStatusLabel: Record<DetailShopStatus, string> = {
  get pending() { return m.under_review() },
  get approved() { return m.approved() },
  get rejected() { return m.declined() },
}

/** What customers see when choosing a shop. */
export interface DetailShopCard {
  id: string
  brandName: string
  district: string
  city: string
  state: string
  photoUrl?: string
  rating: number
  ratingCount: number
  distanceKm?: number
  /** The shop's options the customer picks from; the shop quotes them. */
  services: string[]
}

/** A Washer's detail shop (owner and admins). */
export interface DetailShop {
  id: string
  cnpj: string
  brandName: string
  legalName: string
  tradeName?: string
  cnae: string
  street: string
  number: string
  district: string
  city: string
  state: string
  zip: string
  lat: number
  lng: number
  /** Weekday digits the shop picks cars up, 1 = Monday ... 6 = Saturday. */
  openDays: string
  opensAt: string
  closesAt: string
  /** Cars the shop picks up at the same time. */
  drivers: number
  services: string[]
  status: DetailShopStatus
  rejectReason?: string
  checkedAt: string
  reviewedAt?: string
  createdAt: string
  /** Admins only. */
  owner?: { id: string; name: string; phone: string }
}

/** Pickup days a shop can pick: the digit is the weekday, 1 = Monday. */
export const SHOP_DAYS = ['1', '2', '3', '4', '5', '6'] as const
export const shopDayLabel: Record<(typeof SHOP_DAYS)[number], string> = {
  get 1() { return m.mon() },
  get 2() { return m.tue() },
  get 3() { return m.wed() },
  get 4() { return m.thu() },
  get 5() { return m.fri() },
  get 6() { return m.sat() },
}

export const shopHoursLabel = (s: Pick<DetailShop, 'openDays' | 'opensAt' | 'closesAt'>) =>
  m.to_2({ join: SHOP_DAYS.filter((d) => s.openDays.includes(d)).map((d) => shopDayLabel[d]).join(', '), opensAt: s.opensAt, closesAt: s.closesAt })

export interface DetailShopInput {
  cnpj: string
  brandName: string
  street: string
  number: string
  district: string
  city: string
  state: string
  zip: string
  lat?: number
  lng?: number
  openDays: string
  opensAt: string
  closesAt: string
  drivers: number
  services: string[]
}

/** What the shop changes at any time, even after approval. */
export type DetailShopSettings = Pick<DetailShopInput, 'openDays' | 'opensAt' | 'closesAt' | 'drivers' | 'services'>

export interface CreateDetailOrderInput {
  shopId: string
  /** Each car and the add-ons wanted on it; the shop quotes them with the car. */
  items: { vehicleId: string; addOnIds: string[] }[]
  addressId: string
  pickupAt: string
  timeZone: string
  paymentMethod: OnlinePaymentMethod
  couponCode?: string
  /** Picked from the shop's options. */
  services: string[]
  notes?: string
}

/** What the Washer wants to receive for each car, in cents. */
export interface QuoteInput {
  items: { itemId: string; amountCents: number }[]
  notes: string
  days: number
}

export const formatCnpj = (cnpj: string) =>
  cnpj.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')

export const formatCnae = (cnae: string) => cnae.replace(/^(\d{4})(\d)(\d{2})$/, '$1-$2/$3')

/** The order's cars on one line. */
export const orderVehicles = (o: Pick<Order, 'items' | 'vehicle'>) =>
  o.items.length > 1
    ? o.items.map((i) => (i.vehicle ? vehicleDisplayName(i.vehicle) : m.car())).join(', ')
    : o.vehicle
      ? `${vehicleDisplayName(o.vehicle)} · ${o.vehicle.plate}`
      : '—'

/** One car's service and add-ons, e.g. "Lavagem Completa + Limpeza de motor". */
export const itemServiceLabel = (i: OrderItem) => [i.service?.name ?? m.service(), ...i.addOns.map((a) => a.name)].join(' + ')

export interface CreateOrderInput {
  items: { vehicleId: string; serviceId: string; addOnIds: string[] }[]
  addressId: string
  /** Omitted for on-demand orders. */
  scheduledAt?: string
  kind: OrderKind
  /** IANA zone, so the API counts "days ahead" in the customer's calendar. */
  timeZone: string
  paymentMethod: PaymentMethod
  couponCode?: string
  notes?: string
  /** The total on the screen: the API refuses the order if the price is another one now. */
  expectedTotalCents: number
  expectedCurrency: string
}

export interface PageMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
}

export interface AppConfig {
  stripeEnabled: boolean
  stripePublishableKey: string
  googleEnabled: boolean
  paymentMethods: PaymentMethod[]
}

/** Landing page of each role; also the redirect target when a role opens another area. */
export function homeFor(role: Role) {
  if (role === 'sponsor') return '/sponsor'
  return role === 'admin' ? '/admin' : role === 'provider' ? '/washer' : '/home'
}

/** Which paths each role may open inside the logged-in area. */
export function canAccess(role: Role, path: string) {
  const area = (...prefixes: string[]) => new RegExp(`^/(${prefixes.join('|')})(/|$)`).test(path)
  if (role === 'admin') return area('admin', 'profile', 'info')
  // Washers also buy in the store, so they keep delivery addresses.
  if (role === 'provider') return area('washer', 'store', 'addresses', 'profile', 'info')
  if (role === 'sponsor') return area('sponsor', 'profile', 'info')
  return !area('washer', 'admin', 'sponsor')
}

// ---------------------------------------------------------------- Washer (provider)

export interface EarningsItem {
  orderId: string
  providerAmount: number
  status: string
  completedAt?: string
  paidOutAt?: string
}

export interface EarningsSummary {
  totalEarned: number
  totalPending: number
  completedOrders: number
  currency: string
  payments: EarningsItem[]
}

// ---------------------------------------------------------------- Wallet

export type PixKeyType = 'cpf' | 'cnpj' | 'email' | 'phone' | 'random'

export const pixKeyTypeLabel: Record<PixKeyType, string> = {
  cpf: 'CPF',
  cnpj: 'CNPJ',
  email: 'E-mail',
  get phone() { return m.phone() },
  get random() { return m.random_key() },
}

export type WalletEntryKind = 'service_credit' | 'payout' | 'payout_fee' | 'payout_reversal' | 'adjustment' | 'goal_bonus'

export interface WalletEntry {
  id: string
  kind: WalletEntryKind
  amountCents: number
  currency: string
  availableAt: string
  orderId?: string
  payoutId?: string
  note: string
  createdAt: string
}

export type PayoutStatus = 'pending' | 'sent' | 'failed'

export interface WalletPayout {
  id: string
  providerId: string
  kind: 'auto' | 'manual'
  status: PayoutStatus
  amountCents: number
  currency: string
  feeCents: number
  netCents: number
  pixKeyType: PixKeyType
  pixKey: string
  retryOf?: string
  providerRef: string
  failureReason: string
  sentAt?: string
  failedAt?: string
  createdAt: string
  provider?: { id: string; name: string; email: string; phone: string }
}

/** In the currency's minor unit. */
export interface CurrencyBalance {
  currency: string
  balanceCents: number
  availableCents: number
  pendingCents: number
}

/** Amounts in cents of BRL, except otherBalances. */
export interface WalletSummary {
  country: string
  /** Outside BRL, one per currency. */
  otherBalances: CurrencyBalance[]
  balanceCents: number
  availableCents: number
  pendingCents: number
  hasPixKey: boolean
  pixKeyType: PixKeyType | ''
  /** Masked. */
  pixKey: string
  freeWithdrawalsLeft: number
  freeWithdrawalsPerWeek: number
  withdrawalFeePercent: number
  minWithdrawalCents: number
  weekStartsAt: string
  nextAutoPayoutAt: string
  entries: WalletEntry[]
  payouts: WalletPayout[]
}

export interface PayoutPreview {
  amountCents: number
  feeCents: number
  netCents: number
  freeWithdrawalsLeft: number
}

// ---------------------------------------------------------------- Admin

export type StatsGroupBy = 'day' | 'week' | 'month'

export interface StatsPoint {
  /** First day of the bucket, YYYY-MM-DD. */
  period: string
  orders: number
  completed: number
  cancelled: number
  revenue: number
}

export interface AdminStats {
  from: string
  to: string
  groupBy: StatsGroupBy
  /** Every amount is in it; currencies lists the ones with orders in the period. */
  currency: string
  currencies: string[]
  totals: {
    orders: number
    completed: number
    cancelled: number
    revenue: number
    averageTicket: number
    platformFee: number
    platformFeePercent: number
  }
  series: StatsPoint[]
  topWashers: Array<{
    id: string
    name: string
    photoUrl?: string
    rating: number
    ratingCount: number
    completedOrders: number
    revenue: number
  }>
}

/** Rates are decimal texts ("0.2"); prices are in the currency's minor unit. */
export interface PricingCountry {
  code: string
  currency: string
  rate: string
  factor: string
  minPrice: number
  roundTo: number
  active: boolean
  /** null: Stripe could not be asked. */
  stripeAccepted: boolean | null
}

export interface PricingItem {
  id: string
  name: string
  /** In BRL. */
  basePriceCents: number
  active: boolean
}

export interface CountryPrices {
  country: string
  currency: string
  services: Record<string, Record<VehicleType, number>>
  addOns: Record<string, number>
}

export interface Pricing {
  version: string
  services: PricingItem[]
  addOns: PricingItem[]
  countries: PricingCountry[]
  prices: CountryPrices[]
}

export type PricingCountryInput = Omit<PricingCountry, 'active' | 'stripeAccepted'>

export interface PricingInput {
  services: Array<{ id: string; basePriceCents: number }>
  addOns: Array<{ id: string; basePriceCents: number }>
  countries: PricingCountryInput[]
}

export interface PricingPreview {
  prices: CountryPrices[]
  changes: Array<{
    country: string
    currency: string
    kind: 'service' | 'addOn'
    id: string
    name: string
    /** The type whose price changes most. */
    vehicleType?: VehicleType
    before: number
    after: number
    /** More than 30%: needs an extra confirmation. */
    large: boolean
  }>
}

export interface PriceChange {
  id: string
  userName: string
  kind: 'service' | 'addOn' | 'country'
  targetId: string
  field: 'basePrice' | 'rate' | 'factor' | 'minPrice' | 'roundTo' | 'active' | 'created' | 'deleted'
  oldValue: string
  newValue: string
  createdAt: string
}

// ---------------------------------------------------------------- Goals (Washer)

export type GoalMetric = 'washes' | 'earnings'
export type GoalPeriod = 'weekly' | 'monthly' | 'lifetime'

export const goalPeriodLabel: Record<GoalPeriod, string> = {
  get weekly() { return m.weekly() },
  get monthly() { return m.monthly() },
  get lifetime() { return m.one_time_does_not_renew() },
}

/** Target is a count of washes or cents, by the goal's metric. */
export interface GoalLevel {
  level: number
  target: number
  bonusCents: number
  achieved?: boolean
}

export interface Goal {
  id: string
  title: string
  metric: GoalMetric
  period: GoalPeriod
  active: boolean
  levels: GoalLevel[]
}

export interface GoalInput {
  title: string
  metric: GoalMetric
  period: GoalPeriod
  active: boolean
  levels: { target: number; bonusCents: number }[]
}

export interface GoalAchievement {
  goalId: string
  title: string
  metric: GoalMetric
  level: number
  target: number
  bonusCents: number
  achievedAt: string
}

export interface ProviderGoal {
  id: string
  title: string
  metric: GoalMetric
  period: GoalPeriod
  progress: number
  periodEndsAt?: string
  levels: GoalLevel[]
}

export interface ProviderGoals {
  lastAchievement: GoalAchievement | null
  goals: ProviderGoal[]
}
