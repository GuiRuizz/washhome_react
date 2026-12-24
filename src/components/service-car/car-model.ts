// Small procedural cars, one per VehicleType: no 3D files to download.
// Units are roughly meters. +x is the front, +y is up, the ground is y = 0.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'
import type { VehicleType } from '~/lib/models'
import { createMoto } from './moto-model'

type Point = [x: number, y: number]

interface Spec {
  length: number
  width: number
  clearance: number
  wheelRadius: number
  axles: [front: number, rear: number]
  /** Upper outline of the lower body, front to rear. */
  outline: Point[]
  cabin: {
    belt: number
    roof: number
    /** x of the windshield base/top and of the rear window base/top. */
    front: [base: number, top: number]
    rear: [base: number, top: number]
    /** Side windows, as fractions from the windshield to the rear. */
    windows: [from: number, to: number][]
    /** Which windows belong to the front and rear doors; the others are fixed. */
    doors: [front: number, rear: number]
  }
  seatRows: [front: number, rear: number]
  bed?: [front: number, rear: number]
  rails?: boolean
}

type CarType = Exclude<VehicleType, 'moto'>

const SPECS: Record<CarType, Spec> = {
  hatch: {
    length: 3.5,
    width: 1.7,
    clearance: 0.24,
    wheelRadius: 0.36,
    axles: [1.12, -1.08],
    outline: [[1.75, 0.7], [1.35, 0.84], [0.8, 0.95], [-1.4, 0.98], [-1.75, 0.94]],
    cabin: { belt: 0.95, roof: 1.5, front: [0.92, 0.3], rear: [-1.68, -1.3], windows: [[0.05, 0.47], [0.53, 0.88]], doors: [0, 1] },
    seatRows: [0.2, -0.58],
  },
  sedan: {
    length: 4.1,
    width: 1.7,
    clearance: 0.23,
    wheelRadius: 0.36,
    axles: [1.32, -1.25],
    outline: [[2.05, 0.68], [1.6, 0.82], [0.95, 0.93], [-1.4, 0.96], [-2.05, 0.9]],
    cabin: { belt: 0.93, roof: 1.43, front: [1, 0.35], rear: [-1.5, -0.85], windows: [[0.05, 0.48], [0.54, 0.92]], doors: [0, 1] },
    seatRows: [0.25, -0.55],
  },
  suv: {
    length: 3.9,
    width: 1.82,
    clearance: 0.32,
    wheelRadius: 0.43,
    axles: [1.25, -1.2],
    outline: [[1.95, 0.92], [1.6, 1.04], [0.95, 1.12], [-1.6, 1.14], [-1.95, 1.1]],
    cabin: {
      belt: 1.11,
      roof: 1.74,
      front: [0.95, 0.45],
      rear: [-1.88, -1.62],
      windows: [[0.05, 0.38], [0.43, 0.7], [0.75, 0.93]],
      doors: [0, 1],
    },
    seatRows: [0.2, -0.6],
    rails: true,
  },
  pickup: {
    length: 4.5,
    width: 1.82,
    clearance: 0.34,
    wheelRadius: 0.43,
    axles: [1.5, -1.35],
    outline: [[2.25, 0.92], [1.9, 1.03], [1.2, 1.1], [-1.9, 1.12], [-2.25, 1.1]],
    cabin: { belt: 1.09, roof: 1.7, front: [1.2, 0.65], rear: [-0.68, -0.56], windows: [[0.06, 0.52], [0.58, 0.93]], doors: [0, 1] },
    seatRows: [0.5, -0.15],
    bed: [-0.8, -2.12],
  },
  van: {
    length: 4.2,
    width: 1.82,
    clearance: 0.27,
    wheelRadius: 0.38,
    axles: [1.38, -1.3],
    outline: [[2.1, 0.8], [1.85, 0.98], [1.5, 1.08], [-1.8, 1.1], [-2.1, 1.08]],
    cabin: {
      belt: 1.07,
      roof: 1.95,
      front: [1.75, 1],
      rear: [-2.04, -1.94],
      windows: [[0.06, 0.18], [0.22, 0.5], [0.55, 0.95]],
      doors: [1, 2],
    },
    seatRows: [0.4, -0.45],
  },
}

/** Collects quads for two materials (paint + dark or glass), then builds one geometry. */
class Surface {
  private positions: number[] = []
  private faces: [number[], number[]] = [[], []]

