import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { CountrySelect } from '~/components/country'
import { ShopLine } from '~/components/detail'
import { iconFor, ServiceCard } from '~/components/domain'
import { Chip, ErrorState, PageHeader, SectionHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { useFeature } from '~/lib/features'
import { fmt } from '~/lib/format'
import { BASE_COUNTRY, DETAIL_SERVICE, VEHICLE_TYPES, fitsVehicle, vehicleTypeInfo, type VehicleType } from '~/lib/models'
import { addressesQuery, catalogQuery, detailShopsQuery } from '~/lib/queries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/services')({
  head: () => ({ meta: [{ title: m.services_wash_home() }] }),
  component: ServicesPage,
})

function ServicesPage() {
  const addresses = useQuery(addressesQuery)
  const [picked, setPicked] = useState<string>()
  const country = picked ?? addresses.data?.[0]?.country ?? BASE_COUNTRY
  const catalog = useQuery(catalogQuery(country))
  const [type, setType] = useState<VehicleType>('hatch')
  const detailOn = useFeature('detail') && country === BASE_COUNTRY
  const shops = useQuery({ ...detailShopsQuery(), enabled: detailOn })

  return (
    <div>
      <PageHeader title={m.services()} subtitle={m.prices_vary_with_the_type_of_vehicle()} back="/home" />

      <CountrySelect value={country} onChange={setPicked} label={m.where_will_the_wash_be()} className="mb-5 max-w-xs" />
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
                  price={service.prices[type]}
                  currency={catalog.data.currency}
                />
              </Link>
            ))}
          </div>

          {detailOn && (
            <section className="space-y-3">
              <SectionHeader title={m.detail_with_a_quote()} />
              <Link
                to="/booking"
                search={{ serviceId: DETAIL_SERVICE }}
                className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-card hover:border-primary/50"
              >
                <Sparkles className="size-5 shrink-0 text-primary" />
                <span className="flex-1 text-sm text-muted">
                  {m.a_specialized_shop_picks_up_the_car_3()}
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
                <p className="text-sm text-muted">{m.no_shop_is_taking_orders_now_in()}</p>
              )}
            </section>
          )}

          <section className="space-y-3">
            <SectionHeader title={m.add_ons_2()} />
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
                    <span className="font-semibold">+ {fmt.minor(addOn.priceCents, catalog.data.currency)}</span>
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
