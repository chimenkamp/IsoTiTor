import assert from "node:assert/strict"
import test from "node:test"
import { faces } from "../tools/tiles/geometry"
import { garden } from "../tools/tiles/garden"
import { taper, type Model, type Part, type Vector } from "../tools/tiles/model"
import { park } from "../tools/tiles/park"
import { paths } from "../tools/tiles/paths"
import { terrain } from "../tools/tiles/terrain"
import { trees } from "../tools/tiles/trees"

const CELL: number = 100
const EDGE: number = CELL / 2
const TOLERANCE: number = 1e-8
const ORIGIN: Vector = [0, 0, 0]
const TIP: Vector = [0, 0, 10]

/**
 * Reject inverted or invalid tapered solids while allowing a pointed crown.
 *
 * @returns Nothing.
 */
function tapers(): void {
  assert.throws(() => taper("green", TIP, ORIGIN, 5, 1), RangeError)
  assert.throws(() => taper("green", ORIGIN, TIP, 0, 1), RangeError)
  assert.throws(() => taper("green", ORIGIN, TIP, 5, -1), RangeError)
  assert.throws(() => taper("green", ORIGIN, TIP, NaN, 1), RangeError)
  const cone: Vector[][] = faces(taper("green", ORIGIN, TIP, 5, 0))
  assert.ok(cone.some((face) => face.every((point) => point[2] === 0)))
  assert.ok(cone.some((face) => face.some((point) => point[2] === TIP[2])))
  for (const face of cone) assert.equal(new Set(face.map(String)).size, face.length)
}

/**
 * Require a full cell of level ground under every terrain detail.
 *
 * @returns Nothing.
 */
function surfaces(): void {
  for (const model of terrain) {
    const slab: Part = model.parts[0]
    assert.ok(slab.kind === "box")
    assert.deepEqual(slab.size.slice(0, 2), [CELL, CELL])
    assert.deepEqual(slab.center, [0, 0, -slab.size[2] / 2])
  }
}

/**
 * Check every modeled vertex and the ground contact of each independent overlay.
 *
 * @returns Nothing.
 */
function footprint(): void {
  const overlays: Model[] = [...trees, ...garden, ...paths, ...park]
  for (const model of [...terrain, ...overlays]) {
    const vertices: Vector[] = model.parts.flatMap(faces).flat()
    for (const [x, y, z] of vertices) {
      assert.ok(Math.max(Math.abs(x), Math.abs(y)) <= EDGE + TOLERANCE, model.id)
      assert.ok(Number.isFinite(z), model.id)
    }
    if (overlays.includes(model)) {
      const lowest: number = Math.min(...vertices.map((point) => point[2]))
      assert.ok(Math.abs(lowest) < TOLERANCE, model.id + " base at " + lowest)
      assert.ok(!model.parts.some((part) => part.kind === "box" && part.size[0] === CELL && part.size[1] === CELL))
    }
  }
}

test("faceted models accept pointed tops and reject invalid tapers", tapers)
test("terrain fills a cell at the kit ground level", surfaces)
test("outdoor scenery stays inside one cell and stands on the surface", footprint)
