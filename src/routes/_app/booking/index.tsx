import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Calendar,
  Car,
  Check,
  CreditCard,
  MapPin,
  Plus,
  QrCode,
  Sparkles,
  Tag,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { z } from 'zod'
import { iconFor, ServiceCard } from '~/components/domain'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  Skeleton,
  Stepper,
  TextArea,
  TextField,
  cx,
} from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt, isoDate } from '~/lib/format'
import {
  PAYMENT_METHODS,
  paymentMethodLabel,
  shortAddress,
  vehicleDisplayName,
  vehicleTypeInfo,
  type PaymentMethod,
} from '~/lib/models'
import { calculatePrice } from '~/lib/pricing'
import {
  addressesQuery,
  catalogQuery,
  orderQuery,
  timeSlotsQuery,
  useCreateOrder,
  validateCoupon,
  vehiclesQuery,
} from '~/lib/queries'

const STEPS = ['Veículo', 'Serviço', 'Endereço', 'Data e horário', 'Resumo'] as const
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
  head: () => ({ meta: [{ title: 'Solicitar lavagem · Wash Home' }] }),
  component: BookingPage,
})

const paymentIcons: Record<PaymentMethod, ReactNode> = {
  pix: <QrCode className="size-5" />,
  creditCard: <CreditCard className="size-5" />,
  cash: <Banknote className="size-5" />,
}

