import assert from "node:assert/strict"
import test from "node:test"
import manifest from "../isometric-factory-kit/manifest.json"
import { faces } from "../tools/tiles/geometry"
import type { Model, Part } from "../tools/tiles/model"
import { render } from "../tools/tiles/render"
import { roads } from "../tools/tiles/roads"
import { stands } from "../tools/tiles/stands"

const MARKED_LANES: string[] = ["lkw-stand", "lkw-lane", "lkw-guides"]
const HALF_CELL: number = 50
const GUIDE_CLEARANCE: number = 32
const PAINT_THICKNESS: number = 0.5
const ASPHALT: number[] = [71, 89, 106, 255]
const AMBER: number[] = [255, 208, 116, 255]
const ANGLES: number[] = [0, 90, 180, 270]
const [WIDTH]: number[] = manifest.canvas_px
const [CX, CY]: number[] = manifest.projection.ground_anchor_px
const [DX, DY]: number[] = manifest.projection.x_tile_step_px
const CELL: number = 100
const CHANNELS: number = 4

/** Require every named ground design before testing its geometry. */
function parts(id: string): Part[] {
  const model: Model | undefined = stands.find((item) => item.id === id)
  assert.ok(model, id)
  return model.parts
}

/** Ground slabs and all painted and raised detail must fit between neighboring tiles. */
function footprint(): void {
  const asphalt: Model | undefined = roads.find((model) => model.id === "road-asphalt")
  assert.ok(asphalt)
  assert.equal(stands.length, 4)
  for (const id of [...MARKED_LANES, "delivery-zone"]) {
    const model: Part[] = parts(id)
    assert.deepEqual(model[0], asphalt.parts[0])
    for (const [x, y, z] of model.slice(1).flatMap(faces).flat()) {
      assert.ok(Math.max(Math.abs(x), Math.abs(y)) <= HALF_CELL && z >= 0, id)
      if (id === "lkw-guides" && z > PAINT_THICKNESS) assert.ok(Math.abs(x) >= GUIDE_CLEARANCE)
      if (id === "delivery-zone") assert.ok(z <= PAINT_THICKNESS)
    }
  }
}

/** Check full-length markings, head stop and wheel guide geometry on both sides. */
function joins(): void {
  for (const id of MARKED_LANES) {
    const lines: Part[] = parts(id).filter(
      (part) => part.kind === "box" && part.size[1] === CELL && part.color === "ivory",
    )
    assert.equal(lines.length, 2)
    for (const x of [-40, 40]) {
      const line: Part | undefined = lines.find((part) => part.kind === "box" && part.center[0] === x)
      assert.ok(line?.kind === "box")
      assert.deepEqual(line.center, [x, 0, PAINT_THICKNESS / 2])
      assert.deepEqual(line.size, [3, CELL, PAINT_THICKNESS])
    }
  }
  assert.ok(parts("lkw-stand").some((part) => part.kind === "box" && part.center[1] < -35 && part.size[0] >= 77))
  for (const x of [-36, 36]) {
    assert.ok(
      parts("lkw-guides").some(
        (part) => part.kind === "beam" && part.color === "amber" && part.start[0] === x && part.end[0] === x,
      ),
    )
  }
}

/** Probe the flat paint surface in world coordinates after each quarter turn. */
function sample(image: Uint8Array, angle: number, x: number, y: number): number[] {
  const turns: number = angle / 90
  for (let step: number = 0; step < turns; step++) [x, y] = [-y, x]
  const column: number = Math.floor(CX + ((x - y) * DX) / CELL)
  const row: number = Math.floor(CY + ((x + y) * DY - PAINT_THICKNESS * manifest.projection.unit_px) / CELL)
  const offset: number = (row * WIDTH + column) * CHANNELS
  return Array.from(image.slice(offset, offset + CHANNELS))
}

/** Ensure a solid lorry body, clear space and alternating stripes survive rasterization. */
function markings(): void {
  for (const angle of ANGLES) {
    const truck: Uint8Array = render(parts("lkw-stand"), angle)
    const zone: Uint8Array = render(parts("delivery-zone"), angle)
    assert.deepEqual(sample(truck, angle, -12, 0), AMBER)
    assert.deepEqual(sample(truck, angle, 0, 34), ASPHALT)
    for (const x of [-20, 0, 20]) {
      assert.deepEqual(sample(zone, angle, x, x / 2), AMBER)
      assert.deepEqual(sample(zone, angle, x, x / 2 + 8), ASPHALT)
    }
  }
}

test("warehouse bays share the asphalt slab with clear truck footprints", footprint)
test("truck lane markings join across tile edges and align with the guides", joins)
test("the painted truck and diagonal hatching render in all four orientations", markings)
