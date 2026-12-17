import { createContext, useContext, useEffect, useMemo, useState, type Context as ReactContext } from "react"
import {
  addTiles,
  arrange,
  changeLayer,
  editTiles,
  hasPlacement,
  historyStep,
  record,
  type History,
  type Order,
  type UndoAction,
} from "./edit"
import { catalog, DEFAULT_ASSET, newLayer } from "./project"
import { useProjectSave, type SaveControls, type Workspace } from "./session"
import type { Media } from "./media"
import { DEFAULT_TUBE_COLOR } from "./tubes"
import type { Asset, Layer, Project, Tile, TubeColor } from "./types"

export type Tool = "select" | "pan" | "stamp" | "paint" | "erase"
export type Dialog =
  | "importing"
  | "export"
  | "settings"
  | "shortcuts"
  | "rename"
  | "rename-layer"
  | "delete-layer"
  | "projects"
  | "draft"
  | null
export type Sidebar = "library" | "inspector" | null
interface Scene {
  project: Project
  active: string
  selection?: string
}
const NOTICE_TIME: number = 3500
const QUARTER: number = 90
const REVOLUTION: number = 360

/** Prefer an editable layer at the top of a newly opened scene. */
function initialScene(project: Project): Scene {
  const top: Layer = [...project.layers].reverse().find((item) => !item.locked && item.visible) ?? project.layers[0]
  const selection: string | undefined =
    top.visible && !top.locked ? top.tiles.find((tile) => tile.assetId === DEFAULT_ASSET)?.id : undefined
  return { project, active: top.id, selection }
}

/** Manage immutable edits independently from selection changes. */
function useDocument(initial: Project): DocumentControls {
  const [history, setHistory] = useState<History<Scene>>(() => ({
    past: [],
    current: initialScene(initial),
    future: [],
  }))
  const { project, active, selection }: Scene = history.current
  const layer: Layer = project.layers.find((entry) => entry.id === active)!
  const selected: Tile | undefined = layer.tiles.find((entry) => entry.id === selection)

  /** Commit the complete gesture as a single undo step. */
  function commit(next: Project, target: string = active, tile?: string): void {
    if (next === project) return
    const nextLayer: Layer = next.layers.find((entry) => entry.id === target)!
    const picked: string | undefined = nextLayer.visible && !nextLayer.locked ? tile : undefined
    setHistory(record(history, { project: next, active: target, selection: picked }))
  }

  /** Select a layer or one of its objects without recording an edit. */
  function select(id: string, tile?: string): void {
    setHistory((state) => ({ ...state, current: { ...state.current, active: id, selection: tile } }))
  }

  /** Restore selection and content together. */
  function step(direction: UndoAction): void {
    setHistory((state) => historyStep(state, direction))
  }

  return {
    project,
    layer,
    selected,
    commit,
    select,
    step,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
  }
}

interface DocumentControls {
  project: Project
  layer: Layer
  selected?: Tile
  canUndo: boolean
  canRedo: boolean
  commit: (next: Project, target?: string, selection?: string) => void
  select: (id: string, selection?: string) => void
  step: (action: UndoAction) => void
}

interface LayerControls {
  updateLayer: (id: string, patch: Partial<Layer>) => void
  addLayer: (copy?: boolean) => void
  removeLayer: () => void
  moveLayer: (id: string, order: Order | number) => void
}

interface TileControls {
  updateTiles: (tiles: Tile[], selection?: string, target?: Layer) => void
  updateTile: (patch: Partial<Tile>) => void
  moveTile: (order: Order) => void
  duplicate: () => void
  removeTile: () => void
}

/** Scope layer management to the currently open document. */
function layerControls({ project, layer, selected, commit }: DocumentControls): LayerControls {
  /** Apply a property change and retain selection if the tile is still editable. */
  function updateLayer(id: string, patch: Partial<Layer>): void {
    commit(changeLayer(project, id, patch), layer.id, selected?.id)
  }

  /** Add a top layer or a copy with distinct identifiers. */
  function addLayer(copy: boolean = false): void {
    const next: Layer = newLayer(copy ? layer.name + " copy" : "Layer " + (project.layers.length + 1))
    if (copy) {
      next.opacity = layer.opacity
      next.tiles = layer.tiles.map((tile) => ({ ...tile, id: crypto.randomUUID() }))
    }
    commit({ ...project, layers: [...project.layers, next] }, next.id)
  }

  /** Keep at least one layer, even for empty documents. */
  function removeLayer(): void {
    const layers: Layer[] = project.layers.filter((entry) => entry.id !== layer.id)
    if (layers.length) commit({ ...project, layers }, layers[layers.length - 1].id)
  }

  /** Reorder layers without changing any tile stack. */
  function moveLayer(id: string, order: Order | number): void {
    const layers: Layer[] = arrange(project.layers, id, order)
    if (layers !== project.layers) commit({ ...project, layers }, id, id === layer.id ? selected?.id : undefined)
  }
  return { updateLayer, addLayer, removeLayer, moveLayer }
}

