import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { ArrowRight, Car, CalendarClock, Clock, MapPinned, Star, Ticket } from 'lucide-react'
import { useEffect, useState, type MouseEvent } from 'react'
import { Logo, Skeleton, Waterline, cx } from '~/components/ui'
import { fmt } from '~/lib/format'
import { BASE_COUNTRY, homeFor, ORDER_PROGRESSION, orderStatusLabel, vehicleTypeInfo, type VehicleType } from '~/lib/models'
import { catalogQuery, countriesQuery } from '~/lib/queries'
import { CountrySelect } from '~/components/country'
import { LanguageSelect } from '~/components/language'
import { m } from '~/paraglide/messages'

// Public landing page. Signed-in users go straight to their area.
export const Route = createFileRoute('/')({
  head: () => ({ meta: [{ title: m.wash_home_car_wash_wherever_you_are() }] }),
  beforeLoad: ({ context }) => {
    if (context.user) throw redirect({ to: homeFor(context.user.role) })
  },
  // The catalog endpoint is public; prefetch so prices render on the server.
  loader: ({ context: { queryClient } }) =>
    Promise.all([queryClient.prefetchQuery(catalogQuery(BASE_COUNTRY)), queryClient.prefetchQuery(countriesQuery)]).then(() => {}),
  component: LandingPage,
})

const SIGNUP = { to: '/register', search: { redirect: '/booking' } } as const

function LandingPage() {
  // A visitor has no address yet, so they pick the country of the prices.
  const [country, setCountry] = useState(BASE_COUNTRY)
  return (
    <div className="bg-bg">
      <Hero country={country} />
      <Pricing country={country} onCountryChange={setCountry} />
      <HowItWorks />
      <WasherBand />
      <FinalCta />
      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Logo />
          <p>© {new Date().getFullYear()} {m.wash_home_car_wash_wherever_you_are_2()}</p>
        </div>
      </footer>
    </div>
  )
}

// ---------------------------------------------------------------- Hero

const sections = [
  { id: 'precos', get label() { return m.prices() } },
  { id: 'como-funciona', get label() { return m.how_it_works() } },
  { id: 'washer', get label() { return m.become_a_washer() } },
] as const

/** Smooth in-page jump for the header links; instant when the user prefers reduced motion. */
function scrollToSection(e: MouseEvent<HTMLAnchorElement>) {
  const id = e.currentTarget.hash.slice(1)
  const target = document.getElementById(id)
  if (!target) return
  e.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  // Update the hash only after the scroll ends: TanStack Router reacts to
  // replaceState by restoring the scroll, which cancels the smooth animation.
  // Keep the router's history state: replacing it with null makes it treat this as a new location.
  const setHash = () => history.replaceState(history.state, '', `#${id}`)
  if (reduce) setHash()
  else window.addEventListener('scrollend', setHash, { once: true })
  target.focus({ preventScroll: true })
}

