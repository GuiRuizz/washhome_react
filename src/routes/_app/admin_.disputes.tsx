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
import { m } from '~/paraglide/messages'

// Support queue: Washers who finished a wash but didn't get the customer's code.
export const Route = createFileRoute('/_app/admin_/disputes')({
  validateSearch: z.object({ status: z.enum(['pending', 'all']).catch('pending') }),
  head: () => ({ meta: [{ title: m.completion_reviews_wash_home() }] }),
  component: DisputesPage,
})

function DisputesPage() {
  const { status } = Route.useSearch()
  const disputes = useQuery(adminDisputesQuery(status))

  return (
    <div>
      <PageHeader title={m.completion_reviews()} subtitle={m.washers_who_finished_the_service_without_getting()} />

      <div role="tablist" className="mb-6 inline-flex gap-1 rounded-[var(--radius-control)] bg-elevated p-1">
        {(
          [
            ['pending', m.pending_2()],
            ['all', m.all_2()],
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
          title={status === 'pending' ? m.no_pending_reviews() : m.no_reviews_yet()}
          message={m.when_a_washer_sends_photos_of_a()}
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
            {m.order()} {fmt.shortId(d.orderId)} · {o ? orderTitle(o) : m.service()}
          </p>
          <p className="text-sm text-muted">{m.sent_on_2()} {fmt.dateTime(d.createdAt)}</p>
        </div>
        <Badge tone={tone}>{disputeStatusLabel[d.status]}</Badge>
      </div>

      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[120px_1fr]">
        <dt className="text-muted">Washer</dt>
        <dd className="font-medium">
          {d.washer?.name ?? '—'} {d.washer?.phone && <span className="font-normal text-muted">· {masks.phone(d.washer.phone)}</span>}
        </dd>
        <dt className="text-muted">{m.customer()}</dt>
        <dd className="font-medium">
          {o?.customer?.name ?? '—'} {o?.customer?.phone && <span className="font-normal text-muted">· {masks.phone(o.customer.phone)}</span>}
        </dd>
        {o && o.items.length > 0 && (
          <>
            <dt className="text-muted">{o.items.length > 1 ? m.cars() : m.car()}</dt>
            <dd>
              <OrderItemsList order={o} detail />
            </dd>
          </>
        )}
        {o?.address && (
          <>
            <dt className="text-muted">{m.address()}</dt>
            <dd className="font-medium">{shortAddress(o.address)}</dd>
          </>
        )}
        {o && (
          <>
            <dt className="text-muted">{m.amount()}</dt>
            <dd className="font-medium">{fmt.currency(o.total, o.currency)}</dd>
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
              {m.photos_from()} {stage === 'before' ? m.before_customer() : m.after_washer()}{' '}
              <span className="font-normal text-muted">
                {photos.length ? m.sent_on_3({ createdAt: fmt.dateTime(photos[photos.length - 1]!.createdAt) }) : m.none_sent()}
              </span>
            </p>
            {photos.length > 0 && <PhotoStrip photos={photos.map((p) => p.url)} />}
          </div>
        )
      })}

      {d.reviewNote && d.status !== 'pending' && (
        <p className="text-sm text-muted">
          {m.support_note()} <span className="text-fg">“{d.reviewNote}”</span>
        </p>
      )}

      {d.status === 'pending' && (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button variant="destructive" size="md" icon={<X className="size-4" />} onClick={() => setDecision('reject')}>
            {m.decline()}
          </Button>
          <Button size="md" icon={<Check className="size-4" />} onClick={() => setDecision('approve')}>
            {m.approve_and_release_payment()}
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
      title={approve ? m.approve_completion() : m.decline_request()}
      description={
        approve
          ? m.the_order_will_be_completed_and_the()
          : m.the_order_stays_in_progress_the_washer()
      }
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {m.back()}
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
                    toast(approve ? m.completion_approved_payment_released() : m.request_declined(), 'success')
                    onClose()
                  },
                },
              )
            }
          >
            {approve ? m.approve() : m.decline()}
          </Button>
        </>
      }
    >
      <TextArea
        label={approve ? m.note_for_the_washer_optional() : m.reason_for_declining()}
        placeholder={approve ? m.e_g_the_photos_match_the_service() : m.e_g_the_photos_do_not_show()}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={1000}
      />
      {review.isError && <p className="mt-3 text-sm text-error">{errorMessage(review.error)}</p>}
    </Dialog>
  )
}
