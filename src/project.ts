import manifest from "../isometric-factory-kit/manifest.json"
import layout from "../isometric-factory-kit/examples/factory-layout.json"
import expansion from "./expansion.json"
import { APP_NAME, ASSET_ROOT } from "./deployment"
import { TUBE_COLORS, TUBE_IDS } from "./tubes"
import type { Asset, ImportedAsset, Layer, Project, Tile } from "./types"

export const CATEGORIES: Record<string, string> = {
  all: "All categories",
  conveyors: "Conveyors",
  machines: "Machines",
  logistics: "Logistics",
  cartons: "Boxes & cartons",
  infrastructure: "Infrastructure",
  terrain: "Terrain",
  trees: "Trees",
  garden: "Garden",
  paths: "Paths",
  park: "Park",
  freight: "Trucks & bays",
  robots: "Industrial robots",
  mobile: "Logistics robots",
  iot: "Warehouse IoT",
  overlays: "IoT overlays",
  buildings: "Buildings",
  utilities: "Utilities",
  workshop: "Workshop",
  yard: "Yard",
  roads: "Roads",
  tubes: "Flow tubes",
  imports: "Imported",
}
const KIT_BASE: string = ASSET_ROOT + "isometric-factory-kit/"
const EXPANSION_BASE: string = ASSET_ROOT + "tiles/"
const DEFAULT_WIDTH: number = 128
export const MIN_WIDTH: number = 16
export const MAX_WIDTH: number = 2048
export const DEFAULT_ASSET: string = "forklift"
export const KIT: Asset[] = manifest.assets.map(({ id, title, category, orientations }) => ({
  id,
  title,
  category,
  orientations: orientations.map(({ degrees, png }) => ({ degrees, png: KIT_BASE + png })),
}))

const BUILT_INS: Asset[] = [
  ...KIT,
  ...expansion.map((entry) => ({
    ...entry,
    orientations: KIT[0].orientations.map(({ degrees }) => ({
      degrees,
      png: EXPANSION_BASE + entry.id + "--r" + String(degrees).padStart(3, "0") + ".png",
    })),
  })),
]

/** Present project-local images and factory designs through the same library. */
export function catalog(imports: ImportedAsset[]): Asset[] {
  return [
    ...BUILT_INS,
    ...imports.map(({ id, title, dataUrl }) => ({
      id,
      title,
      category: "imports",
      orientations: [{ degrees: 0, png: dataUrl }],
    })),
  ]
}

/** Create a visible and editable layer. */
export function newLayer(name: string): Layer {
  return { id: crypto.randomUUID(), name, visible: true, locked: false, opacity: 1, tiles: [] }
}

/** Retain the user's preferred ground width between projects. */
export function blankProject(tileSize: number): Project {
  return { name: "Untitled", tileSize, imports: [], layers: [newLayer("Layer 1")] }
}

/** Separate floors and walls from the example's production line and freestanding objects. */
function exampleLayer(asset: string, category: string): string {
  if (asset.startsWith("floor-")) return "Floor"
  if (asset.endsWith("-wall")) return "Walls"
  if (category === "conveyors") return "Conveyors"
  return "Equipment"
}

/** Convert the supplied factory layout to individually editable tiles. */
export function exampleProject(tileSize: number = DEFAULT_WIDTH): Project {
  const layers: Layer[] = ["Floor", "Walls", "Conveyors", "Equipment"].map(newLayer)
  for (const cell of layout.placements) {
    const asset: Asset = KIT.find((item) => item.id === cell.asset)!
    const name: string = exampleLayer(cell.asset, asset.category)
    const layer: Layer = layers.find((item) => item.name === name)!
    layer.tiles.push({
      id: crypto.randomUUID(),
      assetId: asset.id,
      x: cell.grid_x,
      y: cell.grid_y,
      rotation: cell.orientation_degrees,
    })
  }
  return { name: "Factory Floor", tileSize, imports: [], layers }
}

/** Require a non-empty label or identifier from a project file. */
function validText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

/** Block duplicate identifiers that would cause edits to target multiple objects. */
function register(ids: Set<string>, id: string): void {
  if (!validText(id) || ids.has(id)) throw new Error("Missing or repeated identifier in project.")
  ids.add(id)
}

/** Verify imported images before decoding them. */
function validateImports(imports: ImportedAsset[]): void {
  const ids: Set<string> = new Set(BUILT_INS.map((asset) => asset.id))
  for (const asset of imports) {
    register(ids, asset?.id)
    if (!validText(asset.title) || !validText(asset.dataUrl) || !asset.dataUrl.startsWith("data:image/png;base64,")) {
      throw new Error("Invalid embedded tile image.")
    }
  }
}

/** Reject layers with malformed controls or unrenderable placements. */
function validateLayer(layer: Layer, ids: Set<string>, assets: Map<string, Asset>): void {
  register(ids, layer?.id)
  if (
    !validText(layer.name) ||
    typeof layer.visible !== "boolean" ||
    typeof layer.locked !== "boolean" ||
    !Number.isFinite(layer.opacity) ||
    layer.opacity < 0 ||
    layer.opacity > 1 ||
    !Array.isArray(layer.tiles)
  ) {
    throw new Error("Invalid layer settings.")
  }
  for (const tile of layer.tiles as Tile[]) {
    register(ids, tile?.id)
    if (
      tile.tubeColor !== undefined &&
      (!TUBE_IDS.has(tile.assetId) || typeof tile.tubeColor !== "string" || !Object.hasOwn(TUBE_COLORS, tile.tubeColor))
    ) {
      throw new Error("Invalid tube color in project.")
    }
    if (
      !Number.isSafeInteger(tile.x) ||
      !Number.isSafeInteger(tile.y) ||
      !assets.get(tile.assetId)?.orientations.some((view) => view.degrees === tile.rotation)
    ) {
      throw new Error("Unknown tile, orientation or position in project.")
    }
  }
}

/** Validate a local save or uploaded project without changing the open document. */
export function readProject(value: unknown): Project {
  const project: Project = value as Project
  if (
    !validText(project?.name) ||
    !Array.isArray(project.layers) ||
    !project.layers.length ||
    !Array.isArray(project.imports) ||
    !Number.isInteger(project.tileSize) ||
    project.tileSize < MIN_WIDTH ||
    project.tileSize > MAX_WIDTH
  ) {
    throw new Error(`This file is not a valid ${APP_NAME} project.`)
  }
  validateImports(project.imports)
  const assets: Map<string, Asset> = new Map(catalog(project.imports).map((asset) => [asset.id, asset]))
  const ids: Set<string> = new Set()
  for (const layer of project.layers) validateLayer(layer, ids, assets)
  return project
}