  vertex(x: number, y: number, z: number) {
    this.positions.push(x, y, z)
    return this.positions.length / 3 - 1
  }

  quad(a: number, b: number, c: number, d: number, painted: boolean) {
    this.faces[painted ? 0 : 1].push(a, b, c, a, c, d)
  }

  build(crease: number) {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    geometry.setIndex(this.faces.flat())
    geometry.addGroup(0, this.faces[0].length, 0)
    geometry.addGroup(this.faces[0].length, this.faces[1].length, 1)
    return toCreasedNormals(geometry, crease)
  }
}

function outlineHeight(points: Point[], x: number) {
  if (x >= points[0]![0]) return points[0]![1]
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]!
    const [x1, y1] = points[i]!
    if (x >= x1) return THREE.MathUtils.lerp(y1, y0, (x - x1) / (x0 - x1))
  }
  return points.at(-1)![1]
}

/** Corner radius of the cabin seen from above. */
const CABIN_RADIUS = 0.13

/** Front and rear edge of each door, at the belt line. */
function doorSpans({ cabin }: Spec) {
  const at = (f: number) =>
    THREE.MathUtils.lerp(cabin.front[0] - CABIN_RADIUS, cabin.rear[0] + CABIN_RADIUS, f)
  return cabin.doors.map((index) => {
    const [from, to] = cabin.windows[index]!
    return { front: at(from), rear: at(to) }
  })
}

interface Vertex {
  x: number
  y: number
  z: number
  index: number
  clamped: boolean
}

/** Cuts a door out of the body rows: painted outside and on the edges, lined inside. */
function doorPanel(rows: Vertex[][], ring: number, from: number, side: 1 | -1) {
  const surface = new Surface()
  const height = DOOR_RINGS
  const at = (i: number, j: number) => rows[i]![(from + j + ring) % ring]!
  const outer = rows.map((_, i) => Array.from({ length: height + 1 }, (_, j) => {
    const v = at(i, j)
    return surface.vertex(v.x, v.y, v.z)
  }))
  const inner = rows.map((_, i) => Array.from({ length: height + 1 }, (_, j) => {
    const v = at(i, j)
    return surface.vertex(v.x, v.y, v.z - side * 0.06)
  }))
  const solid = (i: number, j: number) =>
    i >= 0 && j >= 0 && i < rows.length - 1 && j < height &&
    ![at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j + 1)].every((v) => v.clamped)
  const rim = (i: number, j: number, k: number, l: number) => {
    const [a, b, c, d] = [outer[i]![j]!, outer[k]![l]!, inner[k]![l]!, inner[i]![j]!]
    surface.quad(a, b, c, d, true)
    surface.quad(d, c, b, a, true)
  }
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < height; j++) {
      if (!solid(i, j)) continue
      surface.quad(outer[i + 1]![j]!, outer[i + 1]![j + 1]!, outer[i]![j + 1]!, outer[i]![j]!, true)
      surface.quad(inner[i]![j]!, inner[i]![j + 1]!, inner[i + 1]![j + 1]!, inner[i + 1]![j]!, false)
      if (!solid(i - 1, j)) rim(i, j, i, j + 1)
      if (!solid(i + 1, j)) rim(i + 1, j, i + 1, j + 1)
      if (!solid(i, j - 1)) rim(i, j, i + 1, j)
      if (!solid(i, j + 1)) rim(i, j + 1, i + 1, j + 1)
    }
  }
  return surface.build(0.7)
}

/** Points of the cross-section on each side that belong to the doors: sill up to the belt. */
const SILL_RINGS = 3
const DOOR_RINGS = 10

