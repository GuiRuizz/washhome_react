import { createFileRoute } from '@tanstack/react-router'
import { ProductEditor } from '~/components/store/product-editor'
import { PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/sponsor/products/new')({
  head: () => ({ meta: [{ title: m.new_product_partner_panel() }] }),
  component: () => (
    <div>
      <PageHeader title={m.new_product()} back="/sponsor/products" />
      <ProductEditor base="sponsor" />
    </div>
  ),
})
