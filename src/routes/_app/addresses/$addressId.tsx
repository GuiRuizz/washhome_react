import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { AddressForm } from '~/components/address-form'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { addressesQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/addresses/$addressId')({
  head: () => ({ meta: [{ title: 'Editar endereço · Wash Home' }] }),
  component: EditAddressPage,
})

function EditAddressPage() {
  const { addressId } = Route.useParams()
  const addresses = useQuery(addressesQuery)
  const address = addresses.data?.find((a) => a.id === addressId)

  return (
    <div>
      <PageHeader title="Editar endereço" back="/addresses" />
      {addresses.isPending ? (
        <LoadingState />
      ) : addresses.isError ? (
        <ErrorState message={errorMessage(addresses.error)} onRetry={() => addresses.refetch()} />
      ) : address ? (
        <AddressForm address={address} />
      ) : (
        <EmptyState title="Endereço não encontrado" />
      )}
    </div>
  )
}