/** Lower body: cross-sections swept from the rear to the front bumper. */
function bodyGeometry(spec: Spec) {
  const { length, width, clearance, wheelRadius, axles } = spec
  const half = length / 2
  const round = 0.26
  const stations = 150
  const ring = 64
  const arch = wheelRadius + 0.07
  const surface = new Surface()
  const rows: Vertex[][] = []
  const pow = (v: number) => Math.sign(v) * Math.abs(v) ** 0.42

  // Sections fall exactly on the door edges, so the cut is clean.
  const doors = doorSpans(spec)
  const cuts = doors.flatMap((d) => [d.front, d.rear])
  const sections = Array.from({ length: stations + 1 }, (_, i) => -half * Math.cos((i / stations) * Math.PI))
    .filter((x) => cuts.every((cut) => Math.abs(cut - x) > 0.008))
    .concat(cuts)
    .sort((a, b) => a - b)

  for (const x of sections) {
    const toEnd = Math.min(1, (half - Math.abs(x)) / round)
    const inset = round * (1 - Math.sqrt(1 - (1 - toEnd) ** 2))
    const top = outlineHeight(spec.outline, x) - inset * 0.7
    const bottom = clearance + inset * 0.6
    const z = (width / 2) * (1 - 0.1 * Math.abs(x / half) ** 4) - inset
    // The wheel arches push the underside of the body up.
    let archY = 0
    for (const axle of axles) {
      const d = arch ** 2 - (x - axle) ** 2
      if (d > 0) archY = Math.max(archY, wheelRadius + Math.sqrt(d))
    }
    const row: Vertex[] = []
    for (let j = 0; j < ring; j++) {
      const a = (j / ring) * Math.PI * 2
      const free = (top + bottom) / 2 + ((top - bottom) / 2) * pow(Math.sin(a))
      const clamped = free < archY
      const point = { x, y: clamped ? archY : free, z: z * pow(Math.cos(a)) }
      row.push({ ...point, index: surface.vertex(point.x, point.y, point.z), clamped })
    }
    rows.push(row)
  }

  const shoulder = DOOR_RINGS - SILL_RINGS
  for (let i = 0; i < rows.length - 1; i++) {
    const x = (rows[i]![0]!.x + rows[i + 1]![0]!.x) / 2
    const atDoor = doors.some((d) => x < d.front && x > d.rear)
    const underCabin = x < spec.cabin.front[0] - 0.1 && x > spec.cabin.rear[0] + 0.1
    const overSeats = underCabin && x > spec.seatRows[1] - 0.25 // behind them, a parcel shelf
    for (let j = 0; j < ring; j++) {
      const k = (j + 1) % ring
      const a = rows[i]![j]!
      const b = rows[i]![k]!
      const c = rows[i + 1]![k]!
      const d = rows[i + 1]![j]!
      const underside = j >= ring / 2 + SILL_RINGS && j < ring - SILL_RINGS
      const arched = [a, b, c, d].every((v) => v.clamped)
      const deck = j >= shoulder && j < ring / 2 - shoulder
      if (deck ? overSeats : atDoor && !underside && !arched) continue // open to the interior
      surface.quad(d.index, c.index, b.index, a.index, !underside && !arched && !(deck && underCabin))
    }
  }
  // Close both bumpers.
  for (const [row, front] of [[rows[0]!, false], [rows.at(-1)!, true]] as const) {
    for (let j = 1; j < ring - 1; j++) {
      const [p, q, r] = [row[0]!.index, row[j]!.index, row[j + 1]!.index]
      if (front) surface.quad(p, r, q, p, true)
      else surface.quad(p, q, r, p, true)
    }
  }
  const panels = doors.map((door) => {
    const section = rows.filter((row) => row[0]!.x >= door.rear - 1e-6 && row[0]!.x <= door.front + 1e-6)
    return { left: doorPanel(section, ring, -SILL_RINGS, 1), right: doorPanel(section, ring, ring / 2 - shoulder, -1) }
  })
  return { body: surface.build(0.7), panels }
}

