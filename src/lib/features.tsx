// Feature flags: which features the admin left on for the website.
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Power } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button, EmptyState } from '~/components/ui'
import { fetchFeatures } from '~/server/features'
import { api } from './api'
import { m } from '~/paraglide/messages'

export type FeatureKey =
  | 'booking'
  | 'store'
  | 'coupons'
  | 'reviews'
  | 'tracking'
  | 'service_3d'
  | 'google_login'
  | 'password_reset'
  | 'wallet_payouts'
  | 'detail'

export const featuresQuery = queryOptions({
  queryKey: ['features'] as const,
  queryFn: () => fetchFeatures(),
  staleTime: 60_000,
  refetchInterval: 5 * 60_000,
})

/** A feature the API did not list (or before the first answer) counts as on. */
export const isOn = (flags: Record<string, boolean> | undefined, key: FeatureKey) => flags?.[key] !== false

export function useFeature(key: FeatureKey) {
  const { data } = useQuery(featuresQuery)
  return isOn(data, key)
}

/** Path prefixes of the pages that belong to a feature. */
const pageFeatures: Array<[RegExp, FeatureKey]> = [
  [/^\/store(\/|$)/, 'store'],
  // Not /booking/success: an order just made keeps its page.
  [/^\/booking\/?$/, 'booking'],
  [/^\/tracking(\/|$)/, 'tracking'],
  [/^\/washer\/shop\/?$/, 'detail'],
  [/^\/admin\/detail-shops\/?$/, 'detail'],
  [/^\/forgot-password(\/|$)/, 'password_reset'],
]

export const featureOfPath = (path: string) => pageFeatures.find(([re]) => re.test(path))?.[1]

/** Shown in place of a page whose feature is switched off. */
export function FeatureUnavailable({ home = '/' }: { home?: string }) {
  return (
    <EmptyState
      icon={<Power />}
      title={m.feature_unavailable()}
      message={m.this_feature_is_turned_off_right_now()}
      action={
        <Link to={home}>
          <Button size="md">{m.back_to_start()}</Button>
        </Link>
      }
    />
  )
}

/** Renders children only while the feature is on. */
export function Feature({ name, children, fallback = null }: { name: FeatureKey; children: ReactNode; fallback?: ReactNode }) {
  return useFeature(name) ? children : fallback
}

// ---------------------------------------------------------------- admin

export interface FeatureFlag {
  key: FeatureKey
  name: string
  description: string
  web: boolean
  app: boolean
  updatedAt: string
}

export type Platform = 'web' | 'app'

export const adminFeaturesQuery = queryOptions({
  queryKey: ['admin', 'features'] as const,
  queryFn: () => api.get<FeatureFlag[]>('admin/features'),
})

export function useUpdateFeature() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ key, platform, on }: { key: FeatureKey; platform: Platform; on: boolean }) =>
      api.patch<FeatureFlag>(`admin/features/${key}`, { [platform]: on }),
    onSuccess: (flag) => {
      qc.setQueryData<FeatureFlag[]>(adminFeaturesQuery.queryKey, (list) =>
        list?.map((f) => (f.key === flag.key ? flag : f)),
      )
      qc.invalidateQueries({ queryKey: featuresQuery.queryKey })
    },
  })
}
