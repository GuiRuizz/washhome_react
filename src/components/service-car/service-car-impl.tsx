import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { VehicleType } from '~/lib/models'
import { createStage, type Stage } from './stage'

export interface ServiceCarProps {
  serviceId: string
  vehicleType: VehicleType
  /** CSS color of the paint. */
  color: string
  selected?: boolean
  /** Shown while loading and when the browser has no WebGL. */
  fallback: ReactNode
}

export default function ServiceCarImpl({ serviceId, vehicleType, color, selected = false, fallback }: ServiceCarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<Stage>(undefined)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    const host = canvas?.closest<HTMLElement>('a') ?? canvas?.closest<HTMLElement>('button')
    if (!canvas || !host) return
    try {
      const stage = createStage(canvas, host, { serviceId, vehicleType, color })
      stageRef.current = stage
      return () => {
        stageRef.current = undefined
        stage.dispose()
      }
    } catch (error) {
      console.warn('3D car unavailable', error)
      setFailed(true)
    }
  }, [serviceId, vehicleType, color])

  // Same deps as above: a rebuilt stage needs the current selection too.
  useEffect(() => {
    stageRef.current?.setSelected(selected)
  }, [selected, serviceId, vehicleType, color])

  if (failed) return fallback
  return <canvas ref={canvasRef} aria-hidden className="block size-full" />
}
