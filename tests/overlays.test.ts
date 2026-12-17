import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import manifest from "../isometric-factory-kit/manifest.json"
import { readProject } from "../src/project"
import { deliveries } from "../src/routes"
import type { Layer, Project, Tile } from "../src/types"
import { overlays } from "../tools/tiles/overlays"

const SYMBOLS: string[] = [
  "wifi",
  "send",
  "receive",
  "radio",
  "temperature",
  "proximity",
  "cloud",
  "network",
  "pulse",
  "alert",
]
const [WIDTH, HEIGHT]: number[] = manifest.canvas_px
const [ANCHOR_X, ANCHOR_Y]: number[] = manifest.projection.ground_anchor_px
const [STEP_X, STEP_Y]: number[] = manifest.projection.x_tile_step_px
const BADGE_HEIGHT: number = 1.425
const EQUIPMENT_HEIGHT: number = 0.85
const OFFSET: number = 0.17
const BADGE_Y: number = ANCHOR_Y - BADGE_HEIGHT * manifest.projection.unit_px
const MARKER_Y: number = ANCHOR_Y - EQUIPMENT_HEIGHT * manifest.projection.unit_px
const VIEWS: [number, number, number][] = [
  [0, 1, 1],
  [90, -1, 1],
  [180, -1, -1],
  [270, 1, -1],
]
const RGBA: number = 4
const ALPHA: number = 3
const OPAQUE: number = 255
const GLYPH_EXTENT: number = 33
const BRIGHT_CHANNEL: number = 160
const MIN_INK_PIXELS: number = 500
const MARKER_RADIUS: number = 10
const EXAMPLE_FILE: string = "docs/warehouse-overlays.json"
const SOURCE_FILE: string = "docs/smart-iot-warehouse-v2.json"
const ROUTES: number = 4
const TARGETS: Record<string, string> = {
  "overlay-cloud": "server-rack",
  "overlay-wifi": "iot-gateway",
  "overlay-radio": "iot-gateway",
  "overlay-network": "iot-gateway",
  "overlay-send": "iot-gateway",
  "overlay-receive": "amr-picker",
  "overlay-temperature": "lkw-reefer",
  "overlay-proximity": "conveyor-photoeye",
  "overlay-pulse": "iot-dashboard",
  "overlay-alert": "tower-light",
}

/** Require all requested symbols, and reject angles without a native orientation. */
function designs(): void {
  assert.deepEqual(overlays.map((model) => model.id).sort(), SYMBOLS.map((name) => "overlay-" + name).sort())
  for (const model of overlays) {
    assert.ok(model.title.trim())
    assert.throws(() => model.render(45), RangeError)
  }
}

/**
 * Check that the floating pin lands above equipment and leaves the rest of the tile transparent.
 *
 * @param pixels Raw RGBA view.
 */
function placement(pixels: Uint8Array): void {
  assert.equal(pixels.length, WIDTH * HEIGHT * RGBA)
  assert.equal(pixels[(MARKER_Y * WIDTH + ANCHOR_X) * RGBA + ALPHA], OPAQUE)
  assert.ok(pixels.subarray(0, WIDTH * RGBA).every((value) => value === 0))
  const floor: number = (MARKER_Y + MARKER_RADIUS + 1) * WIDTH * RGBA
  assert.ok(pixels.subarray(floor).every((value) => value === 0))
}

/**
 * Isolate the pictogram by its brightness, ignoring the colored trim and any hue differences.
 *
 * @param pixels Native RGBA view.
 * @param cx Horizontal badge center.
 * @param cy Vertical badge center.
 * @returns Binary mask of the light strokes.
 */
function pictogram(pixels: Uint8Array, cx: number, cy: number): string {
  const mask: number[] = []
  for (let y: number = -GLYPH_EXTENT; y <= GLYPH_EXTENT; y++) {
    for (let x: number = -GLYPH_EXTENT; x <= GLYPH_EXTENT; x++) {
      if (Math.hypot(x, y) > GLYPH_EXTENT) continue
      const offset: number = ((cy + y) * WIDTH + cx + x) * RGBA
      assert.equal(pixels[offset + ALPHA], OPAQUE)
      const brightness: number = Math.max(pixels[offset], pixels[offset + 1], pixels[offset + 2])
      mask.push(Number(brightness >= BRIGHT_CHANNEL))
    }
  }
  assert.ok(mask.reduce((total, pixel) => total + pixel, 0) >= MIN_INK_PIXELS)
  return mask.join("")
}

/** Quarter turns should move the label around its leader without turning its symbol upside down. */
function orientations(): void {
  const shapes: Set<string> = new Set()
  for (const model of overlays) {
    const views: Set<string> = new Set()
    for (const [angle, x, y] of VIEWS) {
      const pixels: Uint8Array = model.render(angle)
      placement(pixels)
      const cx: number = ANCHOR_X + x * Math.round(OFFSET * STEP_X)
      const cy: number = BADGE_Y + y * Math.round(OFFSET * STEP_Y)
      views.add(pictogram(pixels, cx, cy))
    }
    assert.equal(views.size, 1, model.id)
    for (const shape of views) shapes.add(shape)
  }
  assert.equal(shapes.size, SYMBOLS.length)
}

test("IoT overlays expose distinct designs and reject unsupported rotations", designs)
test("overlay pins float above a transparent footprint with upright, distinct icons in every view", orientations)

/**
 * Validate that the optional project adds a single independent overlay layer above the warehouse.
 *
 * @returns Nothing.
 */
function example(): void {
  const source: Project = readProject(JSON.parse(readFileSync(SOURCE_FILE, "utf8")))
  const project: Project = readProject(JSON.parse(readFileSync(EXAMPLE_FILE, "utf8")))
  const layer: Layer = project.layers.at(-1)!
  assert.notEqual(project.name, source.name)
  assert.deepEqual(project.layers.slice(0, -1), source.layers)
  assert.equal(layer.name, "IoT overlays")
  assert.ok(layer.visible && !layer.locked && layer.opacity === 1)
  assert.deepEqual(layer.tiles.map((tile) => tile.assetId).sort(), overlays.map((model) => model.id).sort())
  const equipment: Tile[] = source.layers.flatMap((entry) => entry.tiles)
  const cells: Set<string> = new Set(layer.tiles.map((tile) => tile.x + "," + tile.y))
  assert.equal(cells.size, SYMBOLS.length)
  for (const { assetId, x, y } of layer.tiles) {
    assert.ok(
      equipment.some((item) => item.assetId === TARGETS[assetId] && item.x === x && item.y === y),
      assetId,
    )
  }
  assert.equal(deliveries(project).length, ROUTES)
}

test("the overlay example marks ten equipment cells and preserves the four robot routes", example)
