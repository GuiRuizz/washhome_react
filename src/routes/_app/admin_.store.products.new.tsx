import { createFileRoute } from '@tanstack/react-router'
import { ProductEditor } from '~/components/store/product-editor'
import { PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/admin_/store/products/new')({
  head: () => ({ meta: [{ title: 'Novo produto · Loja' }] }),
  component: () => (
    <div>
      <PageHeader title="Novo produto" back="/admin/store/products" />
      <ProductEditor base="admin/store" />
    </div>
  ),
})
