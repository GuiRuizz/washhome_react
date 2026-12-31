import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ProductEditor } from '~/components/store/product-editor'
import { ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { panelProductQuery } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/sponsor/products/$productId')({
  head: () => ({ meta: [{ title: m.product_partner_panel() }] }),
  component: SponsorProduct,
})

function SponsorProduct() {
  const { productId } = Route.useParams()
  const product = useQuery(panelProductQuery('sponsor', productId))
  return (
    <div>
      <PageHeader title={product.data?.name ?? m.product()} subtitle={product.data ? m.code({ join: product.data.sku }) : undefined} back="/sponsor/products" />
      {product.isPending ? (
        <LoadingState />
      ) : product.isError ? (
        <ErrorState message={errorMessage(product.error)} onRetry={() => product.refetch()} />
      ) : (
        <ProductEditor key={product.data.id} base="sponsor" product={product.data} />
      )}
    </div>
  )
}
