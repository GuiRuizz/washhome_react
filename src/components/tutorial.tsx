// How-to cards served by the API for the user's role: a step-by-step dialog
// right after login, and a plain list on the Washer's Tutoriais page.
import { useQuery } from '@tanstack/react-query'
import { GraduationCap } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, Dialog, ErrorState, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { featuresQuery, isOn, type FeatureKey } from '~/lib/features'
import type { Role, Tutorial } from '~/lib/models'
import { tutorialsQuery } from '~/lib/queries'
import { m } from '~/paraglide/messages'

/** The tutorials of the role, without those of features that are off. */
export function useTutorials(role: Role) {
  const query = useQuery(tutorialsQuery(role))
  const features = useQuery(featuresQuery).data
  const list = query.data?.filter((t) => !t.feature || isOn(features, t.feature as FeatureKey))
  return { ...query, list }
}

function Steps({ tutorial }: { tutorial: Tutorial }) {
  return (
    <ol className="space-y-3">
      {tutorial.steps.map((step, i) => (
        <li key={i} className="flex gap-3 text-sm">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">
            {i + 1}
          </span>
          <span className="pt-0.5">{step}</span>
        </li>
      ))}
    </ol>
  )
}

/** One tutorial per page; closing it (Pular, X or Concluir) calls onClose. */
export function TutorialDialog({ role, open, onClose }: { role: Role; open: boolean; onClose: () => void }) {
  const { list } = useTutorials(role)
  const [page, setPage] = useState(0)
  if (!list?.length) return null
  const current = list[Math.min(page, list.length - 1)]!
  const last = page >= list.length - 1
  const close = () => (setPage(0), onClose())

  return (
    <Dialog
      open={open}
      onClose={close}
      title={current.title}
      description={m.tip_of({ value: page + 1, count: list.length })}
      footer={
        <>
          <Button variant="outline" size="md" onClick={page === 0 ? close : () => setPage(page - 1)}>
            {page === 0 ? m.skip() : m.back()}
          </Button>
          <Button size="md" onClick={last ? close : () => setPage(page + 1)}>
            {last ? m.finish() : m.next()}
          </Button>
        </>
      }
    >
      <Steps tutorial={current} />
      <div className="mt-6 flex justify-center gap-1.5" aria-hidden>
        {list.map((t, i) => (
          <span key={t.id} className={cx('h-1.5 rounded-full transition-all', i === page ? 'w-5 bg-primary' : 'w-1.5 bg-border')} />
        ))}
      </div>
    </Dialog>
  )
}

/** Every tutorial of the role, open, for the Washer's Tutoriais page. */
export function TutorialList({ role }: { role: Role }) {
  const { list, isPending, isError, error, refetch } = useTutorials(role)
  if (isPending) return <Skeleton className="h-64" />
  if (isError) return <ErrorState message={errorMessage(error)} onRetry={() => refetch()} />
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {list!.map((t) => (
        <Card key={t.id} className="space-y-4">
          <p className="flex items-center gap-2 font-semibold">
            <GraduationCap className="size-5 text-primary" />
            {t.title}
          </p>
          <Steps tutorial={t} />
        </Card>
      ))}
    </div>
  )
}
