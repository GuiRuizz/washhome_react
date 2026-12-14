import { createFileRoute } from '@tanstack/react-router'
import { ProductEditor } from '~/components/store/product-editor'
import { PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/sponsor/products/new')({
  head: () => ({ meta: [{ title: 'Novo produto · Painel do parceiro' }] }),
  component: () => (
    <div>
      <PageHeader title="Novo produto" back="/sponsor/products" />
      <ProductEditor base="sponsor" />
    </div>
  ),
})
