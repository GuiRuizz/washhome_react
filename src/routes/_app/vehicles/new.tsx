import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { PageHeader } from '~/components/ui'
import { VehicleForm } from '~/components/vehicle-form'

export const Route = createFileRoute('/_app/vehicles/new')({
  validateSearch: z.object({ returnTo: z.string().startsWith('/').optional() }),
  head: () => ({ meta: [{ title: 'Novo veículo · Wash Home' }] }),
  component: () => {
    const { returnTo } = Route.useSearch()
    return (
      <div>
        <PageHeader title="Novo veículo" back={returnTo ?? '/vehicles'} />
        <VehicleForm returnTo={returnTo} />
      </div>
    )
  },
})
