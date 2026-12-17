import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { decode } from "fast-png"
import manifest from "../isometric-factory-kit/manifest.json"
import { paint } from "../src/edit"
import { blankProject, catalog, CATEGORIES, readProject } from "../src/project"
import type { Asset, Point, Project, Tile } from "../src/types"
import { render } from "../tools/tiles/render"
import type { Model } from "../tools/tiles/model"
import { tubes } from "../tools/tiles/tubes"

const PORTS: Record<string, number[]> = {
  "tube-straight": [0, 180],
  "tube-corner": [0, 90],
  "tube-tee": [0, 90, 180],
  "tube-cross": [0, 90, 180, 270],
  "tube-arrow": [0, 180],
  "tube-end": [180],
}
const DIRECTIONS: [number, number, number][] = [
  [0, 1, 0],
  [90, 0, 1],
  [180, -1, 0],
  [270, 0, -1],
]
const PORT_DISTANCE: number = 0.38
const CENTER_HEIGHT: number = 0.08
const [ORIGIN_X, ORIGIN_Y]: number[] = manifest.projection.ground_anchor_px
const [X_STEP, Y_STEP]: number[] = manifest.projection.x_tile_step_px
const UNIT: number = manifest.projection.unit_px
const PATH: Point[] = [
  { x: 0, y: 0 },
  { x: 2, y: 0 },
  { x: 2, y: -1 },
]

/** Sample the PNG at the centerline near each boundary to verify the physical ports. */
function ports(id: string, view: Asset["orientations"][number]): void {
  const image: ReturnType<typeof decode> = decode(readFileSync("public" + view.png))
  for (const [heading, dx, dy] of DIRECTIONS) {
    const column: number = Math.round(ORIGIN_X + (dx - dy) * PORT_DISTANCE * X_STEP)
    const row: number = Math.round(ORIGIN_Y + (dx + dy) * PORT_DISTANCE * Y_STEP - CENTER_HEIGHT * UNIT)
    const alpha: number = image.data[(image.width * row + column) * 4 + 3]
    const connected: boolean = PORTS[id].includes((heading + 360 - view.degrees) % 360)
    assert.equal(alpha, connected ? 255 : 0, view.png + " at " + heading)
  }
}

/** Every tube is a single searchable library entry with four native views. */
function library(): void {
  const designs: Asset[] = catalog([]).filter((entry) => entry.category === "tubes")
  assert.equal(CATEGORIES.tubes, "Flow tubes")
  assert.deepEqual(designs.map((asset) => asset.id).sort(), Object.keys(PORTS).sort())
  for (const asset of designs) {
    assert.match(asset.title, /tube/i)
    assert.deepEqual(
      asset.orientations.map((view) => view.degrees),
      [0, 90, 180, 270],
    )
    for (const view of asset.orientations) ports(asset.id, view)
  }
}

/** Plain and arrowed paths turn automatically, retaining their color and direction. */
function route(): void {
  for (const shape of ["tube-straight", "tube-arrow"]) {
    const tiles: Tile[] = paint(PATH, shape, 180, "red")
    assert.deepEqual(
      tiles.map((tile) => tile.assetId),
      [shape, shape, "tube-corner", shape],
    )
    assert.deepEqual(
      tiles.map((tile) => tile.rotation),
      [0, 0, 180, 270],
    )
    assert.ok(tiles.every((tile) => tile.tubeColor === "red"))
  }
  assert.equal(paint(PATH, "forklift", 0, "red")[0].tubeColor, undefined)
  assert.equal(paint([PATH[0]], "tube-end", 270, "green")[0].tubeColor, "green")
}

/** Preserve mixed colors in JSON and reject broken color or shape references. */
function colors(): void {
  const project: Project = blankProject(128)
  const tiles: Tile[] = paint(PATH, "tube-straight", 0, "purple")
  tiles[0].tubeColor = "blue"
  project.layers[0].tiles = tiles
  const json: string = JSON.stringify(project)
  assert.deepEqual(readProject(JSON.parse(json)), project)
  assert.throws(() => readProject(JSON.parse(json.replace("purple", "unknown"))), /color/i)
  assert.throws(() => readProject(JSON.parse(json.replace("purple", "toString"))), /color/i)
  assert.throws(() => readProject(JSON.parse(json.replace("tube-straight", "forklift"))), /color/i)
}

/** The directional marker needs an unbroken triangular top above the shaft. */
function arrowhead(): void {
  const arrow: Model | undefined = tubes.find((model) => model.id === "tube-arrow")
  assert.ok(arrow)
  const image: Uint8Array = render(arrow.parts, 0)
  const top: number = 0.17
  for (const y of [-0.12, 0, 0.12]) {
    const column: number = Math.round(ORIGIN_X - X_STEP * y)
    const row: number = Math.round(ORIGIN_Y + Y_STEP * y - UNIT * top)
    const offset: number = (row * manifest.canvas_px[0] + column) * 4
    assert.deepEqual(image.slice(offset, offset + 4), new Uint8Array([42, 186, 255, 255]))
  }
}

test("all six flow tubes are indexed and shipped at four rotations", library)
test("colored tube strokes follow snapped headings", route)
test("tube colors survive a project round trip with validation", colors)
test("tube arrow has a solid directional marker", arrowhead)
