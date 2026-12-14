import { createFileRoute } from '@tanstack/react-router'
import { NewProductLink, ProductsTable } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/sponsor/products/')({
  head: () => ({ meta: [{ title: 'Produtos · Painel do parceiro' }] }),
  component: () => (
    <div>
      <PageHeader title="Produtos" subtitle="Novos produtos passam pela análise da Wash Home antes de entrar na loja." action={<NewProductLink to="/sponsor/products/new" />} />
      <ProductsTable base="sponsor" />
    </div>
  ),
})

