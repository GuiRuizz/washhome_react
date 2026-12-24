import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ShopLine } from '~/components/detail'
import { iconFor, ServiceCard } from '~/components/domain'
import { Chip, ErrorState, PageHeader, SectionHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { useFeature } from '~/lib/features'
import { fmt } from '~/lib/format'
import { DETAIL_SERVICE, VEHICLE_TYPES, fitsVehicle, vehicleTypeInfo, type VehicleType } from '~/lib/models'
import { calculatePrice } from '~/lib/pricing'
import { catalogQuery, detailShopsQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/services')({
  head: () => ({ meta: [{ title: 'Serviços · Wash Home' }] }),
  component: ServicesPage,
})

function ServicesPage() {
  const catalog = useQuery(catalogQuery)
  const [type, setType] = useState<VehicleType>('hatch')
  const detailOn = useFeature('detail')
  const shops = useQuery({ ...detailShopsQuery(), enabled: detailOn })

  return (
    <div>
      <PageHeader title="Serviços" subtitle="Preços variam conforme o tipo do veículo." back="/home" />

      <div className="mb-6 flex flex-wrap gap-2">
        {VEHICLE_TYPES.map((t) => (
          <Chip key={t} selected={t === type} onClick={() => setType(t)}>
            {vehicleTypeInfo[t].label}
          </Chip>
        ))}
      </div>

      {catalog.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : catalog.isError ? (
        <ErrorState message={errorMessage(catalog.error)} onRetry={() => catalog.refetch()} />
      ) : (
        <div className="space-y-10">
          <div className="grid gap-3 sm:grid-cols-2">
            {catalog.data.services.filter((service) => fitsVehicle(service, type)).map((service) => (
              <Link key={service.id} to="/booking" search={{ serviceId: service.id }}>
                <ServiceCard
                  service={service}
                  vehicleType={type}
                  price={
                    calculatePrice({ service, vehicleType: type, multipliers: catalog.data.vehicleMultipliers })
                      .total
                  }
                />
              </Link>
            ))}
          </div>

          {detailOn && (
            <section className="space-y-3">
              <SectionHeader title="Detail com orçamento" />
              <Link
                to="/booking"
                search={{ serviceId: DETAIL_SERVICE }}
                className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-card hover:border-primary/50"
              >
                <Sparkles className="size-5 shrink-0 text-primary" />
                <span className="flex-1 text-sm text-muted">
                  Uma loja especializada busca o carro, faz o detalhamento e devolve. O preço vem no orçamento da loja,
                  com os adicionais que você pedir.
                </span>
              </Link>
              {shops.isPending ? (
                <Skeleton className="h-16" />
              ) : shops.data?.length ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {shops.data.map((shop) => (
                    <li key={shop.id} className="rounded-[var(--radius-card)] border border-border bg-surface p-3">
                      <ShopLine shop={shop} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Nenhuma loja atendendo agora. No pedido você vê as lojas livres no horário que escolher.</p>
              )}
            </section>
          )}

          <section className="space-y-3">
            <SectionHeader title="Adicionais" />
            <div className="grid gap-3 sm:grid-cols-2">
              {catalog.data.addOns.map((addOn) => {
                const Icon = iconFor(addOn.icon)
                return (
                  <div
                    key={addOn.id}
                    className="flex items-center gap-3 shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4"
                  >
                    <span className="grid size-10 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary">
                      <Icon className="size-5" />
                    </span>
                    <span className="flex-1 font-medium">{addOn.name}</span>
                    <span className="font-semibold">+ {fmt.currency(addOn.price)}</span>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
