import { createFileRoute } from '@tanstack/react-router'
import { ProductEditor } from '~/components/store/product-editor'
import { PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/products/new')({
  head: () => ({ meta: [{ title: m.new_product_store() }] }),
  component: () => (
    <div>
      <PageHeader title={m.new_product()} back="/admin/store/products" />
      <ProductEditor base="admin/store" />
    </div>
  ),
})
