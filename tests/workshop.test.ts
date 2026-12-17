import assert from "node:assert/strict"
import test from "node:test"
import type { Part } from "../tools/tiles/model"
import { workshop } from "../tools/tiles/workshop"

const HALF_CELL: number = 50
const HEIGHT_LIMIT: number = 115
const DESIGNS: string[] = [
  "ppe-lockers",
  "computer-desk",
  "vending-machine",
  "first-aid",
  "canteen-table",
  "tool-chest",
  "sorting-bins",
  "water-cooler",
]

/** Require individually identifiable workshop designs with different geometry. */
function designs(): void {
  assert.deepEqual(workshop.map((model) => model.id).sort(), [...DESIGNS].sort())
  assert.equal(new Set(workshop.map((model) => model.title)).size, DESIGNS.length)
  assert.equal(new Set(workshop.map((model) => JSON.stringify(model.parts))).size, DESIGNS.length)
}

/** Account for cylinder radii perpendicular to the axis of each beam. */
function limits(part: Part, axis: number): [number, number] {
  if (part.kind === "box") {
    const half: number = part.size[axis] / 2
    assert.ok(half > 0)
    return [part.center[axis] - half, part.center[axis] + half]
  }
  const start: number = part.start[axis]
  const end: number = part.end[axis]
  const extension: number = start === end ? part.radius : 0
  return [Math.min(start, end) - extension, Math.max(start, end) + extension]
}

/** Keep all components inside a single floor tile and check that each design stands on the floor. */
function floorContact(): void {
  for (const model of workshop) {
    let bottom: number = Infinity
    for (const part of model.parts) {
      for (const axis of [0, 1]) {
        const [low, high]: [number, number] = limits(part, axis)
        assert.ok(low >= -HALF_CELL && high <= HALF_CELL, model.id)
      }
      const [base, top]: [number, number] = limits(part, 2)
      assert.ok(top <= HEIGHT_LIMIT, model.id)
      bottom = Math.min(bottom, base)
    }
    assert.equal(bottom, 0, model.id)
  }
}

test("eight distinct workshop designs", designs)
test("workshop assets fit a single cell and touch the floor", floorContact)
