import type { Point } from "./types"

interface Network {
  straight: string
  corner: string
  tee: string
  cross: string
}

const BELTS: Network = { straight: "belt-straight-x", corner: "belt-corner", tee: "belt-tee", cross: "belt-cross" }
const PIPES: Network = { straight: "pipe-straight", corner: "pipe-corner", tee: "pipe-tee", cross: "pipe-cross" }
const ROADS: Network = { straight: "road-straight", corner: "road-corner", tee: "road-tee", cross: "road-cross" }
const PATHS: Network = { straight: "path-straight", corner: "path-corner", tee: "path-tee", cross: "path-cross" }
const TUBES: Network = { straight: "tube-straight", corner: "tube-corner", tee: "tube-tee", cross: "tube-cross" }
const ARROW_TUBES: Network = { ...TUBES, straight: "tube-arrow" }
const NETWORKS: Map<string, Network> = new Map(
  [BELTS, PIPES, ROADS, PATHS, TUBES, ARROW_TUBES].map((network) => [network.straight, network]),
)
const QUARTER_TURN: number = 90
const HALF_TURN: number = 180
const FULL_TURN: number = 360
const HEADINGS: number[] = [0, QUARTER_TURN, HALF_TURN, FULL_TURN - QUARTER_TURN]
// The kit's ground axes are 30° from horizontal.
export const DIAMOND_ASPECT: number = Math.sqrt(3)

type Segment = { assetId: string; rotation: number }

/** Project a grid position into pixels using the full width of a floor tile. */
export function projectPoint(cell: Point, tileSize: number): Point {
  const halfWidth: number = tileSize / 2
  const halfHeight: number = halfWidth / DIAMOND_ASPECT
  return { x: (cell.x - cell.y) * halfWidth, y: (cell.x + cell.y) * halfHeight }
}

/** Recover fractional grid coordinates from a world pixel position. */
export function gridPoint(point: Point, tileSize: number): Point {
  const vertical: number = point.y * DIAMOND_ASPECT
  return { x: (vertical + point.x) / tileSize, y: (vertical - point.x) / tileSize }
}

/** Find the cell under a world pixel position, normalizing negative zero. */
export function snapPoint(point: Point, tileSize: number): Point {
  const cell: Point = gridPoint(point, tileSize)
  return { x: Math.round(cell.x) || 0, y: Math.round(cell.y) || 0 }
}

/** Bridge successive snapped pointer samples with edge-adjacent cells, including both ends. */
export function strokePath(from: Point, to: Point): Point[] {
  if (![from.x, from.y, to.x, to.y].every(Number.isSafeInteger)) {
    throw new RangeError("Stroke endpoints must be snapped to the grid.")
  }
  const steps: number = Math.abs(to.x - from.x) + Math.abs(to.y - from.y)
  const directionY: number = Math.sign(to.y - from.y)
  const path: Point[] = [from]
  for (let step: number = 1; step <= steps; step++) {
    // Interpolate X and spend the remaining steps on Y so each move crosses one edge.
    const x: number = Math.round((from.x * (steps - step) + to.x * step) / steps) || 0
    const y: number = from.y + directionY * (step - Math.abs(x - from.x))
    path.push({ x, y })
  }
  return path
}

/** Return the kit orientation for a cardinal move between neighboring cells. */
function heading(from: Point, to: Point): number {
  if (from.x !== to.x) return to.x > from.x ? 0 : HALF_TURN
  return to.y > from.y ? QUARTER_TURN : FULL_TURN - QUARTER_TURN
}

/** Match straight or elbow ports to adjacent cells, keeping the brush angle for a tap. */
export function beltAt(
  previous: Point | undefined,
  current: Point,
  next: Point | undefined,
  rotation: number,
  network: Network = BELTS,
): Segment {
  const incoming: number = previous ? heading(previous, current) : rotation
  const outgoing: number = next ? heading(current, next) : incoming
  if (!previous || !next || incoming % HALF_TURN === outgoing % HALF_TURN) {
    return { assetId: network.straight, rotation: outgoing }
  }
  // An unrotated elbow has ports at 0° and 90°. The first port determines its rotation.
  const entry: number = (incoming + HALF_TURN) % FULL_TURN
  const firstPort: number = (entry + QUARTER_TURN) % FULL_TURN === outgoing ? entry : outgoing
  return { assetId: network.corner, rotation: firstPort }
}

/** Adapt connected brushes to each traversed edge and leave ordinary stamps unchanged. */
export function strokeSegment(
  assetId: string,
  point: Point,
  neighbors: Set<Point>,
  rotation: number,
  first: boolean,
): Segment {
  const network: Network | undefined = NETWORKS.get(assetId)
  if (!network) return { assetId, rotation }
  const [entry, exit]: Point[] = [...neighbors]
  if (neighbors.size <= 2) {
    if (first && !exit) return beltAt(undefined, point, entry, rotation, network)
    return beltAt(entry, point, exit, rotation, network)
  }
  if (neighbors.size === HEADINGS.length) return { assetId: network.cross, rotation: 0 }

  // The unrotated T is missing its −Y port, a quarter turn before +X.
  const used: Set<number> = new Set()
  for (const neighbor of neighbors) used.add(heading(point, neighbor))
  const missing: number = HEADINGS.find((angle) => !used.has(angle))!
  return { assetId: network.tee, rotation: (missing + QUARTER_TURN) % FULL_TURN }
}
