import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Car, Pencil, Plus, Star, Trash } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { vehicleDisplayName, vehicleTypeInfo, type Vehicle } from '~/lib/models'
import { useDeleteVehicle, useSetPrimaryVehicle, vehiclesQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/vehicles/')({
  head: () => ({ meta: [{ title: 'Meus veículos · Wash Home' }] }),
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
        <span className="hidden sm:inline">Adicionar</span>
      </Button>
    </Link>
  )

  return (
    <div>
      <PageHeader title="Meus veículos" back="/home" action={addButton} />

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
          title="Nenhum veículo cadastrado"
          message="Cadastre seu carro para solicitar uma lavagem."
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
                    {vehicle.isPrimary && <Badge icon={<Star />}>Principal</Badge>}
                  </div>
                  <p className="text-sm text-muted">
                    {vehicle.plate} · {vehicle.color} · {vehicleTypeInfo[vehicle.type].label}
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
                    Tornar principal
                  </Button>
                )}
                <Link to="/vehicles/$vehicleId" params={{ vehicleId: vehicle.id }}>
                  <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />}>
                    Editar
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  className="!text-error hover:!bg-error/10"
                  icon={<Trash className="size-4" />}
                  onClick={() => setToDelete(vehicle)}
                >
                  Excluir
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(undefined)}
        title="Excluir veículo?"
        description={toDelete ? `${vehicleDisplayName(toDelete)} (${toDelete.plate}) será removido.` : ''}
        confirmLabel="Excluir"
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              toast('Veículo excluído', 'success')
              setToDelete(undefined)
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
      />
    </div>
  )
}
