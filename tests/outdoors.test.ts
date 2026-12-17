import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { decode } from "fast-png"
import manifest from "../isometric-factory-kit/manifest.json"
import { matchesAsset } from "../src/assetSearch"
import { catalog, CATEGORIES, readProject } from "../src/project"
import type { Asset, Project } from "../src/types"

const GROUPS: Record<string, string[]> = {
  terrain: ["terrain-grass", "terrain-meadow", "terrain-earth", "terrain-gravel", "terrain-sand", "terrain-water"],
  trees: ["tree-oak", "tree-pine", "tree-birch", "tree-cherry", "tree-maple", "tree-cypress"],
  garden: ["garden-shrubs", "garden-hedge", "garden-flowers", "garden-rocks", "garden-reeds", "garden-lilies"],
  paths: ["path-straight", "path-corner", "path-tee", "path-cross", "path-stones", "path-bridge"],
  park: ["park-bench", "park-picnic", "park-lantern", "park-fence", "park-sign", "park-fountain"],
}
const ANGLES: number[] = [0, 90, 180, 270]
const PORTS: Record<string, number[]> = {
  "path-straight": [0, 180],
  "path-corner": [0, 90],
  "path-tee": [0, 90, 180],
  "path-cross": ANGLES,
}
const [CX, CY]: number[] = manifest.projection.ground_anchor_px
const [DX, DY]: number[] = manifest.projection.x_tile_step_px
const PROBE_DISTANCE: number = 0.44
const ALPHA_CHANNEL: number = 3
const OPAQUE: number = 255
const FULL_TURN: number = 360
const HALF_TURN: number = FULL_TURN / 2
const PARK_FILE: string = "docs/meadow-park.json"
type Png = ReturnType<typeof decode>

/**
 * Verify every outdoor tile has its own design and four published views.
 *
 * @returns Nothing.
 */
function designs(): void {
  const previews: Set<string> = new Set()
  for (const [category, ids] of Object.entries(GROUPS)) {
    assert.ok(CATEGORIES[category], category)
    const assets: Asset[] = catalog([]).filter((asset) => asset.category === category)
    assert.deepEqual(assets.map((asset) => asset.id).sort(), [...ids].sort())
    for (const asset of assets) {
      assert.deepEqual(
        asset.orientations.map((view) => view.degrees),
        ANGLES,
      )
      for (const view of asset.orientations) {
        const png: Buffer = readFileSync("public" + view.png)
        if (view.degrees === 0) previews.add(png.toString("base64"))
      }
    }
  }
  assert.equal(previews.size, Object.values(GROUPS).flat().length)
}

/**
 * Find built-in designs through the same filter as the library.
 *
 * @param query Library search text.
 * @returns Matching identifiers in catalog order.
 */
function search(query: string): string[] {
  return catalog([])
    .filter((asset) => matchesAsset(asset, query))
    .map((asset) => asset.id)
}

/**
 * Check outdoor searches, including mixed terms and unrelated categories.
 *
 * @returns Nothing.
 */
function discovery(): void {
  for (const term of ["outside", "OUTDOOR"]) assert.deepEqual(search(term), Object.values(GROUPS).flat())
  assert.deepEqual(search("trees"), GROUPS.trees)
  assert.deepEqual(search("outside grass"), ["terrain-grass", "terrain-meadow"])
  assert.deepEqual(search("cherry tree"), ["tree-cherry"])
  assert.deepEqual(search("outside forklift"), [])
}

/**
 * Sample the path centerline just inside a cell boundary.
 *
 * @param png Published sprite.
 * @param heading Direction from the ground anchor in degrees.
 * @returns Alpha at the probe position.
 */
function edgeAlpha(png: Png, heading: number): number {
  const radians: number = (heading * Math.PI) / HALF_TURN
  const x: number = Math.cos(radians) * PROBE_DISTANCE
  const y: number = Math.sin(radians) * PROBE_DISTANCE
  const column: number = Math.round(CX + (x - y) * DX)
  const row: number = Math.round(CY + (x + y) * DY)
  return png.data[(row * png.width + column) * png.channels + ALPHA_CHANNEL]
}

/**
 * Check open and closed edges of each path piece after rotation.
 *
 * @returns Nothing.
 */
function connections(): void {
  for (const [id, exits] of Object.entries(PORTS)) {
    const design: Asset | undefined = catalog([]).find((asset) => asset.id === id)
    assert.ok(design, id)
    for (const view of design.orientations) {
      const png: Png = decode(readFileSync("public" + view.png))
      for (const heading of ANGLES) {
        const connected: boolean = exits.includes((heading - view.degrees + FULL_TURN) % FULL_TURN)
        assert.equal(edgeAlpha(png, heading), connected ? OPAQUE : 0, view.png + " at " + heading)
      }
    }
  }
}

/**
 * Load the example through the project validator and inspect its native placements.
 *
 * @returns Nothing.
 */
function parkExample(): void {
  const scene: Project = readProject(JSON.parse(readFileSync(PARK_FILE, "utf8")))
  const ids: Set<string> = new Set(scene.layers.flatMap((layer) => layer.tiles.map((tile) => tile.assetId)))
  assert.deepEqual(ids, new Set(Object.values(GROUPS).flat()))
  assert.deepEqual(scene.imports, [])
}

test("five outdoor categories contain 30 distinct designs with native views", designs)
test("outdoor searches find grass and tree species without unrelated equipment", discovery)
test("rotated paving reaches only the edges selected by the path brush", connections)
test("Meadow Park uses every outdoor design without embedded images", parkExample)
