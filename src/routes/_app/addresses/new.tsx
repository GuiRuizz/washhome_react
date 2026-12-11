import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { AddressForm } from '~/components/address-form'
import { PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/addresses/new')({
  validateSearch: z.object({ returnTo: z.string().startsWith('/').optional() }),
  head: () => ({ meta: [{ title: 'Novo endereço · Wash Home' }] }),
  component: () => {
    const { returnTo } = Route.useSearch()
    return (
      <div>
        <PageHeader title="Novo endereço" back={returnTo ?? '/addresses'} />
        <AddressForm returnTo={returnTo} />
      </div>
    )
  },
})