/** Keep pointer and keyboard tile edits on the same mutation paths. */
function tileControls({ project, layer, selected, commit }: DocumentControls): TileControls {
  /** Apply new placements or mutations to an editable layer. */
  function updateTiles(tiles: Tile[], selection?: string, target: Layer = layer): void {
    commit(editTiles(project, target.id, tiles), target.id, selection)
  }

  /**
   * Change the selected tile without creating an exact duplicate.
   *
   * @param patch New position, rotation or color.
   * @returns Nothing.
   */
  function updateTile(patch: Partial<Tile>): void {
    if (!selected) return
    const next: Tile = { ...selected, ...patch }
    if (hasPlacement(layer.tiles, next)) return
    updateTiles(
      layer.tiles.map((tile: Tile): Tile => (tile === selected ? next : tile)),
      selected.id,
    )
  }

  /** Move just the selected tile within the active layer. */
  function moveTile(order: Order): void {
    if (selected) updateTiles(arrange(layer.tiles, selected.id, order), selected.id)
  }

  /**
   * Duplicate one grid step away if the target has no matching tile.
   *
   * @returns Nothing.
   */
  function duplicate(): void {
    if (!selected) return
    const tile: Tile = { ...selected, x: selected.x + 1, id: crypto.randomUUID() }
    updateTiles(addTiles(layer.tiles, [tile]), tile.id)
  }

  /** Remove a selected placement without changing the library. */
  function removeTile(): void {
    if (selected) updateTiles(layer.tiles.filter((tile) => tile !== selected))
  }
  return { updateTiles, updateTile, moveTile, duplicate, removeTile }
}

/** Combine brush state, document actions and workspace navigation for the panels. */
export function useWorkspace(workspace: Workspace): Editor {
  const doc: DocumentControls = useDocument(workspace.project)
  const tiles: TileControls = tileControls(doc)
  const { project, selected }: DocumentControls = doc
  const assets: Asset[] = useMemo(() => catalog(project.imports), [project.imports])
  const [tool, setTool] = useState<Tool>("select")
  const [brushId, setBrush] = useState<string>(DEFAULT_ASSET)
  const [tubeColor, setTubeColor] = useState<TubeColor>(DEFAULT_TUBE_COLOR)
  const [angle, setAngle] = useState<number>(0)
  const [draftOpacity, setDraftOpacity] = useState<number | null>(null)
  const [grid, setGrid] = useState<boolean>(true)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [panel, setPanel] = useState<Sidebar>(null)
  const [notice, notify] = useState<string>(workspace.notice ?? "")
  const brush: Asset = assets.find((asset) => asset.id === brushId) ?? assets[0]
  const placing: boolean = tool === "stamp" || tool === "paint"
  const subject: Asset = assets.find((asset) => asset.id === selected?.assetId) ?? brush
  const save: SaveControls = useProjectSave(project, workspace)
  useEffect(() => {
    if (!notice) return
    const timeout: number = window.setTimeout(() => notify(""), NOTICE_TIME)
    return () => window.clearTimeout(timeout)
  }, [notice])

  /** Start painting the chosen library asset. */
  function choose(id: string): void {
    setBrush(id)
    setAngle(0)
    setTool(tool === "paint" ? "paint" : "stamp")
    doc.select(doc.layer.id)
    setPanel(null)
  }

  /** Rotate using the kit's matching view, never a planar image transform. */
  function rotate(step: number): void {
    const asset: Asset = placing ? brush : subject
    if (asset.orientations.length < 2) return
    const start: number = placing ? angle : (selected?.rotation ?? angle)
    const rotation: number = (start + step * QUARTER + REVOLUTION) % REVOLUTION
    if (selected && !placing) tiles.updateTile({ rotation })
    else setAngle(rotation)
  }

  return {
    ...doc,
    ...tiles,
    ...layerControls(doc),
    workspace,
    media: workspace.media,
    assets,
    ...save,
    tool,
    setTool,
    brush,
    tubeColor,
    setTubeColor,
    angle,
    placing,
    subject,
    choose,
    rotate,
    draftOpacity,
    setDraftOpacity,
    grid,
    setGrid,
    dialog,
    setDialog,
    panel,
    setPanel,
    notice,
    notify,
  }
}

export interface Editor extends DocumentControls, LayerControls, TileControls, SaveControls {
  media: Media
  assets: Asset[]
  workspace: Workspace
  tool: Tool
  setTool: (tool: Tool) => void
  brush: Asset
  tubeColor: TubeColor
  setTubeColor: (color: TubeColor) => void
  angle: number
  placing: boolean
  subject: Asset
  choose: (id: string) => void
  rotate: (step: number) => void
  draftOpacity: number | null
  setDraftOpacity: (opacity: number | null) => void
  grid: boolean
  setGrid: (enabled: boolean) => void
  dialog: Dialog
  setDialog: (dialog: Dialog) => void
  panel: Sidebar
  setPanel: (side: Sidebar) => void
  notice: string
  notify: (message: string) => void
}
export const Context: ReactContext<Editor | null> = createContext<Editor | null>(null)

/** Read the editor attached to this document. */
export function useEditor(): Editor {
  const editor: Editor | null = useContext(Context)
  if (!editor) throw new Error("Missing editor context.")
  return editor
}