function BookingPage() {
  const search = Route.useSearch()
  const navigate = useNavigate()
  const vehicles = useQuery(vehiclesQuery)
  const addresses = useQuery(addressesQuery)
  const catalog = useQuery(catalogQuery)
  const repeatOrder = useQuery({ ...orderQuery(search.repeat ?? ''), enabled: Boolean(search.repeat) })
  const createOrder = useCreateOrder()

  const [step, setStep] = useState(0)
  const [vehicleId, setVehicleId] = useState<string>()
  const [serviceId, setServiceId] = useState(search.serviceId)
  const [addOnIds, setAddOnIds] = useState<string[]>([])
  const [addressId, setAddressId] = useState(search.addressId)
  const [date, setDate] = useState(() => isoDate(new Date()))
  const [slot, setSlot] = useState<string>()
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix')
  const [notes, setNotes] = useState('')
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<{ code: string; rate: number }>()
  const [couponMessage, setCouponMessage] = useState<{ text: string; ok: boolean }>()
  const [checkingCoupon, setCheckingCoupon] = useState(false)

  // Defaults: primary vehicle and first address, like the Flutter booking controller.
  useEffect(() => {
    if (!vehicleId && vehicles.data?.length) {
      setVehicleId((vehicles.data.find((v) => v.isPrimary) ?? vehicles.data[0])!.id)
    }
  }, [vehicles.data, vehicleId])
  useEffect(() => {
    if (!addressId && addresses.data?.length) setAddressId(addresses.data[0]!.id)
  }, [addresses.data, addressId])

  // "Repetir pedido"
  useEffect(() => {
    const order = repeatOrder.data
    if (!order) return
    if (order.vehicle) setVehicleId(order.vehicle.id)
    if (order.service) setServiceId(order.service.id)
    if (order.address) setAddressId(order.address.id)
    setAddOnIds(order.addOns.map((a) => a.addOnId))
    setPaymentMethod(order.paymentMethod)
  }, [repeatOrder.data])

  const vehicle = vehicles.data?.find((v) => v.id === vehicleId)
  const address = addresses.data?.find((a) => a.id === addressId)
  const service = catalog.data?.services.find((s) => s.id === serviceId)
  const addOns = useMemo(
    () => catalog.data?.addOns.filter((a) => addOnIds.includes(a.id)) ?? [],
    [catalog.data, addOnIds],
  )
  const breakdown =
    service && vehicle
      ? calculatePrice({
          service,
          vehicleType: vehicle.type,
          addOns,
          discountRate: coupon?.rate ?? 0,
          multipliers: catalog.data?.vehicleMultipliers,
        })
      : undefined

  const onDemand = slot === NOW
  const when = onDemand ? 'Agora (lavagem imediata)' : slot ? fmt.dateTime(slot) : undefined
  // Cash can't be refunded if no Washer accepts in time, so "Agora" is paid online.
  const paymentMethods = onDemand ? PAYMENT_METHODS.filter((m) => m !== 'cash') : PAYMENT_METHODS
  useEffect(() => {
    if (onDemand && paymentMethod === 'cash') setPaymentMethod('pix')
  }, [onDemand, paymentMethod])

  const canContinue = [Boolean(vehicle), Boolean(service), Boolean(address), Boolean(slot), true][step]

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) return
    setCheckingCoupon(true)
    setCouponMessage(undefined)
    try {
      const result = await validateCoupon(code)
      if (result.valid) {
        setCoupon({ code, rate: result.rate })
        setCouponMessage({ text: 'Cupom aplicado com sucesso!', ok: true })
      } else {
        setCoupon(undefined)
        setCouponMessage({ text: result.message || 'Cupom inválido', ok: false })
      }
    } catch (e) {
      setCouponMessage({ text: errorMessage(e), ok: false })
    } finally {
      setCheckingCoupon(false)
    }
  }

  const confirm = () => {
    if (!vehicle || !service || !address || !slot) return
    createOrder.mutate(
      {
        vehicleId: vehicle.id,
        serviceId: service.id,
        addOnIds,
        addressId: address.id,
        kind: onDemand ? 'on_demand' : 'scheduled',
        scheduledAt: onDemand ? undefined : slot,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        paymentMethod,
        couponCode: coupon?.code,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: (order) =>
          navigate({ to: '/booking/success/$orderId', params: { orderId: order.id }, replace: true }),
      },
    )
  }

  if (vehicles.isPending || addresses.isPending || catalog.isPending) {
    return (
      <div>
        <PageHeader title="Solicitar lavagem" back="/home" />
        <LoadingState />
      </div>
    )
  }
  if (vehicles.isError || addresses.isError || catalog.isError) {
    const error = vehicles.error ?? addresses.error ?? catalog.error
    return (
      <div>
        <PageHeader title="Solicitar lavagem" back="/home" />
        <ErrorState
          message={errorMessage(error)}
          onRetry={() => {
            vehicles.refetch()
            addresses.refetch()
            catalog.refetch()
          }}
        />
      </div>
    )
  }

  return (
    <div className="pb-24 lg:pb-0">
      <PageHeader title="Solicitar lavagem" back="/home" />
      <div className="mb-8">
        <Stepper current={step} labels={[...STEPS]} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section key={step} className="animate-rise min-w-0">
          {step === 0 && (
            <StepSection title="Qual veículo vamos lavar?">
              {vehicles.data.length === 0 ? (
                <EmptyState
                  icon={<Car />}
                  title="Nenhum veículo cadastrado"
                  message="Cadastre seu carro para continuar."
                  action={
                    <Link to="/vehicles/new" search={{ returnTo: '/booking' }}>
                      <Button size="md" icon={<Plus className="size-4" />}>Cadastrar veículo</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {vehicles.data.map((v) => (
                    <OptionCard key={v.id} selected={v.id === vehicleId} onClick={() => setVehicleId(v.id)}>
                      <Car className="size-5 text-primary" />
                      <div className="min-w-0">
                        <p className="font-semibold">{vehicleDisplayName(v)}</p>
                        <p className="text-sm text-muted">
                          {v.plate} · {vehicleTypeInfo[v.type].label}
                        </p>
                      </div>
                    </OptionCard>
                  ))}
                  <AddLink to="/vehicles/new" label="Adicionar veículo" />
                </div>
              )}
            </StepSection>
          )}

          {step === 1 && (
            <StepSection title="Escolha o serviço">
              <div className="grid gap-3 sm:grid-cols-2">
                {catalog.data.services.map((s) => (
                  <ServiceCard
                    key={s.id}
                    service={s}
                    selected={s.id === serviceId}
                    onClick={() => setServiceId(s.id)}
                    price={
                      vehicle
                        ? calculatePrice({ service: s, vehicleType: vehicle.type, multipliers: catalog.data.vehicleMultipliers }).servicePrice
                        : s.basePrice
                    }
                  />
                ))}
              </div>
              <h3 className="mt-8 mb-3 font-semibold">Adicionais</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {catalog.data.addOns.map((a) => {
                  const Icon = iconFor(a.icon)
                  const checked = addOnIds.includes(a.id)
                  return (
                    <OptionCard
                      key={a.id}
                      selected={checked}
                      onClick={() =>
                        setAddOnIds((ids) => (checked ? ids.filter((id) => id !== a.id) : [...ids, a.id]))
                      }
                    >
                      <Icon className="size-5 text-primary" />
                      <span className="flex-1 font-medium">{a.name}</span>
                      <span className="text-sm font-semibold">+ {fmt.currency(a.price)}</span>
                    </OptionCard>
                  )
                })}
              </div>
            </StepSection>
          )}

          {step === 2 && (
            <StepSection title="Onde será a lavagem?">
              {addresses.data.length === 0 ? (
                <EmptyState
                  icon={<MapPin />}
                  title="Nenhum endereço cadastrado"
                  message="Cadastre onde quer a lavagem para continuar."
                  action={
                    <Link to="/addresses/new" search={{ returnTo: '/booking' }}>
                      <Button size="md" icon={<Plus className="size-4" />}>Cadastrar endereço</Button>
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
                        <p className="truncate text-sm text-muted">{shortAddress(a)}</p>
                      </div>
                    </OptionCard>
                  ))}
                  <AddLink to="/addresses/new" label="Adicionar endereço" />
                </div>
              )}
            </StepSection>
          )}

          {step === 3 && (
            <StepSection title="Quando?">
              <DateTimeStep
                date={date}
                onDateChange={(d) => {
                  setDate(d)
                  setSlot(undefined)
                }}
                slot={slot}
                onSlotChange={setSlot}
              />
            </StepSection>
          )}

          {step === 4 && (
            <StepSection title="Revise seu pedido">
              <Card className="space-y-3">
                <SummaryRow icon={<Car />} label="Veículo" value={vehicle ? vehicleDisplayName(vehicle) : '-'} />
                <SummaryRow icon={<Sparkles />} label="Serviço" value={service?.name ?? '-'} />
                <SummaryRow icon={<Calendar />} label="Quando" value={when ?? '-'} />
                <SummaryRow icon={<MapPin />} label="Endereço" value={address ? shortAddress(address) : '-'} />
              </Card>

              <h3 className="mt-6 mb-2 font-semibold">Cupom de desconto</h3>
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <TextField
                    placeholder="BEMVINDO10"
                    icon={<Tag />}
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyCoupon())}
                  />
                </div>
                <Button variant="secondary" className="!h-14" loading={checkingCoupon} onClick={applyCoupon}>
                  Aplicar
                </Button>
              </div>
              {couponMessage && (
                <p className={cx('mt-2 text-sm font-medium', couponMessage.ok ? 'text-success' : 'text-error')}>
                  {couponMessage.text}
                </p>
              )}

              <h3 className="mt-6 mb-2 font-semibold">Forma de pagamento</h3>
              <div className="grid gap-2 sm:grid-cols-3">
                {paymentMethods.map((m) => (
                  <OptionCard key={m} selected={m === paymentMethod} onClick={() => setPaymentMethod(m)}>
                    <span className="text-primary">{paymentIcons[m]}</span>
                    <span className="text-sm font-medium">{paymentMethodLabel[m]}</span>
                  </OptionCard>
                ))}
              </div>

              <div className="mt-6">
                <TextArea
                  label="Observações para o Washer (opcional)"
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
            <p className="font-semibold">Seu pedido</p>
            <ul className="space-y-1.5 text-sm text-muted">
              <li>{vehicle ? vehicleDisplayName(vehicle) : 'Escolha o veículo'}</li>
              <li>{service?.name ?? 'Escolha o serviço'}</li>
              {addOns.map((a) => (
                <li key={a.id}>+ {a.name}</li>
              ))}
              <li>{when ?? 'Escolha o horário'}</li>
            </ul>
            {breakdown && <PriceBreakdown breakdown={breakdown} />}
            <NavButtons
              step={step}
              canContinue={canContinue}
              loading={createOrder.isPending}
              onBack={() => setStep((s) => s - 1)}
              onNext={() => (step === STEPS.length - 1 ? confirm() : setStep((s) => s + 1))}
              total={breakdown?.total}
            />
            {createOrder.isError && <p className="text-sm text-error">{errorMessage(createOrder.error)}</p>}
          </div>
        </aside>
      </div>

      {/* Mobile footer */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface/95 p-4 backdrop-blur lg:hidden">
        {step === STEPS.length - 1 && breakdown && <PriceBreakdown breakdown={breakdown} />}
        {createOrder.isError && <p className="mb-2 text-sm text-error">{errorMessage(createOrder.error)}</p>}
        <NavButtons
          step={step}
          canContinue={canContinue}
          loading={createOrder.isPending}
          onBack={() => setStep((s) => s - 1)}
          onNext={() => (step === STEPS.length - 1 ? confirm() : setStep((s) => s + 1))}
          total={breakdown?.total}
        />
      </div>
    </div>
  )
}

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
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'relative flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border bg-surface p-4 text-left transition shadow-card',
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
  date,
  onDateChange,
  slot,
  onSlotChange,
}: {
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
  const now = Date.now()
  const available = slots.data?.filter((s) => s.available && new Date(s.start).getTime() > now) ?? []

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => onSlotChange(NOW)}
        aria-pressed={slot === NOW}
        className={cx(
          'flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-card)] border p-4 text-left transition',
          slot === NOW ? 'border-primary bg-primary/10' : 'border-border bg-surface hover:border-primary/50',
        )}
      >
        <Zap className="size-6 shrink-0 text-primary" />
        <span>
          <span className="block font-semibold">Agora</span>
          <span className="block text-sm text-muted">
            Chamamos os Washers disponíveis assim que o pagamento for confirmado. Se ninguém aceitar em 5 minutos, o
            valor é estornado.
          </span>
        </span>
      </button>
      <p className="text-sm font-medium text-muted">Ou agende um horário:</p>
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
            Nenhum horário disponível nesse dia. Escolha outra data.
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

