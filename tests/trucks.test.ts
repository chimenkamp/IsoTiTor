import assert from "node:assert/strict"
import test from "node:test"
import { faces } from "../tools/tiles/geometry"
import type { Model, Part, Vector } from "../tools/tiles/model"
import { trucks } from "../tools/tiles/trucks"

const REAR: number = -100
const PLATFORM: number = 24
const HALF_LANE: number = 35
const MAX_FRONT: number = 103
const MAX_HEIGHT: number = 81
const ARTICULATED: string[] = ["lkw-curtainsider", "lkw-container"]
const RIGID: string[] = ["lkw-reefer", "lkw-flatbed"]

/** Verify the loading bed reaches the adjacent bay at the same elevation. */
function docking(): void {
  const expected: string[] = [...ARTICULATED, ...RIGID]
  assert.deepEqual(trucks.map((model) => model.id).sort(), expected.sort())
  for (const model of trucks) {
    const deck: Part | undefined = model.parts.find(
      (part) =>
        part.kind === "box" &&
        part.center[1] - part.size[1] / 2 === REAR &&
        part.center[2] + part.size[2] / 2 === PLATFORM,
    )
    assert.ok(deck && deck.kind === "box", model.id)
    assert.equal(deck.center[0], 0)
    assert.ok(deck.size[0] >= 52 && deck.size[0] <= 56)
  }
}

/** Check the actual tessellated geometry, including the mirror tips, wheels and cargo. */
function clearance(): void {
  for (const model of trucks) {
    const vertices: Vector[] = model.parts.flatMap(faces).flat()
    for (const [x, y, z] of vertices) {
      assert.ok(Math.abs(x) <= HALF_LANE, model.id)
      assert.ok(y >= REAR && y <= MAX_FRONT, model.id)
      assert.ok(z >= 0 && z <= MAX_HEIGHT, model.id)
    }
    assert.ok(
      vertices.some((point) => point[2] === 0),
      model.id,
    )
    assert.ok(
      model.parts.some((part) => part.kind === "box" && part.color === "glass" && part.center[1] > 0),
      model.id,
    )
  }
}

/** Count only opposing tyre pairs that touch the ground. */
function axles(model: Model): number[] {
  const tyres: Map<number, number> = new Map()
  for (const part of model.parts) {
    if (part.kind !== "beam" || part.color !== "rubber" || part.start[2] !== part.radius) continue
    const y: number = part.start[1]
    tyres.set(y, (tyres.get(y) ?? 0) + 1)
  }
  for (const count of tyres.values()) assert.equal(count, 2, model.id)
  return [...tyres.keys()]
}

/** Separate the semi-trailer running gear from the tractor's two axles. */
function runningGear(): void {
  for (const model of trucks) {
    const positions: number[] = axles(model)
    if (ARTICULATED.includes(model.id)) {
      assert.equal(positions.filter((y) => y < 0).length, 3)
      assert.equal(positions.filter((y) => y > 0).length, 2)
    } else assert.ok(positions.length >= 2)
  }
}

test("all four LKW decks meet a raised warehouse bay", docking)
test("truck geometry clears the guides and meets the floor", clearance)
test("articulated trucks have a three-axle trailer and a two-axle tractor", runningGear)
