import { vehicleTypeInfo, type AddOn, type Catalog, type VehicleType, type WashService } from './models'

export interface PriceBreakdown {
  servicePrice: number
  addOnsTotal: number
  subtotal: number
  discount: number
  total: number
  multiplier: number
  durationMin: number
}

/**
 * Client-side estimate, port of Flutter's CalculatePrice. Works in cents so the
 * numbers match the Go API, which remains the source of truth for the order:
 *   price    = round(base × multiplier) + Σ addOns
 *   discount = round(price × rate)
 */
export function calculatePrice({
  service,
  vehicleType,
  addOns = [],
  discountRate = 0,
  multipliers,
}: {
  service: WashService
  vehicleType: VehicleType
  addOns?: AddOn[]
  discountRate?: number
  multipliers?: Catalog['vehicleMultipliers']
}): PriceBreakdown {
  const multiplier = multipliers?.[vehicleType] ?? vehicleTypeInfo[vehicleType].multiplier
  const serviceCents = Math.round(Math.round(service.basePrice * 100) * multiplier)
  const addOnsCents = addOns.reduce((sum, a) => sum + Math.round(a.price * 100), 0)
  const subtotalCents = serviceCents + addOnsCents
  const rate = Math.min(Math.max(discountRate, 0), 1)
  const discountCents = Math.round(subtotalCents * rate)
  return {
    servicePrice: serviceCents / 100,
    addOnsTotal: addOnsCents / 100,
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    total: (subtotalCents - discountCents) / 100,
    multiplier,
    durationMin: service.durationMin,
  }
}
