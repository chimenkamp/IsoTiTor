import assert from "node:assert/strict"
import test from "node:test"
import { cartons } from "../tools/tiles/cartons"
import { faces } from "../tools/tiles/geometry"
import type { Part } from "../tools/tiles/model"
import { render } from "../tools/tiles/render"

type Prism = Extract<Part, { kind: "box" }>
const HALF_CELL: number = 50
const QUARTER_TURNS: number[] = [0, 90, 180, 270]
const RGBA_CHANNELS: number = 4
const OPAQUE: number = 255
const DESIGNS: string[] = ["cartons-loose", "cartons-stack", "cartons-tall"]

/** Verify the searchable names, increasing heights, and single-cell footprints. */
function designs(): void {
  assert.deepEqual(
    cartons.map(({ id }) => id),
    DESIGNS,
  )
  let previousHeight: number = 0
  for (const model of cartons) {
    assert.match(model.title, /\bboxes\b/i)
    let height: number = 0
    for (const [x, y, z] of model.parts.flatMap(faces).flat()) {
      assert.ok(Math.max(Math.abs(x), Math.abs(y)) <= HALF_CELL && z >= 0, model.id)
      height = Math.max(height, z)
    }
    assert.ok(height > previousHeight, model.id)
    previousHeight = height
  }
}

/** Require the full footprint of an elevated carton to rest on a lower lid. */
function supports(lower: Prism, upper: Prism): boolean {
  if (lower.center[2] + lower.size[2] / 2 !== upper.center[2] - upper.size[2] / 2) return false
  return [0, 1].every(
    (axis) => Math.abs(upper.center[axis] - lower.center[axis]) + upper.size[axis] / 2 <= lower.size[axis] / 2,
  )
}

/** Two parcels can touch at the lid, but their interiors must never overlap. */
function separate(a: Prism, b: Prism): boolean {
  return a.center.some((value, axis) => Math.abs(value - b.center[axis]) >= (a.size[axis] + b.size[axis]) / 2)
}

/** Match a folded strip of tape to the entire length of a carton lid. */
function seals(part: Part, body: Prism): boolean {
  if (part.kind !== "box" || (part.color !== "amber" && part.color !== "ivory")) return false
  const top: number = body.center[2] + body.size[2] / 2
  const span: number = Math.max(body.size[0], body.size[1])
  return (
    part.center[0] === body.center[0] &&
    part.center[1] === body.center[1] &&
    part.center[2] < top &&
    part.center[2] + part.size[2] / 2 > top &&
    Math.max(part.size[0], part.size[1]) > span
  )
}

/** Reject pallets, floating parcels and cartons whose interiors intersect. */
function stacking(): void {
  for (const model of cartons) {
    const bodies: Prism[] = model.parts.filter((part): part is Prism => part.kind === "box" && part.color === "wood")
    const grounded: Prism[] = bodies.filter((body) => body.center[2] === body.size[2] / 2)
    assert.ok(grounded.length > 1, model.id)
    assert.equal(bodies.length === grounded.length, model.id === "cartons-loose")
    for (const body of bodies) {
      assert.ok(grounded.includes(body) || bodies.some((base) => supports(base, body)), model.id)
      assert.ok(
        bodies.every((other) => body === other || separate(body, other)),
        model.id,
      )
      assert.ok(
        model.parts.some((part) => seals(part, body)),
        model.id,
      )
    }
    assert.ok(
      model.parts.some((part) => part.color === "white"),
      model.id,
    )
  }
}

/** Render every rotation to check for clipping, empty art and duplicate silhouettes. */
function views(): void {
  const masks: Set<string> = new Set()
  for (const model of cartons) {
    for (const degrees of QUARTER_TURNS) {
      const pixels: Uint8Array = render(model.parts, degrees)
      const mask: Uint8Array = pixels.filter((_, offset) => offset % RGBA_CHANNELS === RGBA_CHANNELS - 1)
      assert.ok(mask.includes(OPAQUE), model.id)
      masks.add(Buffer.from(mask).toString("base64"))
    }
  }
  assert.equal(masks.size, cartons.length * QUARTER_TURNS.length)
}

test("loose, stacked and tall boxes occupy one cell at distinct heights", designs)
test("sealed boxes stand on the floor or on another box without a pallet", stacking)
test("all twelve box views have distinct visible silhouettes", views)
