import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { VehicleType } from '~/lib/models'
import { createCar } from './car-model'
import { createEffect } from './effects'

let shared: { renderer: THREE.WebGLRenderer; environment: THREE.Texture; shadow: THREE.Texture } | undefined

/**
 * One WebGL renderer for the whole page: every card draws with it and copies the
 * result to its own 2D canvas, so the cards never run out of WebGL contexts.
 */
function getShared() {
  if (shared) return shared
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true }) // throws without WebGL
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  const pmrem = new THREE.PMREMGenerator(renderer)
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture
  pmrem.dispose()

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(5,12,20,0.6)')
  gradient.addColorStop(0.55, 'rgba(5,12,20,0.35)')
  gradient.addColorStop(1, 'rgba(5,12,20,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  return (shared = { renderer, environment, shadow: new THREE.CanvasTexture(canvas) })
}

const REST_YAW = -0.62
const DRAG_THRESHOLD = 5

export interface Stage {
  setSelected: (selected: boolean) => void
  dispose: () => void
}

/** `host` is the card: dragging it turns the car, a plain click still selects it. */
export function createStage(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  { serviceId, vehicleType, color }: { serviceId: string; vehicleType: VehicleType; color: string },
): Stage {
  const { renderer, environment, shadow } = getShared()
  const output = canvas.getContext('2d')!
  const scene = new THREE.Scene()
  scene.environment = environment
  scene.environmentIntensity = 0.5
  const sun = new THREE.DirectionalLight('#ffffff', 1.5)
  sun.position.set(3, 4, 6)
  scene.add(sun)

  const car = createCar(vehicleType, color)
  const effect = createEffect(serviceId, car)
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(car.length * 1.25, car.width * 1.65).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false }),
  )
  ground.position.y = 0.01
  const turntable = new THREE.Group()
  turntable.add(ground, car.group)
  scene.add(turntable)

  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 60)
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

  let selected = false
  let hovered = false
  let focused = false
  let visible = false
  let yaw = effect.yaw ?? REST_YAW
  let spin = 0
  let time = 0
  let power = 0
  let frame = 0
  let last = 0
  let drag: { id: number; startX: number; x: number; moved: boolean } | undefined
  let suppressClick = false

  function draw() {
    const { width, height } = canvas
    if (!width || !height) return
    effect.update(time, power)
    turntable.rotation.y = yaw
    if (renderer.domElement.width !== width || renderer.domElement.height !== height) {
      renderer.setSize(width, height, false)
    }
    renderer.render(scene, camera)
    output.clearRect(0, 0, width, height)
    output.drawImage(renderer.domElement, 0, 0)
  }

  function tick(now: number) {
    frame = 0
    const dt = THREE.MathUtils.clamp((now - last) / 1000, 0, 0.05)
    last = now
    const target = selected || hovered || focused || drag?.moved ? 1 : 0
    if (reducedMotion.matches) {
      // No loops: the effect shows as a still picture and dragging still works.
      power = target
      spin = 0
      draw()
      return
    }
    power = THREE.MathUtils.damp(power, target, 5, dt)
    if (Math.abs(power - target) < 0.004) power = target
    if (!drag?.moved) {
      const turn = effect.yaw === undefined ? 0.22 : 0.1 * Math.cos(time * 0.7)
      yaw += (spin + target * turn) * dt
      spin = THREE.MathUtils.damp(spin, 0, 3, dt)
      if (Math.abs(spin) < 0.02) spin = 0
    }
    if (target) time += dt
    draw()
    if (target || power || spin) wake()
  }

  /** Draws while something moves; an idle or off-screen card costs nothing. */
  function wake() {
    if (frame || !visible) return
    frame = requestAnimationFrame(tick)
  }

  const resize = new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(canvas.clientWidth * ratio)
    canvas.height = Math.round(canvas.clientHeight * ratio)
    if (!canvas.width || !canvas.height) return
    camera.aspect = canvas.width / canvas.height
    // Far enough to fit the car sideways and, upwards, the bubbles and tools on the roof.
    const halfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const top = car.roof + 0.45
    const middle = (top - 0.6) / 2
    const distance = Math.max((car.length * 0.6) / (halfFov * camera.aspect), (top + 0.6) / 2 / halfFov)
    camera.position.set(0, middle + distance * 0.3, distance)
    camera.lookAt(0, middle, 0)
    camera.updateProjectionMatrix()
    draw() // resizing cleared the canvas
  })
  resize.observe(canvas)
  const viewport = new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting
    wake()
  })
  viewport.observe(canvas)

  const events = new AbortController()
  const on = <K extends keyof HTMLElementEventMap>(
    type: K,
    listener: (event: HTMLElementEventMap[K]) => void,
    capture = false,
  ) => host.addEventListener(type, listener, { signal: events.signal, capture })

  on('pointerenter', (e) => {
    hovered = e.pointerType !== 'touch'
    wake()
  })
  on('pointerleave', () => {
    hovered = false
    wake()
  })
  on('focusin', (e) => {
    focused = (e.target as Element).matches(':focus-visible')
    wake()
  })
  on('focusout', () => {
    focused = false
    wake()
  })
  on('pointerdown', (e) => {
    if (e.button === 0 && e.isPrimary) drag = { id: e.pointerId, startX: e.clientX, x: e.clientX, moved: false }
  })
  on('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    if (!drag.moved) {
      if (Math.abs(e.clientX - drag.startX) < DRAG_THRESHOLD) return
      drag.moved = true
      host.setPointerCapture(e.pointerId)
    }
    const delta = (e.clientX - drag.x) * 0.012
    drag.x = e.clientX
    yaw += delta
    spin = THREE.MathUtils.clamp(delta * 40, -5, 5)
    wake()
  })
  const endDrag = (e: PointerEvent) => {
    if (drag?.id !== e.pointerId) return
    suppressClick = drag.moved
    drag = undefined
    setTimeout(() => (suppressClick = false)) // the click that ends a drag comes before this
    wake()
  }
  on('pointerup', endDrag)
  on('pointercancel', endDrag)
  on('dragstart', (e) => e.preventDefault()) // cards inside links would be dragged as a URL
  on(
    'click',
    (e) => {
      if (!suppressClick) return
      e.preventDefault()
      e.stopPropagation()
    },
    true,
  )

  return {
    setSelected(value) {
      selected = value
      wake()
    },
    dispose() {
      cancelAnimationFrame(frame)
      visible = false
      events.abort()
      resize.disconnect()
      viewport.disconnect()
      effect.dispose()
      car.dispose()
      ground.geometry.dispose()
      ground.material.dispose()
    },
  }
}
