import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { PageHeader } from '~/components/ui'
import { VehicleForm } from '~/components/vehicle-form'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/vehicles/new')({
  validateSearch: z.object({ returnTo: z.string().startsWith('/').optional() }),
  head: () => ({ meta: [{ title: m.new_vehicle_wash_home() }] }),
  component: () => {
    const { returnTo } = Route.useSearch()
    return (
      <div>
        <PageHeader title={m.new_vehicle()} back={returnTo ?? '/vehicles'} />
        <VehicleForm returnTo={returnTo} />
      </div>
    )
  },
})
