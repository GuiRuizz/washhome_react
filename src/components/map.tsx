import { ClientOnly } from '@tanstack/react-router'
import { lazy, Suspense, type ComponentProps } from 'react'
import { Skeleton } from './ui'

const impl = () => import('./map-impl')
const LazyPickerMap = lazy(() => impl().then((m) => ({ default: m.PickerMap })))
const LazyTrackingMap = lazy(() => impl().then((m) => ({ default: m.TrackingMap })))

export type { LatLng } from './map-impl'

/** Default center (São Paulo), same as the Flutter washer default. */
export const DEFAULT_CENTER = { lat: -23.561, lng: -46.655 }

function Fallback({ height = 280 }: { height?: number }) {
  return <Skeleton className="w-full" style={{ height }} />
}

export function PickerMap(props: ComponentProps<typeof LazyPickerMap>) {
  const fallback = <Fallback height={props.height} />
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <LazyPickerMap {...props} />
      </Suspense>
    </ClientOnly>
  )
}

export function TrackingMap(props: ComponentProps<typeof LazyTrackingMap>) {
  const fallback = <Fallback height={props.height} />
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <LazyTrackingMap {...props} />
      </Suspense>
    </ClientOnly>
  )
}
