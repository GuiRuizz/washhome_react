// A small procedural motorcycle with the same interface as the cars, so the
// stage and the wash effects work unchanged. Same axes: +x front, +y up.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { CarModel } from './car-model'

const LENGTH = 2.1
const WIDTH = 0.8
const WHEEL = 0.32
const AXLES = [0.72, -0.7] as const
/** Seat top: foam and bubbles start here. */
const SEAT_Y = 0.84
const BAR_Y = 1.06

const box = (w: number, h: number, d: number, r: number, x: number, y: number, z: number) =>
  new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z)

const ellipsoid = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tilt = 0) =>
  new THREE.SphereGeometry(1, 20, 14).scale(sx, sy, sz).rotateZ(tilt).translate(x, y, z)

/** A rod from a to b (in the x/y plane, at depth z). */
function rod(a: [number, number], b: [number, number], z: number, radius: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  return new THREE.CylinderGeometry(radius, radius, length, 12)
    .rotateZ(-Math.atan2(b[0] - a[0], b[1] - a[1]))
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z)
}

/** Mudguard over a wheel: an arc of `spread` radians centered at `middle`. */
const fender = (x: number, middle: number, spread: number) =>
  new THREE.TorusGeometry(WHEEL + 0.05, 0.05, 6, 24, spread)
    .scale(1, 1, 2.2)
    .rotateZ(middle - spread / 2)
    .translate(x, WHEEL, 0)

const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))

let cached: ReturnType<typeof buildGeometries> | undefined

function buildGeometries() {
  const [front, rear] = AXLES
  const forkTop: [number, number] = [front - 0.2, BAR_Y - 0.08]
  return {
    tank: ellipsoid(0.2, 0.8, 0, 0.34, 0.15, 0.17, -0.12),
    painted: merge([
      fender(front, Math.PI * 0.42, Math.PI * 0.55),
      fender(rear, Math.PI * 0.6, Math.PI * 0.5),
      // Tail under the seat, and the small headlight cowl.
      ellipsoid(-0.7, 0.76, 0, 0.26, 0.08, 0.12, 0.18),
      ellipsoid(front - 0.12, 0.9, 0, 0.12, 0.12, 0.13),
    ]),
    seat: box(0.6, 0.09, 0.26, 0.04, -0.33, SEAT_Y - 0.04, 0),
    dark: merge([
      // Engine block, frame and swingarm.
      box(0.5, 0.34, 0.28, 0.06, 0.02, 0.44, 0),
      rod([0.32, 0.72], [-0.22, 0.72], 0, 0.035),
      rod([-0.1, 0.42], [rear, WHEEL], 0.1, 0.03),
      rod([-0.1, 0.42], [rear, WHEEL], -0.1, 0.03),
      // Handlebar across the bike, and its grips.
      new THREE.CylinderGeometry(0.018, 0.018, WIDTH * 0.85, 10).rotateX(Math.PI / 2).translate(forkTop[0] - 0.04, BAR_Y, 0),
      ...[1, -1].map((s) => new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10).rotateX(Math.PI / 2).translate(forkTop[0] - 0.04, BAR_Y, s * WIDTH * 0.4)),
    ]),
    chrome: merge([
      rod([front, WHEEL], forkTop, 0.09, 0.025),
      rod([front, WHEEL], forkTop, -0.09, 0.025),
      // Exhaust along the right side.
      rod([0.05, 0.3], [-0.75, 0.42], -0.17, 0.045),
    ]),
    headlight: ellipsoid(front - 0.02, 0.9, 0, 0.05, 0.07, 0.07),
    taillight: ellipsoid(-0.95, 0.79, 0, 0.03, 0.035, 0.07),
    tire: merge([
      new THREE.TorusGeometry(WHEEL - 0.07, 0.07, 14, 36),
      new THREE.CylinderGeometry(WHEEL - 0.1, WHEEL - 0.1, 0.06, 32).rotateX(Math.PI / 2),
    ]),
    rim: merge([
      new THREE.TorusGeometry(WHEEL - 0.12, 0.018, 8, 36),
      new THREE.CylinderGeometry(0.05, 0.05, 0.1, 16).rotateX(Math.PI / 2),
      ...[0, 1, 2, 3, 4, 5].map((i) =>
        new THREE.BoxGeometry(0.025, WHEEL - 0.12, 0.02).translate(0, (WHEEL - 0.12) / 2, 0).rotateZ((i / 6) * Math.PI * 2),
      ),
    ]),
  }
}

export function createMoto(color: string): CarModel {
  const g = (cached ??= buildGeometries())
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.25, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08 })
  const dark = new THREE.MeshStandardMaterial({ color: '#141b23', roughness: 0.75 })
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe6ec', metalness: 0.85, roughness: 0.25 })
  const seat = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.8 })
  const head = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fff3d0', emissiveIntensity: 0.45, roughness: 0.15 })
  const tail = new THREE.MeshStandardMaterial({ color: '#d31f2b', emissive: '#a30d17', emissiveIntensity: 0.5, roughness: 0.2 })

  const tank = new THREE.Mesh(g.tank, paint)
  const painted = new THREE.Mesh(g.painted, paint)
  const saddle = new THREE.Mesh(g.seat, seat)
  const group = new THREE.Group()
  group.add(
    tank,
    painted,
    saddle,
    new THREE.Mesh(g.dark, dark),
    new THREE.Mesh(g.chrome, chrome),
    new THREE.Mesh(g.headlight, head),
    new THREE.Mesh(g.taillight, tail),
  )
  for (const x of AXLES) {
    const wheel = new THREE.Group()
    wheel.add(new THREE.Mesh(g.tire, dark), new THREE.Mesh(g.rim, chrome))
    wheel.position.set(x, WHEEL, 0)
    group.add(wheel)
  }

  group.updateMatrixWorld(true)
  const solids = [tank, painted, saddle]
  const raycaster = new THREE.Raycaster()
  return {
    group,
    openDoors: () => {}, // no doors
    paint,
    belt: SEAT_Y,
    roof: BAR_Y,
    length: LENGTH,
    width: WIDTH,
    seatRows: [-0.15, -0.5],
    seatY: SEAT_Y,
    surfaceAt: (x, z) => {
      // shortcut: effects aim across a car's width; a bike is narrow, so aim at its spine.
      raycaster.set(new THREE.Vector3(x, 5, THREE.MathUtils.clamp(z, -0.08, 0.08)), new THREE.Vector3(0, -1, 0))
      const hit = raycaster.intersectObjects(solids, false)[0]
      return hit && { point: hit.point, normal: hit.face!.normal }
    },
    dispose: () => [paint, dark, chrome, seat, head, tail].forEach((m) => m.dispose()),
  }
}
