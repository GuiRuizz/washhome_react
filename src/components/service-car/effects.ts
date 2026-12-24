// What each wash does to the little car. `power` goes 0 → 1 as the card becomes
// active (hover, focus or selected); `time` only runs while it is active.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { CarModel, SurfacePoint } from './car-model'

export interface Effect {
  /** Best angle to see it from; the car then sways there instead of turning around. */
  yaw?: number
  update: (time: number, power: number) => void
  dispose: () => void
}

const { lerp, smoothstep, clamp } = THREE.MathUtils
const UP = new THREE.Vector3(0, 1, 0)

/** Deterministic, so a card looks the same every time it is shown. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh) o.dispose()
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose()
      o.material.dispose()
    }
    if (o instanceof THREE.Sprite) o.material.dispose()
  })
}

/** Lavagem Simples: foam on the paint and bubbles floating away. */
function foam(car: CarModel): Effect {
  const root = new THREE.Group()
  const random = seeded(11)
  const blobs: { at: THREE.Vector3; size: number; phase: number }[] = []
  for (let i = 0; i < 100; i++) {
    const hit = car.surfaceAt((random() - 0.5) * car.length * 0.94, (random() - 0.5) * car.width * 0.94)
    if (hit) blobs.push({ at: hit.point, size: 0.045 + random() * 0.085, phase: random() * 6.3 })
  }
  const suds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#b9d4f0', emissiveIntensity: 0.18 }),
    blobs.length,
  )
  const bubbles = Array.from({ length: 12 }, () => ({
    x: (random() - 0.5) * car.length,
    z: (random() - 0.5) * car.width * 1.3,
    size: 0.05 + random() * 0.07,
    phase: random(),
  }))
  const floating = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshPhysicalMaterial({
      color: '#9cd0ff',
      transparent: true,
      opacity: 0.45,
      roughness: 0.02,
      iridescence: 1,
      depthWrite: false,
    }),
    bubbles.length,
  )
  suds.frustumCulled = floating.frustumCulled = false
  root.add(suds, floating)
  car.group.add(root)

  const m = new THREE.Matrix4()
  return {
    update(time, power) {
      blobs.forEach(({ at, size, phase }, i) => {
        const s = size * lerp(0.55, 1.15, power) * (1 + 0.16 * Math.sin(time * 2.4 + phase))
        suds.setMatrixAt(i, m.makeScale(s, s * 0.8, s).setPosition(at))
      })
      bubbles.forEach(({ x, z, size, phase }, i) => {
        const life = (phase + time * 0.22) % 1
        const s = size * power * Math.sin(life * Math.PI)
        m.makeScale(s, s, s).setPosition(x + Math.sin(time + phase * 9) * 0.1, car.belt + life * 1.3, z)
        floating.setMatrixAt(i, m)
      })
      suds.instanceMatrix.needsUpdate = floating.instanceMatrix.needsUpdate = true
    },
    dispose: () => disposeTree(root),
  }
}

/** Lavagem Completa: the doors open and a hand vacuum goes over the seats. */
function interior(car: CarModel): Effect {
  const vacuum = new THREE.Group()
  const part = (geometry: THREE.BufferGeometry, color: string, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.4 }))
    mesh.position.set(0, y, z)
    vacuum.add(mesh)
  }
  // Leans towards the open door, as if held from outside.
  part(new RoundedBoxGeometry(0.2, 0.07, 0.3, 3, 0.03), '#ffc83d', 0.04, 0)
  part(new THREE.CylinderGeometry(0.035, 0.05, 0.2, 14).rotateX(0.8), '#22364b', 0.12, 0.08)
  part(new THREE.CapsuleGeometry(0.085, 0.2, 6, 18).rotateX(1.1), '#1d5fa6', 0.24, 0.23)
  part(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20).rotateX(1.1), '#ffc83d', 0.24, 0.23)
  car.group.add(vacuum)

  return {
    yaw: 0.4,
    update(time, power) {
      car.openDoors(smoothstep(power, 0, 1))
      vacuum.visible = power > 0.4
      vacuum.scale.setScalar(Math.max(smoothstep(power, 0.4, 0.9), 0.001))
      // Scrubs one seat, then goes over the backrest to the other one.
      const turn = time / 3.4
      const from = car.seatRows[Math.floor(turn) % 2]!
      const to = car.seatRows[(Math.floor(turn) + 1) % 2]!
      const move = smoothstep(turn % 1, 0.72, 1)
      vacuum.position.set(
        lerp(from, to, move) + 0.14 + Math.sin(time * 5) * 0.09 * (1 - move),
        car.seatY + Math.sin(move * Math.PI) * 0.42,
        0.34 + Math.sin(time * 1.7) * 0.08,
      )
    },
    dispose: () => disposeTree(vacuum),
  }
}

let star: THREE.Texture | undefined
function starTexture() {
  if (star) return star
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.translate(32, 32)
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 5 : 31
    ctx.lineTo(Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r)
  }
  ctx.fill()
  return (star = new THREE.CanvasTexture(canvas))
}

