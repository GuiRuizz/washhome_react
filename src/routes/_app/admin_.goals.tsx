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

export const Route = createFileRoute('/_app/admin_/goals')({
  head: () => ({ meta: [{ title: 'Metas · Wash Home' }] }),
  component: GoalsPage,
})

const metricLabel: Record<GoalMetric, string> = { washes: 'Lavagens concluídas', earnings: 'Valor ganho' }

function GoalsPage() {
  const goals = useQuery(adminGoalsQuery)
  const [editing, setEditing] = useState<Goal | 'new'>()

  return (
    <div>
      <PageHeader
        title="Metas dos Washers"
        subtitle="Cada nível alcançado paga o bônus direto na carteira do Washer, uma vez por período."
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            <span className="hidden sm:inline">Nova meta</span>
          </Button>
        }
      />
      {goals.isPending ? (
        <Skeleton className="h-96" />
      ) : goals.isError ? (
        <ErrorState message={errorMessage(goals.error)} onRetry={() => goals.refetch()} />
      ) : goals.data.length === 0 ? (
        <EmptyState icon={<Trophy />} title="Nenhuma meta" />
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
                  {!g.active && <Badge tone="neutral">Inativa</Badge>}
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
          toast(goal ? 'Meta atualizada' : 'Meta criada', 'success')
          onClose()
        },
      },
    )

  return (
    <Dialog
      open
      onClose={onClose}
      title={goal ? 'Editar meta' : 'Nova meta'}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="md" loading={save.isPending} disabled={!valid} onClick={submit}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label="Título" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <div>
          <p className="mb-2 text-sm font-medium">Tipo</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(metricLabel) as GoalMetric[]).map((m) => (
              <Chip key={m} selected={metric === m} onClick={() => setMetric(m)}>
                {metricLabel[m]}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-medium">Período</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(goalPeriodLabel) as GoalPeriod[]).map((p) => (
              <Chip key={p} selected={period === p} onClick={() => setPeriod(p)}>
                {goalPeriodLabel[p]}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Níveis</p>
          {levels.map((l, i) => (
            <div key={i} className="flex items-end gap-2">
              <TextField
                label={i === 0 ? (metric === 'earnings' ? 'Meta (R$)' : 'Meta (lavagens)') : undefined}
                inputMode="decimal"
                value={l.target}
                onChange={(e) => setLevel(i, 'target', e.target.value.replace(/[^\d,]/g, ''))}
              />
              <TextField
                label={i === 0 ? 'Bônus (R$)' : undefined}
                inputMode="decimal"
                value={l.bonus}
                onChange={(e) => setLevel(i, 'bonus', e.target.value.replace(/[^\d,]/g, ''))}
              />
              <Button
                variant="outline"
                size="md"
                aria-label={`Remover nível ${i + 1}`}
                disabled={levels.length === 1}
                onClick={() => setLevels((ls) => ls.filter((_, j) => j !== i))}
                icon={<Trash2 className="size-4" />}
              />
            </div>
          ))}
          {levels.length < 10 && (
            <Button variant="outline" size="md" icon={<Plus className="size-4" />} onClick={() => setLevels((ls) => [...ls, { target: '', bonus: '' }])}>
              Adicionar nível
            </Button>
          )}
          <p className="text-xs text-muted">Os níveis são numerados pela meta, da menor para a maior.</p>
        </div>
        <Switch checked={active} label="Meta ativa" onChange={setActive} />
        {save.isError && (
          <p role="alert" className="text-sm text-error">
            {errorMessage(save.error)}
          </p>
        )}
      </div>
    </Dialog>
  )
}
