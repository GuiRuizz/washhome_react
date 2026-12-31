import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Droplet, MapPin, Pencil, Plus, Trash } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, PageHeader, Skeleton } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { addressKindLabel, fullAddress, type Address } from '~/lib/models'
import { addressesQuery, useDeleteAddress } from '~/lib/queries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/addresses/')({
  head: () => ({ meta: [{ title: m.addresses_wash_home() }] }),
  component: AddressesPage,
})

function AddressesPage() {
  const addresses = useQuery(addressesQuery)
  const remove = useDeleteAddress()
  const toast = useToast()
  const [toDelete, setToDelete] = useState<Address>()

  const addButton = (
    <Link to="/addresses/new">
      <Button size="md" icon={<Plus className="size-4" />}>
        <span className="hidden sm:inline">{m.add()}</span>
      </Button>
    </Link>
  )

  return (
    <div>
      <PageHeader title={m.addresses()} back="/home" action={addButton} />

      {addresses.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : addresses.isError ? (
        <ErrorState message={errorMessage(addresses.error)} onRetry={() => addresses.refetch()} />
      ) : addresses.data.length === 0 ? (
        <EmptyState
          icon={<MapPin />}
          title={m.no_address_registered()}
          message={m.register_where_you_want_to_get_the()}
          action={addButton}
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {addresses.data.map((address) => (
            <li key={address.id} className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-primary/10 text-primary">
                  <MapPin className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold">{address.label}</p>
                    <Badge tone="neutral">{addressKindLabel[address.kind]}</Badge>
                    {address.hasWaterAndPower && (
                      <Badge tone="success" icon={<Droplet />}>
                        {m.water_and_power()}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted">{fullAddress(address)}</p>
                  {address.notes && <p className="mt-1 text-sm text-muted italic">“{address.notes}”</p>}
                </div>
              </div>
              <div className="mt-4 flex gap-2">
                <Link to="/addresses/$addressId" params={{ addressId: address.id }}>
                  <Button variant="ghost" size="sm" icon={<Pencil className="size-4" />}>
                    {m.edit()}
                  </Button>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  className="!text-error hover:!bg-error/10"
                  icon={<Trash className="size-4" />}
                  onClick={() => setToDelete(address)}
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
        title={m.delete_the_address()}
        description={toDelete ? m.will_be_removed({ label: toDelete.label }) : ''}
        confirmLabel={m.delete_text()}
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          toDelete &&
          remove.mutate(toDelete.id, {
            onSuccess: () => {
              toast(m.address_deleted(), 'success')
              setToDelete(undefined)
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
      />
    </div>
  )
}