/** Windows, pillars and roof: rounded outlines stacked from the belt line up. */
function cabinGeometry(spec: Spec) {
  const { belt, roof, front, rear, windows, doors } = spec.cabin
  const baseZ = spec.width / 2 - 0.09
  const topZ = spec.width / 2 - 0.25
  const lip = roof - 0.07
  const radius = CABIN_RADIUS
  const levels = [
    { y: belt - 0.1, inset: 0 },
    { y: belt + 0.05, inset: 0 },
    { y: lip - 0.05, inset: 0 },
    { y: lip, inset: 0.01 },
    { y: roof - 0.03, inset: 0.05 },
    { y: roof, inset: 0.14 },
    { y: roof + 0.02, inset: 0.32 },
    { y: roof + 0.03, inset: 0.55 },
  ]
  const GLASS_LEVEL = 1
  const stops = [...new Set([0, ...windows.flat(), 1])]

  /** Rounded rectangle seen from above; each point describes the segment after it. */
  const outline = (xf: number, xr: number, z: number) => {
    const points: { x: number; z: number; glass: boolean; door?: { index: number; left: boolean } }[] = []
    const end = (x: number, dir: 1 | -1) => {
      for (let i = 0; i < 8; i++) {
        const t = -1 + i / 4
        points.push({ x: x + dir * 0.07 * (1 - t * t), z: dir * t * (z - radius), glass: true })
      }
    }
    const corner = (cx: number, cz: number, from: number) => {
      for (let i = 0; i < 5; i++) {
        const a = from + (i / 5) * (Math.PI / 2)
        points.push({ x: cx + Math.cos(a) * radius, z: cz + Math.sin(a) * radius, glass: false })
      }
    }
    const side = (dir: 1 | -1) => {
      const list = dir === 1 ? stops : [...stops].reverse()
      for (let i = 0; i < list.length - 1; i++) {
        const middle = (list[i]! + list[i + 1]!) / 2
        const pane = windows.findIndex(([a, b]) => middle > a && middle < b)
        const index = doors.indexOf(pane)
        points.push({
          x: THREE.MathUtils.lerp(xf - radius, xr + radius, list[i]!),
          z: dir * z,
          glass: pane >= 0,
          door: index < 0 ? undefined : { index, left: dir === 1 },
        })
      }
    }
    end(xf, 1)
    corner(xf - radius, z - radius, 0)
    side(1)
    corner(xr + radius, z - radius, Math.PI / 2)
    end(xr, -1)
    corner(xr + radius, radius - z, Math.PI)
    side(-1)
    corner(xf - radius, radius - z, Math.PI * 1.5)
    return points
  }

  const surface = new Surface()
  const cx = (front[1] + rear[1]) / 2
  const halfX = (front[1] - rear[1]) / 2
  const rows = levels.map(({ y, inset }) => {
    const f = THREE.MathUtils.clamp((y - belt) / (lip - belt), 0, 1)
    return outline(
      THREE.MathUtils.lerp(front[0], front[1], f),
      THREE.MathUtils.lerp(rear[0], rear[1], f),
      THREE.MathUtils.lerp(baseZ, topZ, f),
    ).map((p) => {
      const point = { x: cx + (p.x - cx) * (1 - inset / halfX), y, z: p.z * (1 - inset / topZ) }
      return { ...p, ...point, index: surface.vertex(point.x, point.y, point.z) }
    })
  })
  const panes = doors.map(() => ({ left: new Surface(), right: new Surface() }))
  for (let i = 0; i < rows.length - 1; i++) {
    const low = rows[i]!
    const high = rows[i + 1]!
    for (let j = 0; j < low.length; j++) {
      const k = (j + 1) % low.length
      const glass = i === GLASS_LEVEL && low[j]!.glass
      const door = low[j]!.door
      if (door && i <= GLASS_LEVEL) {
        const pane = panes[door.index]![door.left ? 'left' : 'right']
        const [a, b, c, d] = [low[j]!, high[j]!, high[k]!, low[k]!].map((v) => pane.vertex(v.x, v.y, v.z))
        pane.quad(a!, b!, c!, d!, !glass)
        continue
      }
      surface.quad(low[j]!.index, high[j]!.index, high[k]!.index, low[k]!.index, !glass)
    }
  }
  // Close the roof.
  const last = rows.at(-1)!
  const center = surface.vertex(cx, roof + 0.032, 0)
  last.forEach((p, j) => surface.quad(p.index, center, last[(j + 1) % last.length]!.index, p.index, true))
  return {
    cabin: surface.build(0.6),
    panes: panes.map(({ left, right }) => ({ left: left.build(0.6), right: right.build(0.6) })),
  }
}

const box = (w: number, h: number, d: number, r: number, x: number, y: number, z: number) =>
  new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z)

const ellipsoid = (x: number, y: number, z: number, sx: number, sy: number, sz: number, turn = 0) =>
  new THREE.SphereGeometry(1, 20, 14).scale(sx, sy, sz).rotateY(turn).translate(x, y, z)

/** The same part on the left and on the right. */
const both = (make: (side: 1 | -1) => THREE.BufferGeometry) => [make(1), make(-1)]

const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))

