import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState, ErrorState, LoadingState, PageHeader } from '~/components/ui'
import { VehicleForm } from '~/components/vehicle-form'
import { errorMessage } from '~/lib/api'
import { vehiclesQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/vehicles/$vehicleId')({
  head: () => ({ meta: [{ title: 'Editar veículo · Wash Home' }] }),
  component: EditVehiclePage,
})

function EditVehiclePage() {
  const { vehicleId } = Route.useParams()
  const vehicles = useQuery(vehiclesQuery)
  const vehicle = vehicles.data?.find((v) => v.id === vehicleId)

  return (
    <div>
      <PageHeader title="Editar veículo" back="/vehicles" />
      {vehicles.isPending ? (
        <LoadingState />
      ) : vehicles.isError ? (
        <ErrorState message={errorMessage(vehicles.error)} onRetry={() => vehicles.refetch()} />
      ) : vehicle ? (
        <VehicleForm vehicle={vehicle} />
      ) : (
        <EmptyState title="Veículo não encontrado" />
      )}
    </div>
  )
}
