import { ClientOnly } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import type { ServiceCarProps } from './service-car-impl'
import { useFeature } from '~/lib/features'

// three.js is heavy: it loads on its own, after the card is already usable.
const Impl = lazy(() => import('./service-car-impl'))

/** Little 3D car that acts out a service. Must be inside the card's link or button. */
export function ServiceCar(props: ServiceCarProps) {
  if (!useFeature('service_3d')) return props.fallback ?? null
  return (
    <ClientOnly fallback={props.fallback}>
      <Suspense fallback={props.fallback}>
        <Impl {...props} />
      </Suspense>
    </ClientOnly>
  )
}
