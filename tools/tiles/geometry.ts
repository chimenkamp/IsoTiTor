import type { Part, Vector } from "./model"

const SEGMENTS: number = 16
const FACETS: number = 8
const BEND_STEPS: number = 24
const Z_AXIS: Vector = [0, 0, 1]
const X_AXIS: Vector = [1, 0, 0]

/** Subtract two world positions. */
export function difference(a: Vector, b: Vector): Vector {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

/** Construct a perpendicular for lighting and cylinder cross-sections. */
export function cross([a, b, c]: Vector, [x, y, z]: Vector): Vector {
  return [b * z - c * y, c * x - a * z, a * y - b * x]
}

/** Scale a nonzero direction vector to unit length. */
function unit([x, y, z]: Vector): Vector {
  const magnitude: number = Math.hypot(x, y, z)
  return [x / magnitude, y / magnitude, z / magnitude]
}

/** Maintain consistent outward winding across successive sections of a solid. */
function sides(ring: Vector[], end: Vector[]): Vector[][] {
  return ring.map((point, i) => {
    const next: number = (i + 1) % ring.length
    return [point, ring[next], end[next], end[i]]
  })
}

/** Sweep a counterclockwise ring along its axis, optionally closing the caps. */
function extrude(ring: Vector[], [x, y, z]: Vector, open: boolean = false): Vector[][] {
  const end: Vector[] = ring.map(([a, b, c]) => [a + x, b + y, c + z])
  const walls: Vector[][] = sides(ring, end)
  return open ? walls : [ring.slice().reverse(), end, ...walls]
}

/**
 * Create a circular section perpendicular to a direction.
 *
 * @param center Center of the section.
 * @param direction Normal to the section.
 * @param radius Distance from center to vertices.
 * @param segments Number of sides.
 * @returns A ring of vertices in winding order.
 */
function circle([x, y, z]: Vector, direction: Vector, radius: number, segments: number = SEGMENTS): Vector[] {
  const axis: Vector = unit(direction)
  const u: Vector = unit(cross(axis, axis[0] || axis[1] ? Z_AXIS : X_AXIS))
  const v: Vector = cross(axis, u)
  const ring: Vector[] = []
  for (let i: number = 0; i < segments; i++) {
    const angle: number = (i * Math.PI * 2) / segments
    const a: number = radius * Math.cos(angle)
    const b: number = radius * Math.sin(angle)
    ring.push([x + a * u[0] + b * v[0], y + a * u[1] + b * v[1], z + a * u[2] + b * v[2]])
  }
  return ring
}

/**
 * Cap a tapered solid and keep pointed tips free of zero-area faces.
 *
 * @param part Lower and upper sections in world coordinates.
 * @returns Outward-facing polygons.
 */
function taperedFaces(part: Extract<Part, { kind: "taper" }>): Vector[][] {
  const base: Vector[] = circle(part.start, Z_AXIS, part.radius, FACETS)
  const bottom: Vector[] = base.slice().reverse()
  if (part.topRadius === 0) {
    return [bottom, ...base.map((point, i) => [point, base[(i + 1) % FACETS], part.end])]
  }
  const top: Vector[] = circle(part.end, Z_AXIS, part.topRadius, FACETS)
  return [bottom, top, ...sides(base, top)]
}

/** Interpolate along a control polygon to find points on a quadratic curve. */
function interpolate(a: Vector, b: Vector, t: number): Vector {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** Sweep circular sections perpendicular to the tangent of an open bend. */
function bend(start: Vector, control: Vector, end: Vector, radius: number): Vector[][] {
  const walls: Vector[][] = []
  let ring: Vector[] = circle(start, difference(control, start), radius)
  for (let step: number = 1; step <= BEND_STEPS; step++) {
    const t: number = step / BEND_STEPS
    const from: Vector = interpolate(start, control, t)
    const to: Vector = interpolate(control, end, t)
    const next: Vector[] = circle(interpolate(from, to, t), difference(to, from), radius)
    walls.push(...sides(ring, next))
    ring = next
  }
  return walls
}

/** Tessellate a model part into planar convex faces. */
export function faces(part: Part): Vector[][] {
  if (part.kind === "taper") return taperedFaces(part)
  if (part.kind === "arrow") {
    const [x, y, z]: Vector = part.start
    const [dx, dy]: Vector = unit(cross(Z_AXIS, difference(part.end, part.start)))
    const right: Vector = [x + dx * part.radius, y + dy * part.radius, z]
    const left: Vector = [x - dx * part.radius, y - dy * part.radius, z]
    return extrude([right, left, part.end], [0, 0, part.height])
  }
  if (part.kind === "beam") {
    if (part.control) return bend(part.start, part.control, part.end, part.radius)
    const axis: Vector = difference(part.end, part.start)
    return extrude(circle(part.start, axis, part.radius), axis, part.open)
  }
  const [x, y, z]: Vector = part.center
  const [w, d, h]: Vector = part.size
  const bottom: number = z - h / 2
  return extrude(
    [
      [x - w / 2, y - d / 2, bottom],
      [x + w / 2, y - d / 2, bottom],
      [x + w / 2, y + d / 2, bottom],
      [x - w / 2, y + d / 2, bottom],
    ],
    [0, 0, h],
  )
}