/** Twinkles at `spots`, given as fractions of the car's half length and half width. */
function sparkles(car: CarModel, spots: [along: number, across: number][], size: number) {
  const group = new THREE.Group()
  for (const [along, across] of spots) {
    const hit = car.surfaceAt((along * car.length) / 2, (across * car.width) / 2)
    if (!hit) continue
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: starTexture(), color: '#fff6d8', depthWrite: false }),
    )
    sprite.position.copy(hit.point).addScaledVector(hit.normal, 0.06)
    group.add(sprite)
  }
  return {
    group,
    update(time: number, power: number) {
      group.children.forEach((sprite, i) => {
        const s = size * power * Math.max(0, Math.sin(time * 2.2 + i * 1.9 + 1)) ** 2
        sprite.scale.setScalar(Math.max(s, 0.0001))
      })
    },
  }
}

/** Moves a tool along the car (`from`/`to` as fractions of half its length), resting on the surface. */
function follower(car: CarModel, from: number, to: number, z: number) {
  const steps = 40
  const path: SurfacePoint[] = []
  for (let i = 0; i <= steps; i++) {
    const hit = car.surfaceAt((lerp(from, to, i / steps) * car.length) / 2, z)
    if (hit) path.push(hit)
  }
  const normal = new THREE.Vector3()
  return (tool: THREE.Object3D, progress: number) => {
    const at = clamp(progress, 0, 1) * (path.length - 1)
    const a = path[Math.floor(at)]!
    const b = path[Math.ceil(at)]!
    tool.position.lerpVectors(a.point, b.point, at % 1)
    tool.quaternion.setFromUnitVectors(UP, normal.lerpVectors(a.normal, b.normal, at % 1).normalize())
  }
}

/** Lavagem Premium: a cloth waxes the hood, leaving the paint shining. */
function wax(car: CarModel): Effect {
  const root = new THREE.Group()
  const cloth = new THREE.Mesh(
    new RoundedBoxGeometry(0.42, 0.07, 0.36, 3, 0.03),
    new THREE.MeshStandardMaterial({ color: '#ffc83d', roughness: 0.95 }),
  )
  const shine = sparkles(car, [[0.75, 0.5], [0.6, -0.55], [-0.1, 0.35], [-0.3, -0.3], [-0.9, 0.5]], 0.62)
  root.add(cloth, shine.group)
  car.group.add(root)
  const place = follower(car, 0.86, 0.6, 0.1)
  return {
    update(time, power) {
      place(cloth, 0.5 + 0.5 * Math.cos(time * 2.6))
      cloth.position.z += Math.sin(time * 2.6) * 0.32
      cloth.position.y += 0.02
      car.paint.roughness = lerp(0.34, 0.12, power)
      shine.update(time, power)
    },
    dispose: () => disposeTree(root),
  }
}

/** Polisher pad over the whole car, hood to tail (dry wash: spray and microfiber). */
function polish(car: CarModel): Effect {
  const root = new THREE.Group()
  const tool = new THREE.Group()
  const part = (geometry: THREE.BufferGeometry, color: string, x: number, y: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.45 }))
    mesh.position.set(x, y, 0)
    tool.add(mesh)
    return mesh
  }
  const pad = part(new THREE.CylinderGeometry(0.2, 0.22, 0.08, 28), '#ffc83d', 0, 0.05)
  part(new THREE.CylinderGeometry(0.1, 0.17, 0.09, 24), '#22364b', 0, 0.13)
  part(new THREE.CapsuleGeometry(0.085, 0.4, 6, 16).rotateZ(Math.PI / 2 - 0.15), '#22364b', -0.14, 0.25)
  const shine = sparkles(car, [[0.8, -0.5], [0.65, 0.55], [0, -0.4], [-0.3, 0.45], [-0.5, 0], [-0.9, -0.5]], 0.5)
  root.add(tool, shine.group)
  car.group.add(root)
  const place = follower(car, 0.84, -0.86, 0.2)
  return {
    update(time, power) {
      place(tool, 0.5 - 0.5 * Math.cos(time * 0.8 + 0.55))
      pad.position.x = Math.cos(time * 22) * 0.012
      pad.position.z = Math.sin(time * 22) * 0.012
      car.paint.roughness = lerp(0.34, 0.05, power)
      shine.update(time, power)
    },
    dispose: () => disposeTree(root),
  }
}

/** Keyed by the ids seeded in washhome_go. */
const EFFECTS: Record<string, (car: CarModel) => Effect> = {
  'srv-simples': foam,
  'srv-completa': interior,
  'srv-premium': wax,
  // Spray and microfiber, no foam: the polish pad fits best.
  'srv-seco': polish,
}

const plain: Effect = { update: () => {}, dispose: () => {} }

/** Any other service gets the foam; with no service chosen, it is just the car. */
export const createEffect = (serviceId: string, car: CarModel) =>
  serviceId ? (EFFECTS[serviceId] ?? foam)(car) : plain
