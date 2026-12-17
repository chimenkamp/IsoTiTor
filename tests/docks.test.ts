import assert from "node:assert/strict"
import test from "node:test"
import { docks } from "../tools/tiles/docks"
import { faces } from "../tools/tiles/geometry"
import { render } from "../tools/tiles/render"
import type { Model, Part, Vector } from "../tools/tiles/model"
import { catalog, readProject } from "../src/project"
import { warehouseProject } from "../src/warehouse"
import type { Asset, Project, Tile } from "../src/types"

const RAISED: string[] = ["dock-open", "dock-closed"]
const GROUND: string[] = ["delivery-bay", "drive-in-bay"]
const TRUCKS: string[] = ["lkw-curtainsider", "lkw-reefer", "lkw-container", "lkw-flatbed"]
const STANDS: string[] = ["lkw-stand", "lkw-lane", "lkw-guides", "delivery-zone"]
const CELL_EDGE: number = 50
const BED_HEIGHT: number = 24
const CAP_HEIGHT: number = 96
const INSIDE_VIEWS: number[] = [90, 180]
const CARTON_SHADES: number[] = [0x946b4a, 0xb88e62, 0xd9b78b]
const WINDOW_SHADES: number[] = [0x2e5368, 0x407888, 0x78c4c9]
const HEADROOM: Record<string, number> = { "dock-open": 65, "delivery-bay": 49 }
const INSIDE_FACE: number = -50
const EXTERIOR_FACE: number = -42
const CLEAR_HALF_WIDTH: number = 28

/** Leave air above the cargo while keeping both inspection panes visible through the shutter. */
function openings(): void {
  for (const model of docks) {
    const height: number | undefined = HEADROOM[model.id]
    if (height === undefined) continue
    for (const part of model.parts) {
      const points: Vector[] = vertices(part)
      assert.ok(
        points.every(([x]) => x <= -CLEAR_HALF_WIDTH) ||
          points.every(([x]) => x >= CLEAR_HALF_WIDTH) ||
          points.every(([, y]) => y >= EXTERIOR_FACE) ||
          points.every(([, , z]) => z < height) ||
          points.every(([, , z]) => z > height),
        model.id + " opening",
      )
    }
  }
  const shutter: Model | undefined = docks.find((tile) => tile.id === "dock-closed")
  assert.ok(shutter)
  const glass: Part[] = shutter.parts.filter((part) => part.color === "glass")
  assert.equal(glass.length, 2)
  for (const window of glass) {
    const depths: number[] = vertices(window).map(([, y]) => y)
    assert.equal(Math.min(...depths), INSIDE_FACE)
    assert.ok(Math.max(...depths) > EXTERIOR_FACE)
  }
}

/** Check the warehouse side of both live bays and both inspection windows. */
function inside(): void {
  for (const model of docks.filter((tile) => tile.id !== "drive-in-bay")) {
    const shades: number[] = model.id === "dock-closed" ? WINDOW_SHADES : CARTON_SHADES
    for (const angle of INSIDE_VIEWS) {
      const pixels: Uint8Array = render(model.parts, angle)
      const rgba: number = 4
      let area: number = 0
      for (let i: number = 0; i < pixels.length; i += rgba) {
        const rgb: number = (pixels[i] << 16) + (pixels[i + 1] << 8) + pixels[i + 2]
        if (shades.includes(rgb)) area++
      }
      assert.ok(area > 100, model.id + " inside at " + angle)
    }
  }
}

/** Use actual mesh vertices when checking the exterior of a dock, including round parts. */
function vertices(part: Part): Vector[] {
  return faces(part).flat()
}

/** Match the kit's full-width back wall without encroaching on adjacent grid cells. */
function wallFit(): void {
  assert.deepEqual(docks.map((model) => model.id).sort(), [...RAISED, ...GROUND].sort())
  for (const model of docks) {
    const points: Vector[] = model.parts.flatMap(vertices)
    assert.ok(
      points.every(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) <= CELL_EDGE),
      model.id,
    )
    assert.equal(Math.max(...points.map((point) => point[2])), CAP_HEIGHT)
    assert.equal(Math.min(...points.map((point) => point[2])), 0)
    const cap = model.parts.find((part) => part.kind === "box" && part.color === "ivory" && part.size[0] === 100)
    assert.ok(cap && cap.kind === "box")
    assert.deepEqual(cap.center, [0, -46, 94.75])
    assert.deepEqual(cap.size, [100, 8, 2.5])
  }
}

/** At grade the delivery van can drive in. Raised docks meet the bed at the cell center. */
function dockFit(): void {
  for (const model of docks) {
    const lip = model.parts.some(
      (part) =>
        part.kind === "box" &&
        part.size[0] >= 50 &&
        part.center[1] + part.size[1] / 2 === 0 &&
        part.center[2] + part.size[2] / 2 === BED_HEIGHT,
    )
    assert.equal(lip, RAISED.includes(model.id), model.id)
  }
  const drive: Model | undefined = docks.find((model) => model.id === "drive-in-bay")
  assert.ok(drive)
  for (const part of drive.parts) {
    const points: Vector[] = vertices(part)
    assert.ok(
      Math.max(...points.map(([x]) => x)) <= -34 ||
        Math.min(...points.map(([x]) => x)) >= 34 ||
        Math.min(...points.map((point) => point[2])) >= 82,
      "drive-in clearance",
    )
  }
}

/** The sample must put the truck rear at the raised lip and keep all tiles editable. */
function example(): void {
  const scene: Project = warehouseProject(96)
  assert.equal(scene.tileSize, 96)
  assert.equal(scene.imports.length, 0)
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(scene))), scene)
  const tiles: Tile[] = scene.layers.flatMap((layer) => layer.tiles)
  for (const id of [...RAISED, ...GROUND, ...STANDS])
    assert.ok(
      tiles.some((tile) => tile.assetId === id),
      id,
    )
  const dock: Tile = tiles.find((tile) => tile.assetId === "dock-open")!
  assert.ok(
    tiles.some(
      (tile) =>
        TRUCKS.includes(tile.assetId) && tile.x === dock.x && tile.y === dock.y + 1 && tile.rotation === dock.rotation,
    ),
  )
  const designs: Asset[] = catalog([]).filter((asset) => asset.category === "freight")
  assert.deepEqual(designs.map((asset) => asset.id).sort(), [...RAISED, ...GROUND, ...TRUCKS, ...STANDS].sort())
}

test("all four loading bays match the existing warehouse wall", wallFit)
test("the indoor views show cargo or shutter glazing", inside)
test("open bays retain headroom above cartons and glazing spans both shutter faces", openings)
test("raised truck beds and clear drive-in openings use different thresholds", dockFit)
test("the editable warehouse project seats a truck at its dock", example)
