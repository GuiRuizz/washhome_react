import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { Check, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { z } from 'zod'
import { PhotoStrip } from '~/components/completion'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, TextArea, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt, masks } from '~/lib/format'
import { OrderItemsList } from '~/components/domain'
import { disputeStatusLabel, orderTitle, shortAddress, type CompletionDispute } from '~/lib/models'
import { adminDisputesQuery, useReviewDispute } from '~/lib/queries'

// Support queue: Washers who finished a wash but didn't get the customer's code.
export const Route = createFileRoute('/_app/admin_/disputes')({
  validateSearch: z.object({ status: z.enum(['pending', 'all']).catch('pending') }),
  head: () => ({ meta: [{ title: 'Análises de conclusão · Wash Home' }] }),
  component: DisputesPage,
})

function DisputesPage() {
  const { status } = Route.useSearch()
  const disputes = useQuery(adminDisputesQuery(status))

  return (
    <div>
      <PageHeader title="Análises de conclusão" subtitle="Washers que terminaram o serviço sem receber o código do cliente." />

      <div role="tablist" className="mb-6 inline-flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {(
          [
            ['pending', 'Pendentes'],
            ['all', 'Todas'],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={value}
            role="tab"
            aria-selected={status === value}
            to="/admin/disputes"
            search={{ status: value }}
            className={cx(
              'flex h-9 items-center rounded-[7px] px-4 text-sm font-medium transition',
              status === value ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {label}
          </Link>
        ))}
      </div>

      {disputes.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      ) : disputes.isError ? (
        <ErrorState message={errorMessage(disputes.error)} onRetry={() => disputes.refetch()} />
      ) : disputes.data.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck />}
          title={status === 'pending' ? 'Nenhuma análise pendente' : 'Nenhuma análise ainda'}
          message="Quando um Washer enviar fotos de um serviço sem o código do cliente, a solicitação aparece aqui."
        />
      ) : (
        <ul className="space-y-4">
          {disputes.data.map((d) => (
            <li key={d.id}>
              <DisputeCard dispute={d} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function DisputeCard({ dispute: d }: { dispute: CompletionDispute }) {
  const [decision, setDecision] = useState<'approve' | 'reject'>()
  const o = d.order
  const tone = d.status === 'pending' ? 'warning' : d.status === 'approved' ? 'success' : d.status === 'rejected' ? 'error' : 'neutral'

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">
            Pedido {fmt.shortId(d.orderId)} · {o ? orderTitle(o) : 'Serviço'}
          </p>
          <p className="text-sm text-muted">Enviada em {fmt.dateTime(d.createdAt)}</p>
        </div>
        <Badge tone={tone}>{disputeStatusLabel[d.status]}</Badge>
      </div>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[120px_1fr]">
        <dt className="text-muted">Washer</dt>
        <dd className="font-medium">
          {d.washer?.name ?? '—'} {d.washer?.phone && <span className="font-normal text-muted">· {masks.phone(d.washer.phone)}</span>}
        </dd>
        <dt className="text-muted">Cliente</dt>
        <dd className="font-medium">
          {o?.customer?.name ?? '—'} {o?.customer?.phone && <span className="font-normal text-muted">· {masks.phone(o.customer.phone)}</span>}
        </dd>
        {o && o.items.length > 0 && (
          <>
            <dt className="text-muted">{o.items.length > 1 ? 'Carros' : 'Carro'}</dt>
            <dd>
              <OrderItemsList order={o} detail />
            </dd>
          </>
        )}
        {o?.address && (
          <>
            <dt className="text-muted">Endereço</dt>
            <dd className="font-medium">{shortAddress(o.address)}</dd>
          </>
        )}
        {o && (
          <>
            <dt className="text-muted">Valor</dt>
            <dd className="font-medium">{fmt.currency(o.total)}</dd>
          </>
        )}
      </dl>

      <blockquote className="rounded-[var(--radius-control)] bg-elevated px-4 py-3 text-sm">“{d.reason}”</blockquote>

      <PhotoStrip photos={d.photos} size="lg" />

      {(['before', 'after'] as const).map((stage) => {
        const photos = o?.photos.filter((p) => p.stage === stage) ?? []
        return (
          <div key={stage} className="space-y-2">
            <p className="text-sm font-medium">
              Fotos de {stage === 'before' ? 'antes (cliente)' : 'depois (Washer)'}{' '}
              <span className="font-normal text-muted">
                {photos.length ? `· enviadas em ${fmt.dateTime(photos[photos.length - 1]!.createdAt)}` : '· nenhuma enviada'}
              </span>
            </p>
            {photos.length > 0 && <PhotoStrip photos={photos.map((p) => p.url)} />}
          </div>
        )
      })}

      {d.reviewNote && d.status !== 'pending' && (
        <p className="text-sm text-muted">
          Nota do suporte: <span className="text-fg">“{d.reviewNote}”</span>
        </p>
      )}

      {d.status === 'pending' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="destructive" size="md" icon={<X className="size-4" />} onClick={() => setDecision('reject')}>
            Recusar
          </Button>
          <Button size="md" icon={<Check className="size-4" />} onClick={() => setDecision('approve')}>
            Aprovar e liberar pagamento
          </Button>
        </div>
      )}

      {decision && <ReviewDialog dispute={d} approve={decision === 'approve'} onClose={() => setDecision(undefined)} />}
    </Card>
  )
}

function ReviewDialog({ dispute, approve, onClose }: { dispute: CompletionDispute; approve: boolean; onClose: () => void }) {
  const toast = useToast()
  const review = useReviewDispute()
  const [note, setNote] = useState('')

  return (
    <Dialog
      open
      onClose={onClose}
      title={approve ? 'Aprovar conclusão' : 'Recusar solicitação'}
      description={
        approve
          ? 'O pedido será concluído e o pagamento do Washer será liberado.'
          : 'O pedido continua em andamento. O Washer verá sua nota e poderá enviar novas fotos.'
      }
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Voltar
          </Button>
          <Button
            variant={approve ? 'primary' : 'destructive'}
            size="md"
            loading={review.isPending}
            disabled={!approve && !note.trim()}
            onClick={() =>
              review.mutate(
                { id: dispute.id, approve, note },
                {
                  onSuccess: () => {
                    toast(approve ? 'Conclusão aprovada. Pagamento liberado.' : 'Solicitação recusada.', 'success')
                    onClose()
                  },
                },
              )
            }
          >
            {approve ? 'Aprovar' : 'Recusar'}
          </Button>
        </>
      }
    >
      <TextArea
        label={approve ? 'Nota para o Washer (opcional)' : 'Motivo da recusa'}
        placeholder={approve ? 'Ex.: fotos conferem com o serviço contratado.' : 'Ex.: as fotos não mostram o carro.'}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
      />
      {review.isError && <p className="mt-3 text-sm text-error">{errorMessage(review.error)}</p>}
    </Dialog>
  )
}
