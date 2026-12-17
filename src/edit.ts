import { strokeSegment, strokePath } from "./grid"
import { DEFAULT_TUBE_COLOR, TUBE_IDS } from "./tubes"
import type { Layer, Point, Project, Tile, TubeColor } from "./types"

export type Order = "front" | "forward" | "backward" | "back"
export type UndoAction = "undo" | "redo"
export interface History<T> {
  past: T[]
  current: T
  future: T[]
}

const MAX_UNDO: number = 100

/** Save one immutable edit and discard the alternate future. */
export function record<T>(state: History<T>, next: T): History<T> {
  return { past: [...state.past, state.current].slice(-MAX_UNDO), current: next, future: [] }
}

/** Move a whole gesture between undo and redo stacks. */
export function historyStep<T>(state: History<T>, direction: UndoAction): History<T> {
  const { past, current, future }: History<T> = state
  if (direction === "undo") {
    return past.length
      ? { past: past.slice(0, -1), current: past[past.length - 1], future: [current, ...future] }
      : state
  }
  return future.length ? { past: [...past, current], current: future[0], future: future.slice(1) } : state
}

/** Move an entry within a single bottom-to-top stack. */
export function arrange<T extends { id: string }>(items: T[], id: string, order: Order | number): T[] {
  const at: number = items.findIndex((item) => item.id === id)
  const positions: Record<Order, number> = { front: items.length - 1, forward: at + 1, backward: at - 1, back: 0 }
  const index: number = typeof order === "number" ? order : positions[order]
  if (at < 0 || index < 0 || index >= items.length || index === at) return items
  const result: T[] = [...items]
  result.splice(at, 1)
  result.splice(index, 0, items[at])
  return result
}

/** Share unchanged layers and tiles between history entries. */
export function changeLayer(project: Project, id: string, patch: Partial<Layer>): Project {
  return { ...project, layers: project.layers.map((layer) => (layer.id === id ? { ...layer, ...patch } : layer)) }
}

/** Keep all tile edits within the target editable layer. */
export function editTiles(project: Project, id: string, tiles: Tile[]): Project {
  const layer: Layer | undefined = project.layers.find((entry) => entry.id === id)
  if (!layer?.visible || layer.locked || layer.tiles === tiles) return project
  return changeLayer(project, id, { tiles })
}

/**
 * Identify an exact placement independent of its generated ID.
 *
 * @param tile Placement to compare, including older tubes with implicit blue.
 * @returns Cell, rotation, effective color and design within one layer.
 */
function placementKey(tile: Tile): string {
  return `${tile.x},${tile.y},${tile.rotation},${tile.tubeColor ?? DEFAULT_TUBE_COLOR},${tile.assetId}`
}

/**
 * Check one proposed stamp or change against the destination cell.
 *
 * @param tiles Current layer contents.
 * @param candidate Proposed placement.
 * @returns Whether the exact placement already exists.
 */
export function hasPlacement(tiles: Tile[], candidate: Tile): boolean {
  const key: string = placementKey(candidate)
  return tiles.some(
    (tile: Tile): boolean => tile.x === candidate.x && tile.y === candidate.y && placementKey(tile) === key,
  )
}

/**
 * Skip matches after the brush has resolved all turns, branches and orientations.
 *
 * @param tiles Current layer contents.
 * @param stamps New placements in stroke order.
 * @returns Extended stack, or the original array for an unchanged gesture.
 */
export function addTiles(tiles: Tile[], stamps: Tile[]): Tile[] {
  if (stamps.length === 1) return hasPlacement(tiles, stamps[0]) ? tiles : [...tiles, stamps[0]]
  const occupied: Set<string> = new Set(tiles.map(placementKey))
  const additions: Tile[] = []
  for (const tile of stamps) {
    const key: string = placementKey(tile)
    if (occupied.has(key)) continue
    occupied.add(key)
    additions.push(tile)
  }
  return additions.length ? [...tiles, ...additions] : tiles
}

interface StrokeCell {
  point: Point
  neighbors: Set<Point>
}

/** Preserve first-visit order while recording every edge crossed on later passes. */
function pathCells(samples: Point[]): StrokeCell[] {
  const cells: Map<string, StrokeCell> = new Map()
  let previous: StrokeCell | undefined
  for (const [index, sample] of samples.entries()) {
    for (const point of strokePath(samples[index - 1] ?? sample, sample)) {
      const key: string = point.x + "," + point.y
      let cell: StrokeCell | undefined = cells.get(key)
      if (!cell) {
        cell = { point, neighbors: new Set() }
        cells.set(key, cell)
      }
      if (previous && previous !== cell) {
        previous.neighbors.add(cell.point)
        cell.neighbors.add(previous.point)
      }
      previous = cell
    }
  }
  return [...cells.values()]
}

/** Produce one tile per visited cell, including turns and branches. */
export function paint(
  samples: Point[],
  assetId: string,
  rotation: number,
  tubeColor: TubeColor = DEFAULT_TUBE_COLOR,
): Tile[] {
  const color: Pick<Tile, "tubeColor"> = TUBE_IDS.has(assetId) ? { tubeColor } : {}
  return pathCells(samples).map(({ point, neighbors }, index) => {
    const brush: Pick<Tile, "assetId" | "rotation"> = strokeSegment(assetId, point, neighbors, rotation, index === 0)
    return { ...point, ...brush, ...color, id: crypto.randomUUID() }
  })
}
