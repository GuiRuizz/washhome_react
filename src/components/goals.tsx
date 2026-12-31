import { useQuery } from '@tanstack/react-query'
import { ChevronRight, Trophy } from 'lucide-react'
import { fmt } from '~/lib/format'
import type { GoalLevel, GoalMetric, ProviderGoal } from '~/lib/models'
import { providerGoalsQuery } from '~/lib/queries'
import { LinkCard, Skeleton } from './ui'
import { decimal } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

/** A goal amount: washes or cents, by metric. */
export const goalValue = (metric: GoalMetric, n: number) =>
  metric === 'earnings' ? fmt.currency(n / 100) : `${n} ${n === 1 ? m.wash() : m.washes()}`

const reais = (cents: number) => decimal.format(Math.floor(cents / 100))

/** "23/50" for washes, "R$ 1.200/2.000" (no cents, to fit a card) for earnings. */
export const goalFraction = (metric: GoalMetric, progress: number, target: number) =>
  metric === 'earnings' ? `R$ ${reais(progress)}/${reais(target)}` : `${progress}/${target}`

/** The goal closest to its next level (progress / target); ties: any of them. */
export function closestGoal(goals: ProviderGoal[]) {
  let best: { goal: ProviderGoal; next: GoalLevel; ratio: number } | undefined
  for (const goal of goals) {
    const next = goal.levels.find((l) => !l.achieved)
    if (!next) continue
    const ratio = goal.progress / next.target
    if (!best || ratio > best.ratio) best = { goal, next, ratio }
  }
  return best
}

/** Wallet card: the goal closest to completion; opens the goals page. */
export function GoalsCard() {
  const goals = useQuery(providerGoalsQuery)
  if (goals.isPending) return <Skeleton className="h-24" />
  if (goals.isError) return null
  const closest = closestGoal(goals.data.goals)

  return (
    <LinkCard to="/washer/goals" className="flex items-center gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-signal/20 text-signal-dark">
        <Trophy className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{m.closest_goal()}</p>
        {closest ? (
          <>
            <p className="font-semibold">
              {m.level({ title: closest.goal.title, level: closest.next.level })}
            </p>
            <p className="text-sm text-muted">
              {m.bonus({ target: goalFraction(closest.goal.metric, closest.goal.progress, closest.next.target), bonusCents: fmt.currency(closest.next.bonusCents / 100) })}
            </p>
          </>
        ) : (
          <p className="font-semibold">{m.see_goals_and_bonuses()}</p>
        )}
      </div>
      <ChevronRight className="size-5 shrink-0 text-muted" />
    </LinkCard>
  )
}
