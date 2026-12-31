import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { ProductEditor } from '~/components/store/product-editor'
import { ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { panelProductQuery } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/products/$productId')({
  head: () => ({ meta: [{ title: m.product_store() }] }),
  component: AdminProduct,
})

function AdminProduct() {
  const { productId } = Route.useParams()
  const product = useQuery(panelProductQuery('admin/store', productId))
  const p = product.data
  return (
    <div>
      <PageHeader title={p?.name ?? m.product()} subtitle={p ? m.code_5({ value: p.seller?.name ?? '', sku: p.sku }) : undefined} back="/admin/store/products" />
      {product.isPending ? (
        <LoadingState />
      ) : product.isError ? (
        <ErrorState message={errorMessage(product.error)} onRetry={() => product.refetch()} />
      ) : (
        <ProductEditor key={product.data.id} base="admin/store" product={product.data} />
      )}
    </div>
  )
}