function Hero({ country }: { country: string }) {
  const catalog = useQuery(catalogQuery(country))
  const cheapest = catalog.data?.services.length
    ? Math.min(...catalog.data.services.map((s) => s.prices.hatch))
    : undefined

  return (
    <section className="relative overflow-hidden bg-ink text-white dark:border-b dark:border-white/8">
      <Waterline className="!-top-72 !-right-72 !bottom-auto !size-[56rem] !text-primary-light/15" />
      <header className="relative z-10 mx-auto flex max-w-6xl items-center gap-6 px-5 py-5 sm:px-8">
        <Link to="/" aria-label={m.wash_home_home_page()}>
          <Logo onDark />
        </Link>
        <nav className="ml-auto hidden items-center gap-7 text-sm font-medium text-white/70 md:flex">
          {sections.map(({ id, label }) => (
            <a key={id} href={`#${id}`} onClick={scrollToSection} className="hover:text-white">
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <LanguageSelect onDark />
          <Link to="/login" className="rounded-[var(--radius-control)] px-3 py-2 text-sm font-semibold text-white/85 hover:text-white">
            {m.sign_in()}
          </Link>
          <Link
            {...SIGNUP}
            className="hidden rounded-[var(--radius-control)] bg-white/10 px-4 py-2 text-sm font-semibold ring-1 ring-white/15 hover:bg-white/15 sm:inline-block"
          >
            {m.sign_up()}
          </Link>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-14 px-5 pt-10 pb-20 sm:px-8 lg:grid-cols-[1.35fr_1fr] lg:pt-16 lg:pb-28">
        <div>
          <h1 className="font-display text-[2.75rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-[4.25rem]">
            {m.your_car_washed_at_your_doorstep()}
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/70">
            {m.choose_the_service_and_the_time_a()}
          </p>
          <div className="mt-9 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link
              {...SIGNUP}
              className="group inline-flex h-14 items-center justify-center gap-3 rounded-[var(--radius-control)] bg-signal px-7 text-lg font-bold text-ink shadow-[0_8px_24px_-8px_rgb(255_200_61/0.6)] transition-colors hover:bg-signal-dark"
            >
              {m.request_my_wash()}
              <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link to="/login" className="px-2 text-center font-semibold text-white/80 hover:text-white">
              {m.i_already_have_an_account()}
            </Link>
          </div>
          <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4 text-sm">
            <div>
              <dt className="text-white/55">{m.basic_wash()}</dt>
              <dd className="mt-0.5 text-base font-semibold">
                {cheapest != null ? m.from_text_2({ cheapest: fmt.minor(cheapest, catalog.data!.currency) }) : m.price_shown_when_you_order()}
              </dd>
            </div>
            <div>
              <dt className="text-white/55">{m.first_order()}</dt>
              <dd className="mt-0.5 flex items-center gap-1.5 text-base font-semibold">
                <Ticket className="size-4 text-signal" /> {m.n_10_off_with_bemvindo10()}
              </dd>
            </div>
          </dl>
        </div>

        <TrackingPreview />
      </div>
    </section>
  )
}

/** Illustration of the tracking screen: the order advances once on load, then holds. */
function TrackingPreview() {
  const target = ORDER_PROGRESSION.indexOf('onTheWay')
  const [step, setStep] = useState(target)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setStep(0)
    const timers = Array.from({ length: target }, (_, i) => setTimeout(() => setStep(i + 1), 700 + i * 650))
    return () => timers.forEach(clearTimeout)
  }, [target])

  const onTheWay = step >= target

  return (
    <figure aria-label={m.example_of_the_order_tracking_screen()} className="relative mx-auto w-full max-w-md">
      <div className="overflow-hidden rounded-[20px] bg-white text-ink shadow-[0_30px_80px_-20px_rgb(0_0_0/0.55)] ring-1 ring-white/10">
        <MiniMap moving={onTheWay} />
        <div className="p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#5b6b7f]">{m.order_4821()}</p>
              <p className="mt-0.5 text-lg font-bold">{m.full_wash()}</p>
              <p className="text-sm text-[#5b6b7f]">Sedan · ABC1D23</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium text-[#5b6b7f]">{m.arrives_in()}</p>
              <p className={cx('text-2xl font-extrabold tabular-nums transition-opacity', !onTheWay && 'opacity-30')}>
                12 min
              </p>
            </div>
          </div>

          <ol className="mt-5 grid grid-cols-6 gap-1.5" aria-label={m.order_steps()}>
            {ORDER_PROGRESSION.map((s, i) => (
              <li key={s} className="min-w-0">
                <span
                  className={cx(
                    'block h-1.5 rounded-full transition-colors duration-500',
                    i <= step ? 'bg-primary' : 'bg-[#dde3ea]',
                  )}
                />
                <span
                  className={cx(
                    'mt-2 block truncate text-[11px] transition-colors duration-500',
                    i === step ? 'font-bold text-ink' : i < step ? 'text-[#5b6b7f]' : 'text-[#5b6b7f]/60',
                  )}
                >
                  {orderStatusLabel[s]}
                </span>
              </li>
            ))}
          </ol>

          <div className="mt-5 flex items-center gap-3 rounded-[12px] bg-[#f2f5f8] p-3">
            <span className="grid size-10 place-items-center rounded-full bg-primary text-sm font-bold text-white">RS</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Rafael S.</p>
              <p className="flex items-center gap-1 text-xs text-[#5b6b7f]">
                <Star className="size-3.5 fill-signal text-signal-dark" /> {m.n_4_9_312_washes()}
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
              {orderStatusLabel[ORDER_PROGRESSION[step]]}
            </span>
          </div>
        </div>
      </div>
    </figure>
  )
}

function MiniMap({ moving }: { moving: boolean }) {
  return (
    <svg viewBox="0 0 400 150" className="block h-36 w-full bg-[#e8eef4]" aria-hidden>
      <g stroke="#ffffff" strokeWidth="10" strokeLinecap="round">
        <path d="M-10 40 H410" />
        <path d="M-10 110 H410" />
        <path d="M70 -10 V160" />
        <path d="M210 -10 V160" />
        <path d="M330 -10 V160" />
      </g>
      <rect x="230" y="55" width="85" height="40" rx="6" fill="#d7e8d2" />
      <path
        d="M70 128 V110 H210 V40 H330"
        fill="none"
        stroke="#1d5fa6"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="1 9"
      />
      <g
        style={{
          transform: moving ? 'translate(210px, 78px)' : 'translate(70px, 120px)',
          transition: 'transform 1.4s cubic-bezier(.4,0,.2,1)',
        }}
      >
        <circle r="13" fill="#1d5fa6" opacity=".18" />
        <circle r="7" fill="#1d5fa6" stroke="#fff" strokeWidth="2.5" />
      </g>
      <g transform="translate(330 40)">
        <circle r="11" fill="#ffc83d" stroke="#0e1c2b" strokeWidth="2" />
        <path d="M-4.5 1 L0 -3.5 L4.5 1 V4.5 H-4.5 Z" fill="#0e1c2b" />
      </g>
    </svg>
  )
}

// ---------------------------------------------------------------- Pricing

const vehicleTypes = Object.keys(vehicleTypeInfo) as VehicleType[]

function Pricing({ country, onCountryChange }: { country: string; onCountryChange: (code: string) => void }) {
  const catalog = useQuery(catalogQuery(country))
  const [vehicle, setVehicle] = useState<VehicleType>('hatch')

  return (
    <section id="precos" tabIndex={-1} className="outline-none scroll-mt-6 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <h2 className="font-display text-4xl font-extrabold sm:text-5xl">{m.how_much_it_costs()}</h2>
            <p className="mt-3 text-lg text-muted">
              {m.the_price_changes_with_the_size_of()}
            </p>
            <CountrySelect value={country} onChange={onCountryChange} label={m.where_will_the_wash_be()} className="mt-5 max-w-xs" />
          </div>
          <div
            role="radiogroup"
            aria-label={m.vehicle_type_2()}
            className="flex max-w-full gap-1 self-start overflow-x-auto rounded-[var(--radius-control)] bg-elevated p-1 lg:self-auto"
          >
            {vehicleTypes.map((type) => (
              <button
                key={type}
                type="button"
                role="radio"
                aria-checked={type === vehicle}
                onClick={() => setVehicle(type)}
                className={cx(
                  'flex h-10 cursor-pointer items-center gap-2 rounded-[7px] px-4 text-sm font-semibold whitespace-nowrap transition-colors',
                  type === vehicle ? 'bg-surface text-fg shadow-card' : 'text-muted hover:text-fg',
                )}
              >
                {type === vehicle && <Car className="size-4 text-primary dark:text-primary-light" />}
                {vehicleTypeInfo[type].label}
              </button>
            ))}
          </div>
        </div>

        <div className="shadow-card mt-10 overflow-hidden rounded-[16px] border border-border bg-surface">
          {catalog.isPending ? (
            <div className="space-y-3 p-6">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : catalog.isError ? (
            <p className="p-8 text-center text-muted">
              {m.the_prices_could_not_be_loaded_now()}
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {catalog.data.services.map((service) => {
                return (
                  <li
                    key={service.id}
                    className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 p-5 sm:grid-cols-[1fr_7rem_8rem_auto] sm:px-7"
                  >
                    <div className="min-w-0">
                      <p className="text-lg font-bold">{service.name}</p>
                      <p className="mt-0.5 text-sm text-muted">{service.description}</p>
                    </div>
                    <p className="hidden items-center gap-1.5 text-sm text-muted sm:flex">
                      <Clock className="size-4" /> {fmt.duration(service.durationMin)}
                    </p>
                    <p className="text-right text-xl font-extrabold tabular-nums sm:text-2xl">{fmt.minor(service.prices[vehicle], catalog.data.currency)}</p>
                    <Link
                      to="/register"
                      search={{ redirect: `/booking?serviceId=${service.id}` }}
                      className="col-span-2 inline-flex h-10 items-center justify-center rounded-[var(--radius-control)] border border-border px-4 text-sm font-semibold transition-colors hover:border-primary hover:text-primary sm:col-span-1 dark:hover:text-primary-light"
                    >
                      {m.book()}
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {catalog.data && catalog.data.addOns.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
            <span className="font-semibold text-fg">{m.add_ons()}</span>
            {catalog.data.addOns.map((a) => (
              <span key={a.id}>
                {a.name} <span className="font-semibold text-fg">+{fmt.minor(a.priceCents, catalog.data.currency)}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- How it works

const steps = [
  { icon: Car, get title() { return m.register_the_vehicle() }, get text() { return m.model_plate_and_type_the_price_already() } },
  { icon: CalendarClock, get title() { return m.choose_the_service_and_time() }, get text() { return m.add_extras_enter_the_address_and_book() } },
  { icon: MapPinned, get title() { return m.follow_the_washer() }, get text() { return m.see_when_they_accepted_when_they_are() } },
  { icon: Star, get title() { return m.review_the_wash() }, get text() { return m.car_ready_you_give_the_rating_the() } },
]

function HowItWorks() {
  return (
    <section id="como-funciona" tabIndex={-1} className="outline-none scroll-mt-6 border-y border-border bg-surface py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 className="font-display max-w-xl text-4xl font-extrabold sm:text-5xl">{m.from_the_order_to_a_clean_car()}</h2>
        <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative">
              <div className="flex items-center gap-3">
                <span className="font-display grid size-10 place-items-center rounded-full bg-ink text-base font-extrabold text-signal dark:bg-signal dark:text-ink">
                  {i + 1}
                </span>
                {i < steps.length - 1 && <span className="hidden h-px flex-1 bg-border lg:block" />}
              </div>
              <Icon className="mt-6 size-6 text-primary dark:text-primary-light" />
              <h3 className="mt-3 text-lg font-bold">{title}</h3>
              <p className="mt-1.5 text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Washer + final CTA

function WasherBand() {
  return (
    <section id="washer" tabIndex={-1} className="outline-none scroll-mt-6 py-20 sm:py-24">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 sm:px-8 lg:grid-cols-[1fr_auto] lg:items-center">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-extrabold sm:text-4xl">{m.do_you_wash_cars_work_as_a()}</h2>
          <p className="mt-3 text-lg text-muted">
            {m.get_orders_near_you_set_when_you()}
          </p>
        </div>
        <Link
          to="/register"
          className="inline-flex h-12 items-center justify-center gap-2 self-start rounded-[var(--radius-control)] bg-primary px-6 font-semibold text-white transition-colors hover:bg-primary-dark lg:self-auto"
        >
          {m.i_want_to_be_a_washer()} <ArrowRight className="size-4" />
        </Link>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="px-5 pb-20 sm:px-8">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[24px] bg-ink px-6 py-14 text-white ring-white/10 sm:px-14 sm:py-20 dark:bg-ink-2 dark:ring-1">
        <Waterline className="!-right-48 !-bottom-80 !text-primary-light/20" />
        <div className="relative z-10 max-w-2xl">
          <h2 className="font-display text-4xl leading-[1.05] font-extrabold sm:text-5xl">
            {m.next_saturday_no_bucket_and_no_hose()}
          </h2>
          <p className="mt-4 text-lg text-white/70">{m.sign_up_in_less_than_a_minute()}</p>
          <Link
            {...SIGNUP}
            className="group mt-9 inline-flex h-14 items-center gap-3 rounded-[var(--radius-control)] bg-signal px-7 text-lg font-bold text-ink transition-colors hover:bg-signal-dark"
          >
            {m.request_my_wash()}
            <ArrowRight className="size-5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </section>
  )
}
