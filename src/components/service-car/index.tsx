import { ClientOnly } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import type { ServiceCarProps } from './service-car-impl'

// three.js is heavy: it loads on its own, after the card is already usable.
const Impl = lazy(() => import('./service-car-impl'))

/** Little 3D car that acts out a service. Must be inside the card's link or button. */
export function ServiceCar(props: ServiceCarProps) {
  return (
    <ClientOnly fallback={props.fallback}>
      <Suspense fallback={props.fallback}>
        <Impl {...props} />
      </Suspense>
    </ClientOnly>
  )
}

// Vehicle.color is free text typed by the customer ("Prata", "azul escuro").
const PAINTS: [RegExp, string][] = [
  [/pret|black/, '#15181c'],
  [/branc|white|perola/, '#f1f3f5'],
  [/prat|silver/, '#b4bcc4'],
  [/grafite|chumbo/, '#474e56'],
  [/cinz|gr[ae]y/, '#7d858d'],
  [/vinho|bordo/, '#5d1020'],
  [/vermelh|\bred\b/, '#c01822'],
  [/laranj|orange/, '#e8681a'],
  [/amarel|yellow/, '#f0b90b'],
  [/dourad|gold/, '#b8964a'],
  [/bege|champanhe|areia/, '#cdbb9a'],
  [/marrom|bronze|brown/, '#5b3d2a'],
  [/verde|green/, '#1f6b45'],
  [/rox|violeta|lilas/, '#5b3a8c'],
  [/rosa|pink/, '#d9679a'],
  [/azul.*(escur|marinho)/, '#12305a'],
]

/** Brand blue for "azul" and for anything not recognised. */
export function paintFor(color = '') {
  const name = color.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  return PAINTS.find(([pattern]) => pattern.test(name))?.[1] ?? '#1d5fa6'
}
