import { DEFAULT_TUBE_COLOR, TUBE_IDS } from "./tubes"
import type { Layer, Point, Project, Tile } from "./types"

export interface Delivery {
  robot: Tile
  path: Tile[]
  rack: Tile
}

const QUARTER: number = 90
const HALF: number = 180
const FULL: number = 360
const STEPS: Point[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
]
const SECONDS_PER_CELL: number = 0.72
const TRANSFER_SECONDS: number = 1.4
const DEPARTURE_GAP: number = 0.95
const MIN_ROUTE_LENGTH: number = 2

/** Address ground cells independently of layer and drawing order. */
function cell(point: Point): string {
  return point.x + "," + point.y
}

/** Enter bends through a connected port and follow arrows only in their painted direction. */
function exit(tile: Tile, incoming: number): number | undefined {
  const { rotation, assetId }: Tile = tile
  if (assetId === "tube-arrow" && rotation === incoming) return rotation
  if (assetId === "tube-straight" && rotation % HALF === incoming % HALF) return incoming
  if (assetId !== "tube-corner") return
  const entry: number = (incoming + HALF) % FULL
  const second: number = (rotation + QUARTER) % FULL
  if (entry === rotation) return second
  if (entry === second) return rotation
}

/** Stop at the first unoccupied rack. Ignore broken, ambiguous or circular runs. */
function trace(robot: Tile, markers: Map<string, Tile>): Delivery | undefined {
  let tile: Tile | undefined = markers.get(cell(robot))
  if (tile?.assetId !== "tube-arrow") return
  const color: string = tile.tubeColor ?? DEFAULT_TUBE_COLOR
  let direction: number = tile.rotation
  const visited: Set<Tile> = new Set()
  while (tile && !visited.has(tile)) {
    if (tile.assetId === "rack-empty" && visited.size >= MIN_ROUTE_LENGTH)
      return { robot, path: [...visited], rack: tile }
    if ((tile.tubeColor ?? DEFAULT_TUBE_COLOR) !== color) return
    const next: number | undefined = exit(tile, direction)
    if (next === undefined) return
    visited.add(tile)
    direction = next
    const step: Point = STEPS[direction / QUARTER]
    tile = markers.get(cell({ x: tile.x + step.x, y: tile.y + step.y }))
  }
}

/** Rebuild the preview from visible placements, including edited or reimported copies. */
export function deliveries(project: Project): Delivery[] {
  const markers: Map<string, Tile> = new Map()
  const robots: Tile[] = []
  for (const layer of project.layers) {
    if (!layer.visible || layer.opacity === 0) continue
    for (const tile of layer.tiles) {
      if (tile.assetId === "amr-pallet") robots.push(tile)
      if (tile.assetId === "rack-empty" || TUBE_IDS.has(tile.assetId)) markers.set(cell(tile), tile)
    }
  }
  return robots.flatMap((robot) => trace(robot, markers) ?? [])
}

/** Ease into a stop at each end while traversing the intermediate cells continuously. */
function position(path: Tile[], progress: number, returning: boolean): Point & { rotation: number } {
  const last: number = path.length - 1
  const distance: number = last * progress * progress * (3 - 2 * progress)
  const index: number = Math.min(last - 1, Math.floor(distance))
  const start: Tile = path[index]
  const end: Tile = path[index + 1]
  const dx: number = end.x - start.x
  const dy: number = end.y - start.y
  const heading: number = STEPS.findIndex((step) => step.x === dx && step.y === dy) * QUARTER
  return {
    x: start.x + dx * (distance - index),
    y: start.y + dy * (distance - index),
    rotation: returning ? (heading + HALF) % FULL : heading,
  }
}

interface RouteState {
  status: "Ready" | "Delivering" | "Unloading" | "Returning" | "Loading"
  progress: number
  returning: boolean
  empty: boolean
}

/** Use the same timeline for the live status display and the robot on the floor. */
export function routeState(trip: Delivery, seconds: number, index: number): RouteState {
  const time: number = seconds - index * DEPARTURE_GAP
  if (time <= 0) return { status: "Ready", progress: 0, returning: false, empty: false }
  const travel: number = (trip.path.length - 1) * SECONDS_PER_CELL
  const halfCycle: number = travel + TRANSFER_SECONDS
  const elapsed: number = time % (2 * halfCycle)
  const returning: boolean = elapsed >= halfCycle
  const phase: number = elapsed % halfCycle
  const progress: number = Math.min(phase / travel, 1)
  const empty: boolean = elapsed >= travel + TRANSFER_SECONDS / 2 && elapsed < halfCycle + travel + TRANSFER_SECONDS / 2
  const status: RouteState["status"] = returning
    ? phase < travel
      ? "Returning"
      : "Loading"
    : phase < travel
      ? "Delivering"
      : "Unloading"
  return { status, progress: returning ? 1 - progress : progress, returning, empty }
}

/** Hold at the shelf while unloading, then drive the empty chassis back to its pickup. */
function transfer(trip: Delivery, state: RouteState, changes: Map<string, Tile>): void {
  const { robot, path, rack }: Delivery = trip
  const pose: Point & { rotation: number } = position(path, state.progress, state.returning)
  if (state.empty) changes.set(rack.id, { ...rack, assetId: "rack-loaded" })
  changes.set(robot.id, { ...robot, ...pose, assetId: state.empty ? "amr-empty" : robot.assetId })
}

/** Substitute poses only for rendering. Edits, undo, autosaves and downloads keep their grid coordinates. */
export function deliveryFrame(project: Project, trips: Delivery[], seconds: number): Project {
  const changes: Map<string, Tile> = new Map()
  for (const [index, trip] of trips.entries()) {
    const state: RouteState = routeState(trip, seconds, index)
    if (state.status !== "Ready") transfer(trip, state, changes)
  }
  const layers: Layer[] = project.layers.map((layer) => {
    if (!layer.tiles.some((tile) => changes.has(tile.id))) return layer
    return { ...layer, tiles: layer.tiles.map((tile) => changes.get(tile.id) ?? tile) }
  })
  return { ...project, layers }
}
