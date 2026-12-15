// The 3D car alone on a page, for the WebView of washhome_flutter.
// Built into a single HTML file by `npm run build:flutter`.
import { VEHICLE_TYPES, type VehicleType } from '~/lib/models'
import { paintFor } from './paint'
import { createStage, type Stage } from './stage'

interface CarOptions {
  /** Empty while the customer has not chosen a service. */
  serviceId: string
  vehicleType: string
  /** As typed by the customer ("Prata"). */
  color: string
}

declare global {
  interface Window {
    showCar: (options: CarOptions) => void
    /** JavaScript channel registered by the app. */
    ServiceCar?: { postMessage: (message: 'ready' | 'error') => void }
  }
}

const canvas = document.querySelector('canvas')!
let stage: Stage | undefined

window.showCar = ({ serviceId, vehicleType, color }) => {
  try {
    stage?.dispose()
    stage = undefined
    const type = VEHICLE_TYPES.includes(vehicleType as VehicleType) ? (vehicleType as VehicleType) : 'hatch'
    stage = createStage(canvas, document.body, { serviceId, vehicleType: type, color: paintFor(color) })
    stage.setSelected(serviceId !== '')
  } catch (error) {
    console.error(error) // no WebGL
    window.ServiceCar?.postMessage('error')
  }
}

window.ServiceCar?.postMessage('ready')
