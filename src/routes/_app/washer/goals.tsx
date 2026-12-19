import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Check, Trophy } from 'lucide-react'
import { goalValue } from '~/components/goals'
import { Badge, Card, EmptyState, ErrorState, PageHeader, Progress, Skeleton, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { goalPeriodLabel, type ProviderGoal } from '~/lib/models'
import { providerGoalsQuery } from '~/lib/queries'

export const Route = createFileRoute('/_app/washer/goals')({
  head: () => ({ meta: [{ title: 'Metas · Wash Home' }] }),
  component: GoalsPage,
})

function GoalsPage() {
  const goals = useQuery(providerGoalsQuery)
  return (
    <div className="space-y-4">
      <PageHeader title="Metas" subtitle="Cada nível alcançado cai como bônus na sua carteira." back="/washer/wallet" />
      {goals.isPending ? (
        <Skeleton className="h-64" />
      ) : goals.isError ? (
        <ErrorState message={errorMessage(goals.error)} onRetry={() => goals.refetch()} />
      ) : goals.data.goals.length === 0 ? (
        <EmptyState icon={<Trophy />} title="Nenhuma meta no momento" />
      ) : (
        goals.data.goals.map((g) => <GoalCard key={g.id} goal={g} />)
      )}
    </div>
  )
}

function GoalCard({ goal: g }: { goal: ProviderGoal }) {
  const next = g.levels.find((l) => !l.achieved)
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{g.title}</p>
        <Badge tone="neutral">{goalPeriodLabel[g.period]}</Badge>
      </div>
      <div>
        <p className="text-sm">
          <span className="font-semibold">{goalValue(g.metric, g.progress)}</span>
          {next ? <span className="text-muted"> de {goalValue(g.metric, next.target)} para o nível {next.level}</span> : ' · todos os níveis alcançados'}
        </p>
        <Progress className="mt-2" value={next ? g.progress / next.target : 1} />
        {g.periodEndsAt && <p className="mt-1.5 text-xs text-muted">Renova em {fmt.date(g.periodEndsAt)}</p>}
      </div>
      <ul className="space-y-2">
        {g.levels.map((l) => (
          <li key={l.level} className="flex items-center gap-3 text-sm">
            <span
              className={cx(
                'grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                l.achieved ? 'bg-success text-white' : 'bg-elevated text-muted',
              )}
            >
              {l.achieved ? <Check className="size-4" /> : l.level}
            </span>
            <span className={cx('flex-1', !l.achieved && 'text-muted')}>
              Nível {l.level} · {goalValue(g.metric, l.target)}
            </span>
            <span className="font-semibold">+{fmt.currency(l.bonusCents / 100)}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}
