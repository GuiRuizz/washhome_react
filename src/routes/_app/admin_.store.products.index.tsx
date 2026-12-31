import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'
import { NewProductLink, ProductsTable } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'
import { adminSellersQuery } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/products/')({
  validateSearch: z.object({
    status: z.enum(['draft', 'pending_review', 'published', 'inactive']).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: m.products_store() }] }),
  component: AdminProducts,
})

function AdminProducts() {
  const { status } = Route.useSearch()
  const sellers = useQuery(adminSellersQuery)
  return (
    <div>
      <PageHeader title={m.products()} subtitle={m.catalog_of_wash_home_and_its_partners()} action={<NewProductLink to="/admin/store/products/new" />} />
      <ProductsTable key={status ?? ''} base="admin/store" initialStatus={status ?? ''} sellerFilter={sellers.data} />
    </div>
  )
}
