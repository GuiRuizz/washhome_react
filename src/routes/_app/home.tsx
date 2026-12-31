import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Car, ChevronDown, MapPin, Plus, Receipt, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { OrderStatusBadge, ServiceCard } from '~/components/domain'
import { Avatar, Button, Card, Dialog, ErrorState, Progress, SectionHeader, Skeleton, Waterline, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { BASE_COUNTRY, DETAIL_SERVICE, isActiveStatus, orderTitle, progressionFor, shortAddress, statusProgressIndex, type Order } from '~/lib/models'
import { addressesQuery, catalogQuery, ordersQuery } from '~/lib/queries'
import { useFeature } from '~/lib/features'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/home')({
  head: () => ({ meta: [{ title: m.home_wash_home() }] }),
  component: HomePage,
})

function HomePage() {
  const { user } = Route.useRouteContext()
  const bookingOn = useFeature('booking')
  const detailOn = useFeature('detail')
  const addresses = useQuery(addressesQuery)
  const orders = useQuery(ordersQuery)
  const [selectedId, setSelectedId] = useState<string>()
  const [pickerOpen, setPickerOpen] = useState(false)

  const addressList = addresses.data ?? []
  const selected = addressList.find((a) => a.id === selectedId) ?? addressList[0]
  // The prices are the ones of the place where the wash will be.
  const catalog = useQuery(catalogQuery(selected?.country ?? BASE_COUNTRY))
  const activeOrder = orders.data?.find((o) => isActiveStatus(o.status))
  const firstName = user.name.split(' ')[0] || m.customer_2()

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="font-display text-3xl font-extrabold">{m.hi()} {firstName}</h1>
          <p className="text-sm text-muted">{m.ready_to_make_your_car_shine()}</p>
        </div>
        <Link to="/profile" className="lg:hidden">
          <Avatar name={user.name} photoUrl={user.photoUrl} />
        </Link>
      </header>

      {addresses.isPending ? (
        <Skeleton className="h-16" />
      ) : selected ? (
        <Card onClick={() => setPickerOpen(true)} className="flex items-center gap-3 !py-3">
          <MapPin className="size-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{selected.label}</p>
            <p className="truncate text-sm text-muted">{shortAddress(selected)}</p>
          </div>
          <ChevronDown className="size-5 text-muted" />
        </Card>
      ) : (
        <Link
          to="/addresses/new"
          className="flex items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-primary/40 bg-surface p-4 hover:border-primary"
        >
          <MapPin className="size-5 text-primary" />
          <div>
            <p className="font-semibold">{m.select_an_address()}</p>
            <p className="text-sm text-muted">{m.tap_to_register_where_you_want_the()}</p>
          </div>
        </Link>
      )}

      {(activeOrder || bookingOn) && (
        <div className={cx('grid gap-4', activeOrder && bookingOn && 'lg:grid-cols-2')}>
          {activeOrder && <ActiveOrderCard order={activeOrder} />}
          {bookingOn && (
            <Link
              to="/booking"
              search={{ addressId: selected?.id }}
              className="group relative block overflow-hidden rounded-[var(--radius-card)] bg-ink p-6 text-white sm:p-8"
            >
              <p className="font-display relative z-10 max-w-sm text-2xl leading-tight font-extrabold sm:text-3xl">
                {m.request_a_wash()}
              </p>
              <p className="relative z-10 mt-2 max-w-sm text-white/70">
                {m.choose_the_service_and_the_time_the()}
              </p>
              <span className="relative z-10 mt-6 inline-flex h-11 items-center gap-2 rounded-[var(--radius-control)] bg-signal px-5 font-semibold text-ink transition-colors group-hover:bg-signal-dark">
                {m.order_now()} <ArrowRight className="size-4" />
              </span>
              <Waterline className="!-right-56 !-bottom-64" />
            </Link>
          )}
        </div>
      )}

      {detailOn && (selected?.country ?? BASE_COUNTRY) === BASE_COUNTRY && (
        <Link
          to="/booking"
          search={{ serviceId: DETAIL_SERVICE, addressId: selected?.id }}
          className="flex items-center gap-4 rounded-[var(--radius-card)] border border-border bg-surface p-5 shadow-card hover:border-primary/50"
        >
          <Sparkles className="size-6 shrink-0 text-primary" />
          <div className="flex-1">
            <p className="font-semibold">{m.detail_with_a_quote()}</p>
            <p className="text-sm text-muted">{m.a_specialized_shop_picks_up_the_car_2()}</p>
          </div>
          <ArrowRight className="size-5 text-muted" />
        </Link>
      )}

      <section className="space-y-3">
        <SectionHeader
          title={m.popular_services()}
          action={
            <Link to="/services" className="text-sm font-semibold text-primary hover:underline">
              {m.see_all_2()}
            </Link>
          }
        />
        {catalog.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-52" />
            ))}
          </div>
        ) : catalog.isError ? (
          <ErrorState message={errorMessage(catalog.error)} onRetry={() => catalog.refetch()} />
        ) : (
          <div className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
            {catalog.data.services.map((service) => (
              <Link
                key={service.id}
                to="/booking"
                search={{ serviceId: service.id, addressId: selected?.id }}
                className="w-60 shrink-0 snap-start sm:w-auto"
              >
                <ServiceCard
                  compact
                  service={service}
                  price={service.prices.hatch}
                  currency={catalog.data.currency}
                />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader title={m.shortcuts()} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              { to: '/vehicles', label: m.my_vehicles(), icon: Car },
              { to: '/orders', label: m.history(), icon: Receipt },
              { to: '/addresses', label: m.addresses(), icon: MapPin },
              { to: '/services', label: m.services(), icon: Sparkles },
            ] as const
          ).map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="shadow-card flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-colors hover:border-primary/50"
            >
              <span className="grid size-9 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary dark:text-primary-light">
                <Icon className="size-[18px]" />
              </span>
              <span className="text-sm font-semibold">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <Dialog open={pickerOpen} onClose={() => setPickerOpen(false)} title={m.choose_address()}>
        <div className="space-y-2">
          {addressList.map((address) => (
            <button
              key={address.id}
              type="button"
              onClick={() => {
                setSelectedId(address.id)
                setPickerOpen(false)
              }}
              className={cx(
                'flex w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border p-3 text-left',
                address.id === selected?.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-elevated',
              )}
            >
              <MapPin className="size-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="font-semibold">{address.label}</p>
                <p className="truncate text-sm text-muted">{shortAddress(address)}</p>
              </div>
            </button>
          ))}
        </div>
        <Link to="/addresses/new" className="mt-3 block">
          <Button variant="ghost" size="md" icon={<Plus className="size-4" />}>
            {m.add_address()}
          </Button>
        </Link>
      </Dialog>
    </div>
  )
}

function ActiveOrderCard({ order }: { order: Order }) {
  const trackingOn = useFeature('tracking')
  return (
    <Link
      to={trackingOn ? '/tracking/$orderId' : '/orders/$orderId'}
      params={{ orderId: order.id }}
      className="shadow-card block rounded-[var(--radius-card)] border border-border bg-surface p-5 transition-colors hover:border-primary/50"
    >
      <div className="flex items-center justify-between">
        <OrderStatusBadge status={order.status} />
        <span className="text-xs font-medium text-muted">{fmt.shortId(order.id)}</span>
      </div>
      <p className="mt-4 font-semibold">{orderTitle(order)}</p>
      <p className="text-sm text-muted">{fmt.dateTime(order.scheduledAt)}</p>
      <Progress className="mt-5" value={(statusProgressIndex(order.status, order.kind) + 1) / progressionFor(order.kind).length} />
      <span className="mt-4 inline-flex items-center gap-1.5 font-semibold text-primary dark:text-primary-light">
        {m.track_order()} <ArrowRight className="size-4" />
      </span>
    </Link>
  )
}
