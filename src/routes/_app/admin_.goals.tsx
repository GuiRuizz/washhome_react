import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Plus, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { goalValue } from '~/components/goals'
import { useToast } from '~/components/providers'
import { Badge, Button, Card, Chip, Dialog, EmptyState, ErrorState, PageHeader, Skeleton, Switch, TextField, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { fmt } from '~/lib/format'
import { goalPeriodLabel, type Goal, type GoalMetric, type GoalPeriod } from '~/lib/models'
import { adminGoalsQuery, useSaveGoal } from '~/lib/queries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/goals')({
  head: () => ({ meta: [{ title: m.goals_wash_home() }] }),
  component: GoalsPage,
})

const metricLabel: Record<GoalMetric, string> = { get washes() { return m.completed_washes() }, get earnings() { return m.amount_earned() } }

function GoalsPage() {
  const goals = useQuery(adminGoalsQuery)
  const [editing, setEditing] = useState<Goal | 'new'>()

  return (
    <div>
      <PageHeader
        title={m.washer_goals()}
        subtitle={m.each_level_reached_pays_the_bonus_straight()}
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            <span className="hidden sm:inline">{m.new_goal()}</span>
          </Button>
        }
      />
      {goals.isPending ? (
        <Skeleton className="h-96" />
      ) : goals.isError ? (
        <ErrorState message={errorMessage(goals.error)} onRetry={() => goals.refetch()} />
      ) : goals.data.length === 0 ? (
        <EmptyState icon={<Trophy />} title={m.no_goals()} />
      ) : (
        <Card className="!p-0">
          <ul className="divide-y divide-border">
            {goals.data.map((g) => (
              <li key={g.id}>
                <button type="button" onClick={() => setEditing(g)} className="flex w-full items-center gap-4 p-4 text-left hover:bg-elevated sm:p-5">
                  <div className="min-w-0 flex-1">
                    <p className={cx('font-semibold', !g.active && 'text-muted')}>{g.title}</p>
                    <p className="mt-0.5 text-sm text-muted">
                      {metricLabel[g.metric]} ·{' '}
                      {g.levels.map((l) => `${goalValue(g.metric, l.target)} → ${fmt.currency(l.bonusCents / 100)}`).join(' · ')}
                    </p>
                  </div>
                  <Badge tone="neutral">{goalPeriodLabel[g.period]}</Badge>
                  {!g.active && <Badge tone="neutral">{m.inactive_3()}</Badge>}
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {editing && <GoalDialog goal={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
    </div>
  )
}

// Money fields are typed in reais ("150" or "150,50") and sent in cents.
const toCents = (v: string) => Math.round(Number(v.replace(/\./g, '').replace(',', '.')) * 100) || 0
const fromCents = (c: number) => (c / 100).toFixed(2).replace('.', ',').replace(',00', '')

function GoalDialog({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const save = useSaveGoal()
  const toast = useToast()
  const [title, setTitle] = useState(goal?.title ?? '')
  const [metric, setMetric] = useState<GoalMetric>(goal?.metric ?? 'washes')
  const [period, setPeriod] = useState<GoalPeriod>(goal?.period ?? 'weekly')
  const [active, setActive] = useState(goal?.active ?? true)
  const [levels, setLevels] = useState(
    goal?.levels.map((l) => ({ target: metric === 'earnings' ? fromCents(l.target) : String(l.target), bonus: fromCents(l.bonusCents) })) ?? [
      { target: '', bonus: '' },
    ],
  )
  const parsed = levels.map((l) => ({
    target: metric === 'earnings' ? toCents(l.target) : Number(l.target) || 0,
    bonusCents: toCents(l.bonus),
  }))
  const valid = title.trim().length >= 3 && parsed.length > 0 && parsed.every((l) => l.target > 0)

  const setLevel = (i: number, field: 'target' | 'bonus', value: string) =>
    setLevels((ls) => ls.map((l, j) => (j === i ? { ...l, [field]: value } : l)))

  const submit = () =>
    save.mutate(
      { id: goal?.id, input: { title: title.trim(), metric, period, active, levels: parsed } },
      {
        onSuccess: () => {
          toast(goal ? m.goal_updated() : m.goal_created(), 'success')
          onClose()
        },
      },
    )

  return (
    <Dialog
      open
      onClose={onClose}
      title={goal ? m.edit_goal() : m.new_goal()}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button size="md" loading={save.isPending} disabled={!valid} onClick={submit}>
            {m.save()}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label={m.title()} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <div>
          <p className="mb-2 text-sm font-medium">{m.type_text()}</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(metricLabel) as GoalMetric[]).map((m) => (
              <Chip key={m} selected={metric === m} onClick={() => setMetric(m)}>
                {metricLabel[m]}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">{m.period()}</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(goalPeriodLabel) as GoalPeriod[]).map((p) => (
              <Chip key={p} selected={period === p} onClick={() => setPeriod(p)}>
                {goalPeriodLabel[p]}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">{m.levels()}</p>
          {levels.map((l, i) => (
            <div key={i} className="flex items-end gap-2">
              <TextField
                label={i === 0 ? (metric === 'earnings' ? m.target_r() : m.target_washes()) : undefined}
                inputMode="decimal"
                value={l.target}
                onChange={(e) => setLevel(i, 'target', e.target.value.replace(/[^\d,]/g, ''))}
              />
              <TextField
                label={i === 0 ? m.bonus_r() : undefined}
                inputMode="decimal"
                value={l.bonus}
                onChange={(e) => setLevel(i, 'bonus', e.target.value.replace(/[^\d,]/g, ''))}
              />
              <Button
                variant="outline"
                size="md"
                aria-label={m.remove_level({ value: i + 1 })}
                disabled={levels.length === 1}
                onClick={() => setLevels((ls) => ls.filter((_, j) => j !== i))}
                icon={<Trash2 className="size-4" />}
              />
            </div>
          ))}
          {levels.length < 10 && (
            <Button variant="outline" size="md" icon={<Plus className="size-4" />} onClick={() => setLevels((ls) => [...ls, { target: '', bonus: '' }])}>
              {m.add_level()}
            </Button>
          )}
          <p className="text-xs text-muted">{m.levels_are_numbered_by_target_from_lowest()}</p>
        </div>
        <Switch checked={active} label={m.goal_active()} onChange={setActive} />
        {save.isError && (
          <p role="alert" className="text-sm text-error">
            {errorMessage(save.error)}
          </p>
        )}
      </div>
    </Dialog>
  )
}
