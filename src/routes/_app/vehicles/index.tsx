import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Car, Pencil, Plus, Star, Trash } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { vehicleDisplayName, vehicleTypeInfo, type Vehicle } from '~/lib/models'
import { useDeleteVehicle, useSetPrimaryVehicle, vehiclesQuery } from '~/lib/queries'
import { savedText } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/vehicles/')({
  head: () => ({ meta: [{ title: m.my_vehicles_wash_home() }] }),
  component: VehiclesPage,
})

function VehiclesPage() {
  const vehicles = useQuery(vehiclesQuery)
  const remove = useDeleteVehicle()
  const setPrimary = useSetPrimaryVehicle()
  const toast = useToast()
  const [toDelete, setToDelete] = useState<Vehicle>()

  const addButton = (
    <Link to="/vehicles/new">
      <Button size="md" icon={<Plus className="size-4" />}>
        <span className="hidden sm:inline">{m.add()}</span>
      </Button>
    </Link>
  )

  return (
    <div>
      <PageHeader title={m.my_vehicles()} back="/home" action={addButton} />

      {vehicles.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : vehicles.isError ? (
        <ErrorState message={errorMessage(vehicles.error)} onRetry={() => vehicles.refetch()} />
      ) : vehicles.data.length === 0 ? (
        <EmptyState
          icon={<Car />}
          title={m.no_vehicle_registered()}
          message={m.register_your_car_to_request_a_wash()}
          action={addButton}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {vehicles.data.map((vehicle) => (
            <li key={vehicle.id} className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary">
                  <Car className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{vehicleDisplayName(vehicle)}</p>
                    {vehicle.isPrimary && <Badge icon={<Star />}>{m.main()}</Badge>}
                  </div>
                  <p className="text-sm text-muted">
                    {vehicle.plate} · {savedText(vehicle.color)} · {vehicleTypeInfo[vehicle.type].label}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {!vehicle.isPrimary && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<Star className="size-4" />}
                    loading={setPrimary.isPending && setPrimary.variables === vehicle.id}
                    onClick={() =>
                      setPrimary.mutate(vehicle.id, {
                        onError: (e) => toast(errorMessage(e), 'error'),
                      })
                    }
                  >
                    {m.set_as_main()}
                  </Button>
                )}
                <Link to="/vehicles/$vehicleId" params={{ vehicleId: vehicle.id }}>
                  <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />}>
                    {m.edit()}
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  className="!text-error hover:!bg-error/10"
                  icon={<Trash className="size-4" />}
                  onClick={() => setToDelete(vehicle)}
                >
                  {m.delete_text()}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(undefined)}
        title={m.delete_the_vehicle()}
        description={toDelete ? m.will_be_removed_2({ toDelete: vehicleDisplayName(toDelete), plate: toDelete.plate }) : ''}
        confirmLabel={m.delete_text()}
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              toast(m.vehicle_deleted(), 'success')
              setToDelete(undefined)
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
      />
    </div>
  )
}
