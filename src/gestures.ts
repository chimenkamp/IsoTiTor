import { addTiles, changeLayer, hasPlacement, paint } from "./edit"
import type { Editor } from "./editor"
import type { Layer, Point, Project, Tile } from "./types"
import { cellAt, pick, type Camera, type Hit } from "./viewport"

type Brush = Pick<Tile, "assetId" | "rotation" | "tubeColor">

export type Gesture =
  | { kind: "pan"; start: Point; camera: Camera }
  | { kind: "move"; start: Point; hit: Hit; tile: Tile }
  | { kind: "stroke"; brush: Brush; continuous: boolean; samples: Point[]; tiles: Tile[] }
  | { kind: "erase"; removed: Set<string> }

interface Modifiers {
  pan: boolean
  right: boolean
  isolate: boolean
}

/** Start dragging the clicked tile, retaining the offset from its ground anchor. */
function startMove(editor: Editor, camera: Camera, point: Point, isolate: boolean): Gesture | null {
  const hit: Hit | undefined = pick(editor.project, editor.media, camera, point, isolate ? editor.layer : undefined)
  editor.select(hit?.layer.id ?? editor.layer.id, hit?.tile.id)
  if (!hit) return null
  return { kind: "move", start: point, hit, tile: hit.tile }
}

/**
 * Capture the highlighted library design or placement for the entire stroke.
 *
 * @param editor Workspace at pointer down.
 * @returns The visible selection, or undefined when nothing is highlighted.
 */
function activeBrush(editor: Editor): Brush | undefined {
  if (!editor.placing) return editor.selected
  return { assetId: editor.brush.id, rotation: editor.angle, tubeColor: editor.tubeColor }
}

/**
 * Start navigation or an edit without changing the persistent tool.
 *
 * @param editor Active document and tools.
 * @param camera Current canvas transform.
 * @param point Local pointer position.
 * @param keys Temporary tool overrides.
 * @returns A preview gesture or null if there is no available action.
 */
export function begin(editor: Editor, camera: Camera, point: Point, keys: Modifiers): Gesture | null {
  if (keys.pan || (editor.tool === "pan" && !keys.right)) return { kind: "pan", start: point, camera }
  if (editor.tool === "select" && !keys.right) return startMove(editor, camera, point, keys.isolate)
  const action: Brush | "erase" | undefined = editor.tool === "erase" && !keys.right ? "erase" : activeBrush(editor)
  if (!action) return null
  if (!editor.layer.visible || editor.layer.locked || !editor.layer.opacity) {
    editor.notify("Choose a visible, unlocked layer to draw.")
    return null
  }
  if (action === "erase") {
    return advance(editor, camera, point, { kind: "erase", removed: new Set() })
  }
  const cell: Point = cellAt(point, camera, editor.project.tileSize)
  return {
    kind: "stroke",
    brush: action,
    continuous: keys.right || editor.tool === "paint",
    samples: [cell],
    tiles: paint([cell], action.assetId, action.rotation, action.tubeColor),
  }
}

/**
 * Update only a transient preview until the user finishes the pointer gesture.
 *
 * @param editor Active document.
 * @param camera Current canvas transform.
 * @param point Local pointer position.
 * @param gesture In-progress gesture.
 * @returns Updated preview for the current pointer sample.
 */
export function advance(editor: Editor, camera: Camera, point: Point, gesture: Gesture): Gesture {
  const size: number = editor.project.tileSize
  switch (gesture.kind) {
    case "pan":
      return gesture
    case "erase": {
      const hit: Hit | undefined = pick(editor.project, editor.media, camera, point, editor.layer)
      if (!hit || gesture.removed.has(hit.tile.id)) return gesture
      return { ...gesture, removed: new Set(gesture.removed).add(hit.tile.id) }
    }
    case "move": {
      const offset: Point = cellAt(point, { ...camera, ...gesture.start }, size)
      const tile: Tile = gesture.hit.tile
      const moved: Tile = { ...tile, x: tile.x + offset.x, y: tile.y + offset.y }
      return { ...gesture, tile: hasPlacement(gesture.hit.layer.tiles, moved) ? tile : moved }
    }
    case "stroke": {
      const cell: Point = cellAt(point, camera, size)
      const last: Point = gesture.samples[gesture.samples.length - 1]
      if (last.x === cell.x && last.y === cell.y) return gesture
      const samples: Point[] = gesture.continuous ? [...gesture.samples, cell] : [cell]
      const { assetId, rotation, tubeColor }: Brush = gesture.brush
      return { ...gesture, samples, tiles: paint(samples, assetId, rotation, tubeColor) }
    }
  }
}

/**
 * Build the affected layer for both preview and commit.
 *
 * @param layer Target layer.
 * @param gesture Current pointer action.
 * @returns The edited stack in document order.
 */
function result(layer: Layer, gesture: Gesture): Tile[] {
  switch (gesture.kind) {
    case "move":
      return layer.tiles.map((tile) => (tile.id === gesture.tile.id ? gesture.tile : tile))
    case "stroke":
      return addTiles(layer.tiles, gesture.tiles)
    case "erase":
      return layer.tiles.filter((tile) => !gesture.removed.has(tile.id))
    case "pan":
      return layer.tiles
  }
}

/** Preview an edit inside its own layer, beneath all higher layers. */
export function preview(editor: Editor, gesture: Gesture | null): Project {
  if (editor.draftOpacity !== null)
    return changeLayer(editor.project, editor.layer.id, { opacity: editor.draftOpacity })
  if (!gesture || gesture.kind === "pan") return editor.project
  const id: string = gesture.kind === "move" ? gesture.hit.layer.id : editor.layer.id
  return {
    ...editor.project,
    layers: editor.project.layers.map((layer) =>
      layer.id === id ? { ...layer, tiles: result(layer, gesture) } : layer,
    ),
  }
}

/**
 * Record a gesture once, selecting the last accepted stamp.
 *
 * @param editor Active document.
 * @param gesture Completed pointer action.
 * @returns Nothing.
 */
export function finish(editor: Editor, gesture: Gesture): void {
  if (gesture.kind === "pan" || (gesture.kind === "erase" && !gesture.removed.size)) return
  if (gesture.kind === "move") {
    const { tile, hit } = gesture
    if (tile.x === hit.tile.x && tile.y === hit.tile.y) return
    editor.updateTiles(result(hit.layer, gesture), tile.id, hit.layer)
    return
  }
  const tiles: Tile[] = result(editor.layer, gesture)
  editor.updateTiles(tiles, gesture.kind === "stroke" ? tiles.at(-1)?.id : undefined)
}
