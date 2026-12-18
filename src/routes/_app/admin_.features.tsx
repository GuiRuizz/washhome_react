import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Globe, Smartphone } from 'lucide-react'
import { useToast } from '~/components/providers'
import { Card, ErrorState, PageHeader, Skeleton, Switch, cx } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { adminFeaturesQuery, useUpdateFeature, type FeatureFlag, type Platform } from '~/lib/features'

// Feature flags: the admin switches each feature on or off for the website and
// the app separately. The API enforces them; the clients hide the entry points.
export const Route = createFileRoute('/_app/admin_/features')({
  head: () => ({ meta: [{ title: 'Recursos · Wash Home' }] }),
  component: FeaturesPage,
})

const platforms: Array<{ id: Platform; label: string; icon: typeof Globe }> = [
  { id: 'web', label: 'Site', icon: Globe },
  { id: 'app', label: 'App', icon: Smartphone },
]

function FeaturesPage() {
  const features = useQuery(adminFeaturesQuery)

  return (
    <div>
      <PageHeader
        title="Recursos"
        subtitle="Ligue e desligue cada funcionalidade no site e no app. A mudança chega aos clientes em até 1 minuto no site e na próxima abertura do app."
      />
      {features.isPending ? (
        <Skeleton className="h-96" />
      ) : features.isError ? (
        <ErrorState message={errorMessage(features.error)} onRetry={() => features.refetch()} />
      ) : (
        <Card className="!p-0">
          <ul className="divide-y divide-border">
            {features.data.map((flag) => (
              <FeatureRow key={flag.key} flag={flag} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function FeatureRow({ flag }: { flag: FeatureFlag }) {
  const toast = useToast()
  const update = useUpdateFeature()
  const off = !flag.web && !flag.app

  const toggle = (platform: Platform, on: boolean) =>
    update.mutate(
      { key: flag.key, platform, on },
      {
        onSuccess: () =>
          toast(`${flag.name} ${on ? 'ligado' : 'desligado'} no ${platform === 'web' ? 'site' : 'app'}.`, 'success'),
        onError: (e) => toast(errorMessage(e), 'error'),
      },
    )

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-6 sm:p-5">
      <div className="min-w-0 flex-1">
        <p className={cx('font-semibold', off && 'text-muted')}>{flag.name}</p>
        <p className="mt-0.5 text-sm text-muted">{flag.description}</p>
      </div>
      <div className="flex gap-6">
        {platforms.map(({ id, label, icon: Icon }) => (
          <div key={id} className="flex items-center gap-2 text-sm font-medium">
            <Icon className="size-4 text-muted" />
            <span className="w-8">{label}</span>
            <Switch
              checked={flag[id]}
              label={`${flag.name} no ${label.toLowerCase()}`}
              onChange={(on) => !update.isPending && toggle(id, on)}
            />
          </div>
        ))}
      </div>
    </li>
  )
}
