import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Car, ChevronDown, MapPin, Plus, Receipt, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { OrderStatusBadge, ServiceCard } from '~/components/domain'
import { Avatar, Button, Card, Dialog, ErrorState, Progress, SectionHeader, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { isActiveStatus, shortAddress, statusProgressIndex, type Order } from '~/lib/models'
import { calculatePrice } from '~/lib/pricing'
import { addressesQuery, catalogQuery, ordersQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/home')({
  head: () => ({ meta: [{ title: 'Início · Wash Home' }] }),
  component: HomePage,
})

function HomePage() {
  const { user } = Route.useRouteContext()
  const addresses = useQuery(addressesQuery)
  const orders = useQuery(ordersQuery)
  const catalog = useQuery(catalogQuery)
  const [selectedId, setSelectedId] = useState<string>()
  const [pickerOpen, setPickerOpen] = useState(false)

  const addressList = addresses.data ?? []
  const selected = addressList.find((a) => a.id === selectedId) ?? addressList[0]
  const activeOrder = orders.data?.find((o) => isActiveStatus(o.status))
  const firstName = user.name.split(' ')[0] || 'cliente'

  return (
    <div className="space-y-8">
      <header className="flex items-center gap-4">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">Olá, {firstName}</h1>
          <p className="text-sm text-muted">Vamos deixar seu carro brilhando?</p>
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
          className="flex items-center gap-3 rounded-[var(--radius-card)] border border-dashed border-border p-4 hover:border-primary/50"
        >
          <MapPin className="size-5 text-primary" />
          <div>
            <p className="font-semibold">Selecione um endereço</p>
            <p className="text-sm text-muted">Toque para cadastrar onde quer a lavagem</p>
          </div>
        </Link>
      )}

      <div className={cx('grid gap-4', activeOrder && 'lg:grid-cols-2')}>
        {activeOrder && <ActiveOrderCard order={activeOrder} />}
        <Link
          to="/booking"
          search={{ addressId: selected?.id }}
          className="bg-metal group block rounded-[var(--radius-card)] p-6 text-white shadow-sm"
        >
          <Sparkles className="size-7" />
          <p className="mt-5 text-2xl font-semibold tracking-tight">Solicitar lavagem</p>
          <p className="mt-1 text-white/85">Seu carro limpo, sem sair do lugar.</p>
          <span className="mt-6 inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-white px-4 py-3 font-semibold text-primary-dark transition group-hover:gap-3">
            Pedir agora <ArrowRight className="size-4" />
          </span>
        </Link>
      </div>

      <section className="space-y-3">
        <SectionHeader
          title="Serviços populares"
          action={
            <Link to="/services" className="text-sm font-semibold text-primary hover:underline">
              Ver todos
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
                  price={calculatePrice({ service, vehicleType: 'hatch', multipliers: catalog.data.vehicleMultipliers }).total}
                />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader title="Atalhos" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(
            [
              { to: '/vehicles', label: 'Meus veículos', icon: Car },
              { to: '/orders', label: 'Histórico', icon: Receipt },
              { to: '/addresses', label: 'Endereços', icon: MapPin },
              { to: '/services', label: 'Serviços', icon: Sparkles },
            ] as const
          ).map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex h-24 flex-col justify-between rounded-[var(--radius-card)] border border-border bg-elevated p-4 transition hover:border-primary/40"
            >
              <Icon className="size-6 text-primary" />
              <span className="text-sm font-medium text-muted">{label}</span>
            </Link>
          ))}
        </div>
      </section>

      <Dialog open={pickerOpen} onClose={() => setPickerOpen(false)} title="Escolher endereço">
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
            Adicionar endereço
          </Button>
        </Link>
      </Dialog>
    </div>
  )
}

function ActiveOrderCard({ order }: { order: Order }) {
  return (
    <Link
      to="/tracking/$orderId"
      params={{ orderId: order.id }}
      className="block rounded-[var(--radius-card)] border border-border bg-elevated p-5 transition hover:border-primary/40"
    >
      <div className="flex items-center justify-between">
        <OrderStatusBadge status={order.status} />
        <span className="text-xs font-medium text-muted">{fmt.shortId(order.id)}</span>
      </div>
      <p className="mt-4 font-semibold">{order.service?.name}</p>
      <p className="text-sm text-muted">{fmt.dateTime(order.scheduledAt)}</p>
      <Progress className="mt-5" value={(statusProgressIndex(order.status) + 1) / 6} />
      <span className="mt-4 inline-flex items-center gap-1.5 font-semibold text-primary dark:text-primary-light">
        Acompanhar pedido <ArrowRight className="size-4" />
      </span>
    </Link>
  )
}
