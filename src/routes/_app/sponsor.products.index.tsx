import { createFileRoute } from '@tanstack/react-router'
import { NewProductLink, ProductsTable } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/sponsor/products/')({
  head: () => ({ meta: [{ title: m.products_partner_panel() }] }),
  component: () => (
    <div>
      <PageHeader title={m.products()} subtitle={m.new_products_are_reviewed_by_wash_home()} action={<NewProductLink to="/sponsor/products/new" />} />
      <ProductsTable base="sponsor" />
    </div>
  ),
})

