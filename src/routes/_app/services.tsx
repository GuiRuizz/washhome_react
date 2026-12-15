import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { iconFor, ServiceCard } from '~/components/domain'
import { Chip, ErrorState, PageHeader, SectionHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { VEHICLE_TYPES, vehicleTypeInfo, type VehicleType } from '~/lib/models'
import { calculatePrice } from '~/lib/pricing'
import { catalogQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/services')({
  head: () => ({ meta: [{ title: 'Serviços · Wash Home' }] }),
  component: ServicesPage,
})

function ServicesPage() {
  const catalog = useQuery(catalogQuery)
  const [type, setType] = useState<VehicleType>('hatch')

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
            {catalog.data.services.map((service) => (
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
