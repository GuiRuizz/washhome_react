import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Car,
  Check,
  CreditCard,
  MapPin,
  Plus,
  QrCode,
  Sparkles,
  Store,
  Tag,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { ShopLine } from '~/components/detail'
import { iconFor, ServiceCard } from '~/components/domain'
import {
  Button,
  Card,
  Chip,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Skeleton,
  Stepper,
  TextArea,
  TextField,
  Waterline,
  cx,
} from '~/components/ui'
import { ApiError, errorMessage } from '~/lib/api'
import { fmt, isoDate } from '~/lib/format'
import {
  BASE_COUNTRY,
  DETAIL_SERVICE,
  fitsVehicle,
  MAX_ORDER_ITEMS,
  onlineMethods,
  paymentMethodLabel,
  shortAddress,
  vehicleDisplayName,
  vehicleTypeInfo,
  type DetailShopCard,
  type OrderQuote,
  type OrderQuoteInput,
  type OnlinePaymentMethod,
} from '~/lib/models'
import {
  addressesQuery,
  catalogQuery,
  detailShopsQuery,
  orderQuery,
  orderQuoteQuery,
  timeSlotsQuery,
  useCreateDetailOrder,
  useCreateOrder,
  validateCoupon,
  vehiclesQuery,
} from '~/lib/queries'
import { useFeature } from '~/lib/features'
import { countryName } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

/** The address comes before the services: its country sets the prices. */
const STEPS = ['vehicles', 'address', 'services', 'time', 'summary'] as const
/** Detail adds the shop, chosen among those free at the pickup time. */
const DETAIL_STEPS = ['vehicles', 'address', 'services', 'time', 'shop', 'summary'] as const
const stepLabel: Record<(typeof DETAIL_STEPS)[number], string> = {
  get vehicles() { return m.vehicles() },
  get services() { return m.services() },
  get address() { return m.address() },
  get time() { return m.date_and_time() },
  get shop() { return m.shop() },
  get summary() { return m.summary() },
}
/** Earliest detail pickup: the shop needs time to quote and the customer to approve. */
const DETAIL_LEAD_MS = 2 * 60 * 60 * 1000
const DAYS_AHEAD = 14
/** Slot value for an on-demand wash (a Washer comes as soon as one accepts). */
const NOW = 'now'

export const Route = createFileRoute('/_app/booking/')({
  validateSearch: z.object({
    serviceId: z.string().optional(),
    addressId: z.string().optional(),
    /** Order id to repeat (pre-fills vehicle, service, add-ons and address). */
    repeat: z.string().optional(),
  }),
  head: () => ({ meta: [{ title: m.request_a_wash_wash_home() }] }),
  component: BookingPage,
})

const paymentIcons: Record<OnlinePaymentMethod, ReactNode> = {
  pix: <QrCode className="size-5" />,
  creditCard: <CreditCard className="size-5" />,
}

/** One car of the order being built and the service chosen for it. */
interface CarChoice {
  vehicleId: string
  serviceId?: string
  addOnIds: string[]
}

function BookingPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const vehicles = useQuery(vehiclesQuery)
  const addresses = useQuery(addressesQuery)
  const repeatOrder = useQuery({ ...orderQuery(search.repeat ?? ''), enabled: Boolean(search.repeat) })
  const createOrder = useCreateOrder()
  const createDetail = useCreateDetailOrder()
  const detailOn = useFeature('detail')
  /** Detail: one quote from a shop for every car, instead of catalog services. */
  const [detail, setDetail] = useState(search.serviceId === DETAIL_SERVICE)
  const [shop, setShop] = useState<DetailShopCard>()
  /** Detail: the shop's options the customer picked. */
  const [picked, setPicked] = useState<string[]>([])
  const pickShop = (s?: DetailShopCard) => (setShop(s), setPicked([]))

  const [step, setStep] = useState(0)
  const [cars, setCars] = useState<CarChoice[]>([])
  /** Car whose service is being picked in the "Serviços" step. */
  const [active, setActive] = useState(0)
  const [addressId, setAddressId] = useState(search.addressId)
  const [date, setDate] = useState(() => isoDate(new Date()))
  const [slot, setSlot] = useState<string>()
  const [paymentMethod, setPaymentMethod] = useState<OnlinePaymentMethod>('pix')
  const [notes, setNotes] = useState('')
  const couponsOn = useFeature('coupons')
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<string>()
  const [couponMessage, setCouponMessage] = useState<{ text: string; ok: boolean }>()
  const [checkingCoupon, setCheckingCoupon] = useState(false)

  // Defaults: primary vehicle and first address, like the Flutter booking controller.
  const [defaulted, setDefaulted] = useState(false)
  useEffect(() => {
    if (!defaulted && !search.repeat && vehicles.data?.length) {
      setDefaulted(true)
      const primary = (vehicles.data.find((v) => v.isPrimary) ?? vehicles.data[0])!
      const serviceId = search.serviceId === DETAIL_SERVICE ? undefined : search.serviceId
      setCars([{ vehicleId: primary.id, serviceId, addOnIds: [] }])
    }
  }, [vehicles.data, defaulted, search.repeat, search.serviceId])
  useEffect(() => {
    if (!addressId && addresses.data?.length) setAddressId(addresses.data[0]!.id)
  }, [addresses.data, addressId])

  // "Repetir pedido"
  useEffect(() => {
    const order = repeatOrder.data
    if (!order) return
    setCars(
      order.items
        .filter((i) => i.vehicle)
        .map((i) => ({ vehicleId: i.vehicle!.id, serviceId: i.service?.id, addOnIds: i.addOns.map((a) => a.addOnId) })),
    )
    if (order.address) setAddressId(order.address.id)
    if (order.paymentMethod !== 'cash') setPaymentMethod(order.paymentMethod)
  }, [repeatOrder.data])

  const address = addresses.data?.find((a) => a.id === addressId)
  const country = address?.country ?? BASE_COUNTRY
  const catalog = useQuery(catalogQuery(country))
  const currency = catalog.data?.currency ?? 'BRL'
  // Prices come ready from the API, in the currency's minor unit; the total is the quote's.
  const lines = useMemo(
    () =>
      cars.map((car) => {
        const vehicle = vehicles.data?.find((v) => v.id === car.vehicleId)
        const service = catalog.data?.services.find((s) => s.id === car.serviceId)
        const addOns = catalog.data?.addOns.filter((a) => car.addOnIds.includes(a.id)) ?? []
        const price =
          vehicle && service
            ? addOns.reduce((sum, a) => sum + a.priceCents, service.prices[vehicle.type])
            : undefined
        return { car, vehicle, service, addOns, price }
      }),
    [cars, vehicles.data, catalog.data],
  )
  const detailHere = detailOn && country === BASE_COUNTRY
  const isDetail = detail && detailHere
  const steps: readonly (typeof DETAIL_STEPS)[number][] = isDetail ? DETAIL_STEPS : STEPS
  const current = steps[step]
  const last = step === steps.length - 1
  const priced = lines.length > 0 && lines.every((l) => l.price !== undefined)
  const quoteInput: OrderQuoteInput | undefined =
    priced && address && !isDetail
      ? {
          items: cars.map((c) => ({ vehicleId: c.vehicleId, serviceId: c.serviceId!, addOnIds: c.addOnIds })),
          addressId: address.id,
          couponCode: couponsOn ? coupon : undefined,
        }
      : undefined
  const quoteKey = JSON.stringify(quoteInput)
  const quote = useQuery({
    ...orderQuoteQuery(quoteInput ?? { items: [], addressId: '' }),
    enabled: Boolean(quoteInput),
    placeholderData: keepPreviousData,
  })
  const quoteReady = Boolean(quoteInput && quote.data) && !quote.isPlaceholderData && !quote.isError
  const breakdown = quoteInput && quote.data?.items.length === lines.length ? { lines, quote: quote.data } : undefined
  const method = onlineMethods(currency).includes(paymentMethod) ? paymentMethod : 'creditCard'
  // The price seen on the summary. When it changes before the order is made,
  // here or on the server, the customer confirms the new one first.
  const [seen, setSeen] = useState<{ key?: string; quote: OrderQuote }>()
  const [priceChanged, setPriceChanged] = useState(false)
  useEffect(() => {
    if (current === 'summary' && quoteReady && !quote.isFetching && seen?.key !== quoteKey) {
      setSeen({ key: quoteKey, quote: quote.data! })
    }
  }, [current, quoteReady, quote.isFetching, quote.data, quoteKey, seen?.key])
  const activeLine = lines[Math.min(active, lines.length - 1)]

  const toggleCar = (vehicleId: string) =>
    setCars((list) =>
      list.some((c) => c.vehicleId === vehicleId)
        ? list.filter((c) => c.vehicleId !== vehicleId)
        : list.length < MAX_ORDER_ITEMS
          ? [...list, { vehicleId, serviceId: list[0]?.serviceId, addOnIds: [] }]
          : list,
    )
  const updateActive = (change: Partial<CarChoice>) =>
    setCars((list) => list.map((c) => (c === activeLine?.car ? { ...c, ...change } : c)))

  const onDemand = slot === NOW
  const when = onDemand ? m.now_immediate_wash() : slot ? fmt.dateTime(slot) : undefined

  const canContinue = {
    vehicles: cars.length > 0,
    services: isDetail ? cars.length > 0 : priced,
    address: Boolean(address) && !catalog.isError,
    time: Boolean(slot),
    shop: Boolean(shop),
    summary: isDetail ? picked.length > 0 : quoteReady && seen?.key === quoteKey,
  }[current!]!
  const pickDetail = (on: boolean) => {
    setDetail(on)
    if (on && slot === NOW) setSlot(undefined)
  }

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) return
    setCheckingCoupon(true)
    setCouponMessage(undefined)
    try {
      const result = await validateCoupon(code)
      if (result.valid) {
        setCoupon(code)
        setCouponMessage({ text: m.coupon_applied(), ok: true })
      } else {
        setCoupon(undefined)
        setCouponMessage({ text: result.message || m.invalid_coupon(), ok: false })
      }
    } catch (e) {
      setCouponMessage({ text: errorMessage(e), ok: false })
    } finally {
      setCheckingCoupon(false)
    }
  }

  const confirm = () => {
    if (isDetail) {
      if (!address || !slot || !shop) return
      return createDetail.mutate(
        {
          shopId: shop.id,
          items: cars.map((c) => ({ vehicleId: c.vehicleId, addOnIds: c.addOnIds })),
          addressId: address.id,
          pickupAt: slot,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          paymentMethod: method,
          couponCode: couponsOn ? coupon : undefined,
          services: picked,
          notes: notes.trim() || undefined,
        },
        { onSuccess: (order) => navigate({ to: '/orders/$orderId', params: { orderId: order.id }, replace: true }) },
      )
    }
    if (!quote.data || !seen) return
    const same = seen.quote.totalCents === quote.data.totalCents && seen.quote.currency === quote.data.currency
    if (same) order(quote.data)
    else setPriceChanged(true)
  }

  const order = (price: OrderQuote) => {
    if (!quoteInput || !slot) return
    createOrder.mutate(
      {
        ...quoteInput,
        kind: onDemand ? 'on_demand' : 'scheduled',
        scheduledAt: onDemand ? undefined : slot,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        paymentMethod: method,
        notes: notes.trim() || undefined,
        expectedTotalCents: price.totalCents,
        expectedCurrency: price.currency,
      },
      {
        onSuccess: (order) =>
          navigate({ to: '/booking/success/$orderId', params: { orderId: order.id }, replace: true }),
        onError: async (e) => {
          if (!isPriceChange(e)) return
          catalog.refetch()
          await quote.refetch()
          setPriceChanged(true)
        },
      },
    )
  }

  const next = () => {
    if (last) return confirm()
    if (steps[step + 1] === 'summary' && quoteInput) quote.refetch()
    setStep((s) => s + 1)
  }
  const submitting = createOrder.isPending || createDetail.isPending
  const orderError = createOrder.error ?? createDetail.error
  const submitError = isPriceChange(orderError) ? null : orderError

  if (vehicles.isPending || addresses.isPending) {
    return (
      <div>
        <PageHeader title={m.request_a_wash()} back="/home" />
        <LoadingState />
      </div>
    )
  }
  if (vehicles.isError || addresses.isError) {
    const error = vehicles.error ?? addresses.error
    return (
      <div>
        <PageHeader title={m.request_a_wash()} back="/home" />
        <ErrorState
          message={errorMessage(error)}
          onRetry={() => {
            vehicles.refetch()
            addresses.refetch()
          }}
        />
      </div>
    )
  }

  return (
    <div className="pb-24 lg:pb-0">
      <PageHeader title={m.request_a_wash()} back="/home" />
      <div className="mb-8">
        <Stepper current={step} labels={steps.map((s) => stepLabel[s])} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section key={step} className="animate-rise min-w-0">
          {current === 'vehicles' && (
            <StepSection title={m.which_cars_should_we_wash()}>
              <p className="-mt-2 mb-4 text-sm text-muted">
                {m.choose_up_to_cars_each_one_can({ max: MAX_ORDER_ITEMS })}
              </p>
              {vehicles.data.length === 0 ? (
                <EmptyState
                  icon={<Car />}
                  title={m.no_vehicle_registered()}
                  message={m.register_your_car_to_continue()}
                  action={
                    <Link to="/vehicles/new" search={{ returnTo: '/booking' }}>
                      <Button size="md" icon={<Plus className="size-4" />}>{m.register_vehicle()}</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {vehicles.data.map((v) => (
                    <OptionCard
                      key={v.id}
                      selected={cars.some((c) => c.vehicleId === v.id)}
                      disabled={cars.length >= MAX_ORDER_ITEMS && !cars.some((c) => c.vehicleId === v.id)}
                      onClick={() => toggleCar(v.id)}
                    >
                      <Car className="size-5 text-primary" />
                      <div className="min-w-0">
                        <p className="font-semibold">{vehicleDisplayName(v)}</p>
                        <p className="text-sm text-muted">
                          {v.plate} · {vehicleTypeInfo[v.type].label}
                        </p>
                      </div>
                    </OptionCard>
                  ))}
                  <AddLink to="/vehicles/new" label={m.add_vehicle()} />
                </div>
              )}
            </StepSection>
          )}

          {current === 'services' && !catalog.data && <LoadingState />}
          {current === 'services' && catalog.data && (
            <StepSection title={cars.length > 1 ? m.choose_the_service_for_each_car() : m.choose_the_service()}>
              {lines.length > 1 && (
                <div className="mb-5 flex flex-wrap gap-2">
                  {lines.map((l, i) => (
                    <button
                      key={l.car.vehicleId}
                      type="button"
                      aria-pressed={l === activeLine}
                      onClick={() => setActive(i)}
                      className={cx(
                        'cursor-pointer rounded-[var(--radius-control)] border px-3 py-2 text-left text-sm transition',
                        l === activeLine ? 'border-primary bg-primary/10' : 'border-border bg-surface hover:border-primary/50',
                      )}
                    >
                      <span className="block font-semibold">{l.vehicle ? vehicleDisplayName(l.vehicle) : m.car()}</span>
                      <span className={cx('block', l.price === undefined && !isDetail ? 'text-warning' : 'text-muted')}>
                        {isDetail
                          ? m.detail_quote()
                          : l.price === undefined
                            ? m.choose_the_service()
                            : `${l.service?.name} · ${fmt.minor(l.price, currency)}`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {catalog.data.services.filter((s) => fitsVehicle(s, activeLine?.vehicle?.type)).map((s) => (
                  <ServiceCard
                    key={s.id}
                    service={s}
                    vehicleType={activeLine?.vehicle?.type}
                    vehicleColor={activeLine?.vehicle?.colorHex || activeLine?.vehicle?.color}
                    selected={!isDetail && s.id === activeLine?.car.serviceId}
                    onClick={() => (pickDetail(false), updateActive({ serviceId: s.id }))}
                    price={s.prices[activeLine?.vehicle?.type ?? 'hatch']}
                    currency={currency}
                  />
                ))}
              </div>
              {detailHere && (
                <div className="mt-3">
                  <OptionCard selected={isDetail} onClick={() => pickDetail(true)}>
                    <Sparkles className="size-5 shrink-0 text-primary" />
                    <div className="min-w-0">
                      <p className="font-semibold">{m.detail_with_a_quote()}</p>
                      <p className="text-sm text-muted">
                        {m.a_specialized_shop_picks_up_the_car()}
                      </p>
                    </div>
                  </OptionCard>
                </div>
              )}
              <h3 className="mt-8 mb-3 font-semibold">{m.add_ons_2()}</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {catalog.data.addOns.filter((a) => fitsVehicle(a, activeLine?.vehicle?.type)).map((a) => {
                  const Icon = iconFor(a.icon)
                  const ids = activeLine?.car.addOnIds ?? []
                  const checked = ids.includes(a.id)
                  return (
                    <OptionCard
                      key={a.id}
                      selected={checked}
                      onClick={() => updateActive({ addOnIds: checked ? ids.filter((id) => id !== a.id) : [...ids, a.id] })}
                    >
                      <Icon className="size-5 text-primary" />
                      <span className="flex-1 font-medium">{a.name}</span>
                      <span className="text-sm font-semibold">
                        {isDetail ? m.in_the_quote() : `+ ${fmt.minor(a.priceCents, currency)}`}
                      </span>
                    </OptionCard>
                  )
                })}
              </div>
            </StepSection>
          )}

          {current === 'address' && (
            <StepSection title={isDetail ? m.where_does_the_shop_pick_up_and() : m.where_will_the_wash_be()}>
              {addresses.data.length === 0 ? (
                <EmptyState
                  icon={<MapPin />}
                  title={m.no_address_registered()}
                  message={m.register_where_you_want_the_wash_to()}
                  action={
                    <Link to="/addresses/new" search={{ returnTo: '/booking' }}>
                      <Button size="md" icon={<Plus className="size-4" />}>{m.register_address()}</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {addresses.data.map((a) => (
                    <OptionCard key={a.id} selected={a.id === addressId} onClick={() => setAddressId(a.id)}>
                      <MapPin className="size-5 text-primary" />
                      <div className="min-w-0">
                        <p className="font-semibold">{a.label}</p>
                        <p className="truncate text-sm text-muted">
                          {shortAddress(a)}
                          {a.country !== BASE_COUNTRY && ` · ${countryName(a.country)}`}
                        </p>
                      </div>
                    </OptionCard>
                  ))}
                  <AddLink to="/addresses/new" label={m.add_address()} />
                </div>
              )}
              {address && catalog.isError && (
                <p role="alert" className="mt-4 text-sm font-medium text-error">
                  {errorMessage(catalog.error)}
                </p>
              )}
            </StepSection>
          )}

          {current === 'time' && (
            <StepSection title={isDetail ? m.when_does_the_shop_pick_up_the() : m.when()}>
              <DateTimeStep
                detail={isDetail}
                date={date}
                onDateChange={(d) => {
                  setDate(d)
                  setSlot(undefined)
                }}
                slot={slot}
                onSlotChange={(s) => (setSlot(s), pickShop(undefined))}
              />
            </StepSection>
          )}

          {current === 'shop' && slot && (
            <StepSection title={m.choose_the_shop()}>
              <ShopStep addressId={address?.id} pickupAt={slot} selected={shop} onSelect={(s) => s.id !== shop?.id && pickShop(s)} />
            </StepSection>
          )}

          {current === 'summary' && (
            <StepSection title={m.review_your_order()}>
              {quote.isError && !isDetail && (
                <div className="mb-4">
                  <ErrorState message={errorMessage(quote.error)} onRetry={() => quote.refetch()} />
                </div>
              )}
              <Card className="space-y-3">
                {lines.map((l) => (
                  <SummaryRow
                    key={l.car.vehicleId}
                    icon={<Car />}
                    label={l.vehicle ? `${vehicleDisplayName(l.vehicle)} · ${l.vehicle.plate}` : m.car()}
                    value={
                      [isDetail ? m.detail() : l.service?.name, ...l.addOns.map((a) => a.name)].filter(Boolean).join(' + ') ||
                      '-'
                    }
                  />
                ))}
                {isDetail && shop && <SummaryRow icon={<Store />} label={m.shop()} value={shop.brandName} />}
                <SummaryRow icon={<Calendar />} label={m.when_2()} value={when ?? '-'} />
                <SummaryRow icon={<MapPin />} label={m.address()} value={address ? shortAddress(address) : '-'} />
              </Card>

              {couponsOn && (
                <>
                  <h3 className="mt-6 mb-2 font-semibold">{m.discount_coupon()}</h3>
                  <div className="flex items-start gap-2">
                    <div className="flex-1">
                      <TextField
                        placeholder="BEMVINDO10"
                        icon={<Tag />}
                        value={couponInput}
                        readOnly={Boolean(coupon)}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyCoupon())}
                      />
                    </div>
                    {coupon ? (
                      <Button
                        variant="secondary"
                        className="!h-14"
                        onClick={() => (setCoupon(undefined), setCouponInput(''), setCouponMessage(undefined))}
                      >
                        {m.remove()}
                      </Button>
                    ) : (
                      <Button variant="secondary" className="!h-14" loading={checkingCoupon} onClick={applyCoupon}>
                        {m.apply()}
                      </Button>
                    )}
                  </div>
                  {couponMessage && (
                    <p className={cx('mt-2 text-sm font-medium', couponMessage.ok ? 'text-success' : 'text-error')}>
                      {couponMessage.text}
                    </p>
                  )}
                </>
              )}

              <h3 className="mt-6 mb-2 font-semibold">{m.payment_method()}</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                {onlineMethods(currency).map((m) => (
                  <OptionCard key={m} selected={m === method} onClick={() => setPaymentMethod(m)}>
                    <span className="text-primary">{paymentIcons[m]}</span>
                    <span className="text-sm font-medium">{paymentMethodLabel[m]}</span>
                  </OptionCard>
                ))}
              </div>

              {isDetail && shop && (
                <>
                  <h3 className="mt-6 mb-2 font-semibold">{m.what_you_want_done()}</h3>
                  <div className="flex flex-wrap gap-2">
                    {shop.services.map((name) => (
                      <Chip
                        key={name}
                        selected={picked.includes(name)}
                        onClick={() =>
                          setPicked((list) => (list.includes(name) ? list.filter((x) => x !== name) : [...list, name]))
                        }
                      >
                        {name}
                      </Chip>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-muted">{m.choose_at_least_one_the_price_comes()}</p>
                </>
              )}
              {isDetail && (
                <p className="mt-6 text-sm text-muted">
                  {m.the_shop_sends_the_quote_within_10()}
                </p>
              )}

              <div className="mt-6">
                <TextArea
                  label={isDetail ? m.notes_for_the_shop_optional() : m.notes_for_the_washer_optional()}
                  placeholder={isDetail ? m.e_g_scratch_on_the_rear_door() : undefined}
                  value={notes}
                  maxLength={500}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </StepSection>
          )}
        </section>

        {/* Order summary sidebar (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-10 space-y-4 shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-5">
            <p className="font-semibold">{m.your_order()}</p>
            <ul className="space-y-1.5 text-sm text-muted">
              {lines.length === 0 && <li>{m.choose_the_cars()}</li>}
              {lines.map((l) => (
                <li key={l.car.vehicleId}>
                  <span className="font-medium text-text">{l.vehicle ? vehicleDisplayName(l.vehicle) : m.car()}</span>
                  {' · '}
                  {isDetail ? m.detail() : (l.service?.name ?? m.choose_the_service_2())}
                  {l.addOns.map((a) => ` + ${a.name}`).join('')}
                </li>
              ))}
              <li>{when ?? m.choose_the_time()}</li>
            </ul>
            {breakdown && <PriceBreakdown breakdown={breakdown} />}
            <NavButtons
              step={step}
              last={last}
              detail={isDetail}
              canContinue={canContinue}
              loading={submitting}
              onBack={() => setStep((s) => s - 1)}
              onNext={next}
              total={breakdown && fmt.minor(breakdown.quote.totalCents, breakdown.quote.currency)}
            />
            {submitError && <p className="text-sm text-error">{errorMessage(submitError)}</p>}
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={priceChanged}
        onClose={() => setPriceChanged(false)}
        title={m.the_price_changed()}
        description={
          seen && quote.data
            ? m.the_price_changed_from_to({
                before: fmt.minor(seen.quote.totalCents, seen.quote.currency),
                after: fmt.minor(quote.data.totalCents, quote.data.currency),
              })
            : ''
        }
        confirmLabel={m.accept_new_price()}
        loading={createOrder.isPending}
        onConfirm={() => {
          if (!quote.data || !quoteReady) return
          setSeen({ key: quoteKey, quote: quote.data })
          setPriceChanged(false)
          order(quote.data)
        }}
      />

      {/* Mobile footer */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface/95 p-4 backdrop-blur lg:hidden">
        {last && breakdown && <PriceBreakdown breakdown={breakdown} />}
        {submitError && <p className="mb-2 text-sm text-error">{errorMessage(submitError)}</p>}
        <NavButtons
          step={step}
          last={last}
          detail={isDetail}
          canContinue={canContinue}
          loading={submitting}
          onBack={() => setStep((s) => s - 1)}
          onNext={next}
          total={breakdown && fmt.minor(breakdown.quote.totalCents, breakdown.quote.currency)}
        />
      </div>
    </div>
  )
}

const isPriceChange = (e: unknown) => e instanceof ApiError && e.code === 'price_changed'

function StepSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </div>
  )
}

function OptionCard({
  selected,
  disabled,
  onClick,
  children,
}: {
  selected: boolean
  disabled?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'relative flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border bg-surface p-4 text-left transition shadow-card disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-primary ring-2 ring-primary/30' : 'border-border hover:border-primary/40',
      )}
    >
      {children}
      {selected && (
        <span className="ml-auto grid size-6 shrink-0 place-items-center rounded-full bg-primary text-white">
          <Check className="size-4" />
        </span>
      )}
    </button>
  )
}

function AddLink({ to, label }: { to: '/vehicles/new' | '/addresses/new'; label: string }) {
  return (
    <Link
      to={to}
      search={{ returnTo: '/booking' }}
      className="flex items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-border p-4 text-sm font-semibold text-primary hover:border-primary/50"
    >
      <Plus className="size-4" /> {label}
    </Link>
  )
}

function DateTimeStep({
  detail,
  date,
  onDateChange,
  slot,
  onSlotChange,
}: {
  /** Detail: no "wash now", and pickups at least DETAIL_LEAD_MS ahead. */
  detail: boolean
  date: string
  onDateChange: (date: string) => void
  slot?: string
  onSlotChange: (slot: string) => void
}) {
  const days = useMemo(() => {
    const today = new Date()
    return Array.from({ length: DAYS_AHEAD }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)
      return { iso: isoDate(d), date: d, isSunday: d.getDay() === 0 }
    })
  }, [])
  const slots = useQuery(timeSlotsQuery(date))
  const now = Date.now() + (detail ? DETAIL_LEAD_MS : 0)
  const available = slots.data?.filter((s) => s.available && new Date(s.start).getTime() > now) ?? []

  return (
    <div className="space-y-6">
      {/* Same look as the home "Solicitar lavagem" card: the main way to order. */}
      {!detail && (
        <button
          type="button"
          onClick={() => onSlotChange(NOW)}
          aria-pressed={slot === NOW}
          className={cx(
            'group relative flex w-full cursor-pointer items-center gap-4 overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-br from-ink to-primary-dark p-5 text-left text-white shadow-lg ring-2 transition hover:-translate-y-0.5 hover:shadow-xl active:translate-y-0 sm:p-6',
            slot === NOW ? 'ring-signal' : 'ring-transparent',
          )}
        >
          <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-full bg-signal text-ink">
            <Zap className="size-6" fill="currentColor" />
          </span>
          <span className="relative z-10 min-w-0 flex-1">
            <span className="block text-lg font-bold">{m.wash_now()}</span>
            <span className="mt-0.5 block text-sm text-white/70">
              {m.we_call_the_available_washers_as_soon()}
            </span>
          </span>
          <span
            className={cx(
              'relative z-10 hidden h-11 shrink-0 items-center gap-2 rounded-[var(--radius-control)] px-5 font-semibold transition-colors sm:inline-flex',
              slot === NOW ? 'bg-white text-ink' : 'bg-signal text-ink group-hover:bg-signal-dark',
            )}
          >
            {slot === NOW ? (
              <>
                <Check className="size-4" /> {m.selected()}
              </>
            ) : (
              <>
                {m.order_now()} <ArrowRight className="size-4" />
              </>
            )}
          </span>
          <span className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full bg-signal text-ink sm:hidden">
            {slot === NOW ? <Check className="size-5" /> : <ArrowRight className="size-5" />}
          </span>
          <Waterline className="!-right-56 !-bottom-64" />
        </button>
      )}
      {!detail && <p className="text-sm font-medium text-muted">{m.or_book_a_time()}</p>}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {days.map(({ iso, date: d, isSunday }) => (
          <button
            key={iso}
            type="button"
            disabled={isSunday}
            onClick={() => onDateChange(iso)}
            className={cx(
              'flex w-16 shrink-0 cursor-pointer flex-col items-center rounded-[var(--radius-control)] border py-2.5 transition disabled:cursor-not-allowed disabled:opacity-40',
              iso === date ? 'border-primary bg-primary text-white' : 'border-border bg-surface hover:border-primary/50',
            )}
          >
            <span className="text-xs capitalize opacity-80">{fmt.weekdayShort(d)}</span>
            <span className="text-lg font-semibold">{d.getDate()}</span>
          </button>
        ))}
      </div>

      <div>
        <p className="mb-3 text-sm font-medium text-muted capitalize">{fmt.dateLong(`${date}T12:00:00`)}</p>
        {slots.isPending ? (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : slots.isError ? (
          <ErrorState message={errorMessage(slots.error)} onRetry={() => slots.refetch()} />
        ) : available.length === 0 ? (
          <p className="rounded-[var(--radius-card)] border border-dashed border-border p-6 text-center text-sm text-muted">
            {m.no_times_available_on_this_day_choose()}
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {available.map((s) => (
              <button
                key={s.start}
                type="button"
                onClick={() => onSlotChange(s.start)}
                className={cx(
                  'h-12 cursor-pointer rounded-[var(--radius-control)] border font-semibold transition',
                  s.start === slot ? 'border-primary bg-primary text-white' : 'border-border bg-surface hover:border-primary/50',
                )}
              >
                {fmt.time(s.start)}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/** Shops open at the pickup time and with no other pickup near it. */
function ShopStep({
  addressId,
  pickupAt,
  selected,
  onSelect,
}: {
  addressId?: string
  pickupAt: string
  selected?: DetailShopCard
  onSelect: (shop: DetailShopCard) => void
}) {
  const shops = useQuery(detailShopsQuery(addressId, pickupAt))
  if (shops.isPending) return <Skeleton className="h-24" />
  if (shops.isError) return <ErrorState message={errorMessage(shops.error)} onRetry={() => shops.refetch()} />
  if (shops.data.length === 0) {
    return <EmptyState icon={<Store />} title={m.no_shop_free_at_this_time()} message={m.go_back_and_choose_another_time()} />
  }
  return (
    <div className="space-y-3">
      <p className="-mt-2 text-sm text-muted">
        {m.shops_that_pick_up_cars_on_and({ pickupAt: fmt.dateTime(pickupAt) })}
      </p>
      {shops.data.map((s) => (
        <OptionCard key={s.id} selected={s.id === selected?.id} onClick={() => onSelect(s)}>
          <ShopLine shop={s} />
        </OptionCard>
      ))}
    </div>
  )
}

function SummaryRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-primary [&>svg]:size-5">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="truncate text-sm">{value}</p>
      </div>
    </div>
  )
}

interface OrderBreakdown {
  lines: { car: CarChoice; vehicle?: { brand: string; model: string } }[]
  quote: OrderQuote
}

function PriceBreakdown({ breakdown: { lines, quote } }: { breakdown: OrderBreakdown }) {
  return (
    <dl className="mb-3 space-y-1.5 text-sm">
      {lines.map((l, i) => (
        <div key={l.car.vehicleId} className="flex justify-between gap-2">
          <dt className="truncate text-muted">{l.vehicle ? vehicleDisplayName(l.vehicle) : m.car()}</dt>
          <dd>{fmt.minor(quote.items[i]!, quote.currency)}</dd>
        </div>
      ))}
      {quote.discountCents > 0 && (
        <div className="flex justify-between text-success">
          <dt>{m.discount()}</dt>
          <dd>- {fmt.minor(quote.discountCents, quote.currency)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
        <dt>{m.total()}</dt>
        <dd>{fmt.minor(quote.totalCents, quote.currency)}</dd>
      </div>
    </dl>
  )
}

function NavButtons({
  step,
  last,
  detail,
  canContinue,
  loading,
  onBack,
  onNext,
  total,
}: {
  step: number
  last: boolean
  detail: boolean
  canContinue: boolean
  loading: boolean
  onBack: () => void
  onNext: () => void
  total?: string
}) {
  return (
    <div className="flex gap-2">
      {step > 0 && (
        <Button variant="outline" aria-label={m.back()} onClick={onBack} className="!px-4">
          <ArrowLeft className="size-5" />
        </Button>
      )}
      <Button block disabled={!canContinue} loading={loading} onClick={onNext}>
        {!last
          ? m.continue_text()
          : detail
            ? m.ask_for_a_quote()
            : m.confirm_order({ value: total ? ` · ${total}` : '' })}
        {!last && <ArrowRight className="size-5" />}
      </Button>
    </div>
  )
}