function buildGeometries(spec: Spec) {
  const { length, width, wheelRadius: r, cabin, clearance } = spec
  const half = length / 2
  const side = width / 2
  const nose = spec.outline[0]![1]
  const tail = spec.outline.at(-1)![1]
  const roofMiddle = (cabin.front[1] + cabin.rear[1]) / 2

  const trim: THREE.BufferGeometry[] = [
    box(0.08, 0.13, width * 0.42, 0.035, half - 0.03, (nose + clearance) / 2 + 0.02, 0),
    box(0.08, 0.1, width * 0.5, 0.035, -half + 0.03, clearance + 0.16, 0),
    // Dashboard
    box(0.3, 0.2, width - 0.3, 0.07, cabin.front[0] - 0.2, cabin.belt - 0.04, 0),
  ]
  if (spec.rails) {
    const span = cabin.front[1] - cabin.rear[1] - 0.35
    trim.push(...both((s) => box(span, 0.04, 0.045, 0.018, roofMiddle, cabin.roof + 0.05, s * (side - 0.42))))
  }
  const painted = both((s) =>
    ellipsoid(cabin.front[0] - 0.2, cabin.belt + 0.08, s * (side + 0.03), 0.07, 0.075, 0.11),
  )
  if (spec.bed) {
    const [f, b] = spec.bed
    trim.push(box(f - b - 0.1, 0.03, width - 0.4, 0.012, (f + b) / 2, cabin.belt + 0.04, 0))
    painted.push(
      ...both((s) => box(f - b, 0.22, 0.11, 0.045, (f + b) / 2, cabin.belt + 0.07, s * (side - 0.14))),
      box(0.11, 0.22, width - 0.28, 0.045, b, cabin.belt + 0.07, 0),
    )
  }

  const seatY = cabin.belt + SEAT_HEIGHT
  const seats = spec.seatRows.flatMap((x) =>
    both((s) =>
      merge([
        box(0.46, 0.16, 0.5, 0.06, x + 0.12, seatY - 0.08, s * 0.36),
        box(0.14, 0.5, 0.48, 0.06, x - 0.13, seatY + 0.15, s * 0.36),
        box(0.1, 0.13, 0.26, 0.04, x - 0.15, seatY + 0.44, s * 0.36),
      ]),
    ),
  )

  const { body, panels } = bodyGeometry(spec)
  const { cabin: shell, panes } = cabinGeometry(spec)
  const doors = doorSpans(spec).flatMap((span, i) =>
    (['left', 'right'] as const).map((name) => {
      const s = name === 'left' ? 1 : -1
      return {
        hinge: new THREE.Vector3(span.front, 0, s * (side - 0.05)),
        side: s,
        panel: panels[i]![name],
        pane: panes[i]![name],
        handle: box(0.16, 0.03, 0.04, 0.012, span.rear + 0.15, cabin.belt - 0.12, s * (side - 0.005)),
      }
    }),
  )
  const floorFront = spec.axles[0] - r - 0.07
  const floorRear = spec.axles[1] + r + 0.07

  return {
    body,
    cabin: shell,
    doors,
    painted: merge(painted),
    trim: merge(trim),
    floor: box(floorFront - floorRear, 0.05, width - 0.2, 0.02, (floorFront + floorRear) / 2, clearance + 0.1, 0),
    seats: merge(seats),
    steering: new THREE.TorusGeometry(0.13, 0.02, 8, 24)
      .rotateY(Math.PI / 2)
      .rotateZ(0.4)
      .translate(cabin.front[0] - 0.42, cabin.belt + 0.04, 0.36),
    headlights: merge(both((s) => ellipsoid(half - 0.13, nose - 0.1, s * (side - 0.34), 0.1, 0.085, 0.2, s * 0.45))),
    taillights: merge(both((s) => ellipsoid(-half + 0.11, tail - 0.13, s * (side - 0.32), 0.08, 0.085, 0.2, s * -0.4))),
    tire: merge([
      new THREE.TorusGeometry(r - 0.1, 0.1, 14, 36),
      new THREE.CylinderGeometry(r - 0.12, r - 0.12, 0.1, 32).rotateX(Math.PI / 2),
    ]),
    rim: merge([
      new THREE.TorusGeometry(r - 0.135, 0.022, 8, 36).translate(0, 0, 0.06),
      new THREE.CylinderGeometry(0.055, 0.065, 0.05, 16).rotateX(Math.PI / 2).translate(0, 0, 0.075),
      ...[0, 1, 2, 3, 4].map((i) =>
        new THREE.BoxGeometry(0.06, r - 0.15, 0.03).translate(0, (r - 0.15) / 2, 0.065).rotateZ((i / 5) * Math.PI * 2),
      ),
    ]),
  }
}

/** Top of the seat cushions, from the belt line. */
const SEAT_HEIGHT = -0.28

