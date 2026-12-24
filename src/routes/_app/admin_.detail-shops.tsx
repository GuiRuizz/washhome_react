import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Store } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Chip, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, TextArea } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { detailShopStatusLabel, formatCnae, formatCnpj, type DetailShop, type DetailShopStatus } from '~/lib/models'
import { adminDetailShopsQuery, useReviewDetailShop } from '~/lib/queries'

export const Route = createFileRoute('/_app/admin_/detail-shops')({
  head: () => ({ meta: [{ title: 'Lojas de detail · Wash Home' }] }),
  component: DetailShopsPage,
})

const FILTERS: Array<DetailShopStatus | 'all'> = ['pending', 'approved', 'rejected', 'all']
const tone = { pending: 'warning', approved: 'success', rejected: 'error' } as const

function DetailShopsPage() {
  const [status, setStatus] = useState<DetailShopStatus | 'all'>('pending')
  const shops = useQuery(adminDetailShopsQuery(status))
  const [rejecting, setRejecting] = useState<DetailShop>()

  return (
    <div>
      <PageHeader
        title="Lojas de detail"
        subtitle="O CNPJ já foi conferido na Receita (ativo e com o CNAE). Confira se a marca é do Washer antes de aprovar."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Chip key={f} selected={f === status} onClick={() => setStatus(f)}>
            {f === 'all' ? 'Todas' : detailShopStatusLabel[f]}
          </Chip>
        ))}
      </div>
      {shops.isPending ? (
        <Skeleton className="h-64" />
      ) : shops.isError ? (
        <ErrorState message={errorMessage(shops.error)} onRetry={() => shops.refetch()} />
      ) : shops.data.length === 0 ? (
        <EmptyState icon={<Store />} title="Nenhuma loja" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shops.data.map((shop) => (
            <ShopCard key={shop.id} shop={shop} onReject={() => setRejecting(shop)} />
          ))}
        </div>
      )}
      {rejecting && <RejectDialog shop={rejecting} onClose={() => setRejecting(undefined)} />}
    </div>
  )
}

function ShopCard({ shop, onReject }: { shop: DetailShop; onReject: () => void }) {
  const toast = useToast()
  const review = useReviewDetailShop()
  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{shop.brandName}</p>
          <p className="text-sm text-muted">{shop.legalName}</p>
        </div>
        <Badge tone={tone[shop.status]}>{detailShopStatusLabel[shop.status]}</Badge>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-muted">CNPJ</dt>
        <dd>{formatCnpj(shop.cnpj)}</dd>
        <dt className="text-muted">CNAE</dt>
        <dd>{formatCnae(shop.cnae)}</dd>
        {shop.tradeName && (
          <>
            <dt className="text-muted">Fantasia</dt>
            <dd>{shop.tradeName}</dd>
          </>
        )}
        <dt className="text-muted">Endereço</dt>
        <dd>
          {shop.street}, {shop.number} · {shop.district}, {shop.city} - {shop.state}
        </dd>
        {shop.owner && (
          <>
            <dt className="text-muted">Washer</dt>
            <dd>
              {shop.owner.name} · {shop.owner.phone}
            </dd>
          </>
        )}
        <dt className="text-muted">Enviada</dt>
        <dd>{fmt.dateTime(shop.createdAt)}</dd>
      </dl>
      {shop.rejectReason && <p className="text-sm text-error">Motivo: {shop.rejectReason}</p>}
      {shop.status === 'pending' && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="destructive" size="md" onClick={onReject}>
            Recusar
          </Button>
          <Button
            size="md"
            loading={review.isPending}
            onClick={() =>
              review.mutate(
                { id: shop.id, approve: true },
                { onSuccess: () => toast('Loja aprovada', 'success'), onError: (e) => toast(errorMessage(e), 'error') },
              )
            }
          >
            Aprovar
          </Button>
        </div>
      )}
    </Card>
  )
}

function RejectDialog({ shop, onClose }: { shop: DetailShop; onClose: () => void }) {
  const toast = useToast()
  const review = useReviewDetailShop()
  const [reason, setReason] = useState('')
  return (
    <Dialog
      open
      onClose={onClose}
      title={`Recusar ${shop.brandName}`}
      description="O Washer verá o motivo e poderá corrigir e enviar de novo."
      footer={
        <Button
          size="md"
          variant="destructive"
          loading={review.isPending}
          disabled={reason.trim().length < 3}
          onClick={() =>
            review.mutate(
              { id: shop.id, approve: false, reason: reason.trim() },
              {
                onSuccess: () => {
                  onClose()
                  toast('Loja recusada', 'success')
                },
                onError: (e) => toast(errorMessage(e), 'error'),
              },
            )
          }
        >
          Recusar loja
        </Button>
      }
    >
      <TextArea label="Motivo" maxLength={255} value={reason} onChange={(e) => setReason(e.target.value)} />
    </Dialog>
  )
}