function PriceBreakdown({ breakdown }: { breakdown: ReturnType<typeof calculatePrice> }) {
  return (
    <dl className="mb-3 space-y-1.5 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">Serviço</dt>
        <dd>{fmt.currency(breakdown.servicePrice)}</dd>
      </div>
      {breakdown.addOnsTotal > 0 && (
        <div className="flex justify-between">
          <dt className="text-muted">Adicionais</dt>
          <dd>{fmt.currency(breakdown.addOnsTotal)}</dd>
        </div>
      )}
      {breakdown.discount > 0 && (
        <div className="flex justify-between text-success">
          <dt>Desconto</dt>
          <dd>- {fmt.currency(breakdown.discount)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
        <dt>Total</dt>
        <dd>{fmt.currency(breakdown.total)}</dd>
      </div>
    </dl>
  )
}

function NavButtons({
  step,
  canContinue,
  loading,
  onBack,
  onNext,
  total,
}: {
  step: number
  canContinue: boolean
  loading: boolean
  onBack: () => void
  onNext: () => void
  total?: number
}) {
  const last = step === STEPS.length - 1
  return (
    <div className="flex gap-2">
      {step > 0 && (
        <Button variant="outline" aria-label="Voltar" onClick={onBack} className="!px-4">
          <ArrowLeft className="size-5" />
        </Button>
      )}
      <Button block disabled={!canContinue} loading={loading} onClick={onNext}>
        {last ? `Confirmar pedido${total !== undefined ? ` · ${fmt.currency(total)}` : ''}` : 'Continuar'}
        {!last && <ArrowRight className="size-5" />}
      </Button>
    </div>
  )
}