const cache = new Map<CarType, ReturnType<typeof buildGeometries>>()

/** Geometry is shared by every card of the same type and kept for the session. */
function geometriesFor(type: CarType) {
  let geometries = cache.get(type)
  if (!geometries) cache.set(type, (geometries = buildGeometries(SPECS[type])))
  return geometries
}

export interface SurfacePoint {
  point: THREE.Vector3
  normal: THREE.Vector3
}

export interface CarModel {
  group: THREE.Group
  /** 0 is closed, 1 is wide open. */
  openDoors: (amount: number) => void
  paint: THREE.MeshPhysicalMaterial
  belt: number
  roof: number
  length: number
  width: number
  seatRows: [front: number, rear: number]
  /** Height of the seat cushions. */
  seatY: number
  /** Top of the car at (x, z), in car space. */
  surfaceAt: (x: number, z: number) => SurfacePoint | undefined
  dispose: () => void
}

export function createCar(type: VehicleType, color: string): CarModel {
  if (type === 'moto') return createMoto(color)
  const spec = SPECS[type]
  const g = geometriesFor(type)
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0.25,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide, // seen from the inside when the doors open
  })
  const dark = new THREE.MeshStandardMaterial({ color: '#141b23', roughness: 0.75 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#1b2c3d',
    roughness: 0.06,
    metalness: 0.2,
    transparent: true,
    opacity: 0.74,
  })
  const chrome = new THREE.MeshStandardMaterial({ color: '#dfe6ec', metalness: 0.85, roughness: 0.25 })
  const seat = new THREE.MeshStandardMaterial({ color: '#d9b88f', roughness: 0.7 })
  const head = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    emissive: '#fff3d0',
    emissiveIntensity: 0.45,
    roughness: 0.15,
  })
  const tail = new THREE.MeshStandardMaterial({
    color: '#d31f2b',
    emissive: '#a30d17',
    emissiveIntensity: 0.5,
    roughness: 0.2,
  })

  const group = new THREE.Group()
  const body = new THREE.Mesh(g.body, [paint, dark])
  const cabin = new THREE.Mesh(g.cabin, [paint, glass])
  group.add(
    body,
    cabin,
    new THREE.Mesh(g.painted, paint),
    new THREE.Mesh(g.trim, dark),
    new THREE.Mesh(g.floor, dark),
    new THREE.Mesh(g.seats, seat),
    new THREE.Mesh(g.steering, dark),
    new THREE.Mesh(g.headlights, head),
    new THREE.Mesh(g.taillights, tail),
  )
  const doors = g.doors.map(({ hinge, side, panel, pane, handle }) => {
    const pivot = new THREE.Group()
    pivot.position.copy(hinge)
    const parts = [
      new THREE.Mesh(panel, [paint, seat]),
      new THREE.Mesh(pane, [paint, glass]),
      new THREE.Mesh(handle, dark),
    ]
    parts.forEach((part) => part.position.copy(hinge).negate())
    pivot.add(...parts)
    group.add(pivot)
    return { pivot, side, parts }
  })
  for (const x of spec.axles) {
    for (const s of [1, -1]) {
      const wheel = new THREE.Group()
      wheel.add(new THREE.Mesh(g.tire, dark), new THREE.Mesh(g.rim, chrome))
      wheel.position.set(x, spec.wheelRadius, s * (spec.width / 2 - 0.1))
      if (s < 0) wheel.rotation.y = Math.PI
      group.add(wheel)
    }
  }

  group.updateMatrixWorld(true)
  const solids = [body, cabin, ...doors.flatMap((door) => door.parts)]
  const raycaster = new THREE.Raycaster()
  return {
    group,
    openDoors: (amount) => {
      for (const { pivot, side } of doors) pivot.rotation.y = side * amount * 1.15
    },
    paint,
    belt: spec.cabin.belt,
    roof: spec.cabin.roof,
    length: spec.length,
    width: spec.width,
    seatRows: spec.seatRows,
    seatY: spec.cabin.belt + SEAT_HEIGHT,
    surfaceAt: (x, z) => {
      raycaster.set(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0))
      const hit = raycaster.intersectObjects(solids, false)[0]
      return hit && { point: hit.point, normal: hit.face!.normal }
    },
    dispose: () => [paint, dark, glass, chrome, seat, head, tail].forEach((m) => m.dispose()),
  }
}
