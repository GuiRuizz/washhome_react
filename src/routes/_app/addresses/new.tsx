import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { AddressForm } from '~/components/address-form'
import { PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/addresses/new')({
  validateSearch: z.object({ returnTo: z.string().startsWith('/').optional() }),
  head: () => ({ meta: [{ title: m.new_address_wash_home() }] }),
  component: () => {
    const { returnTo } = Route.useSearch()
    return (
      <div>
        <PageHeader title={m.new_address()} back={returnTo ?? '/addresses'} />
        <AddressForm returnTo={returnTo} />
      </div>
    )
  },
})
