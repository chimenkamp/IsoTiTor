import assert from "node:assert/strict"
import test from "node:test"
import { faces } from "../tools/tiles/geometry"
import { mobile } from "../tools/tiles/mobile"
import type { Model, Part, Vector } from "../tools/tiles/model"

const HALF_CELL: number = 50
const DECK_HEIGHT: number = 21
const HEIGHT_LIMIT: number = 110
const NAMES: Record<string, string> = {
  "amr-pallet": "Pallet AMR",
  "amr-empty": "Empty AMR",
  "amr-shelf": "Shelf AMR",
  "amr-roller": "Roller AMR",
  "agv-forklift": "AGV forklift",
  "agv-tug": "Tow AGV",
  "amr-picker": "Picking AMR",
}

/** Require all seven distinct mobile assemblies. */
function designs(): void {
  assert.deepEqual(Object.fromEntries(mobile.map((item) => [item.id, item.title])), NAMES)
  assert.equal(new Set(mobile.map((item) => JSON.stringify(item.parts))).size, Object.keys(NAMES).length)
}

/** Check the limits of each part, including curved surfaces and extended forks. */
function clearance(): void {
  for (const model of mobile) {
    const points: Vector[] = model.parts.flatMap(faces).flat()
    for (const [x, y, z] of points) {
      assert.ok(Math.max(Math.abs(x), Math.abs(y)) <= HALF_CELL, model.id)
      assert.ok(z >= 0 && z <= HEIGHT_LIMIT, model.id)
    }
    assert.ok(
      points.some((point) => point[2] === 0),
      model.id,
    )
  }
}

/** Count only wheel tyres touching ground and rotating around the transverse Y axis. */
function rolling(part: Part): boolean {
  return (
    part.kind === "beam" && part.color === "rubber" && part.start[1] !== part.end[1] && part.start[2] === part.radius
  )
}

/** Require two pairs of drive wheels and a forward-facing sensor on every robot. */
function motion(): void {
  for (const model of mobile) {
    assert.ok(model.parts.filter(rolling).length >= 4, model.id)
    assert.ok(
      model.parts.some((part) => part.kind === "box" && part.color === "glass" && part.center[0] > 0),
      model.id,
    )
  }
}

/** Check the rollers form a parallel, level, clear transfer surface. */
function transfer(): void {
  const model: Model | undefined = mobile.find((entry) => entry.id === "amr-roller")
  assert.ok(model)
  const rollers: Part[] = model.parts.filter(
    (part) => part.kind === "beam" && part.color === "steel" && part.start[2] > 20,
  )
  assert.ok(rollers.length >= 6)
  const tops: Set<number> = new Set()
  for (const part of rollers) {
    assert.ok(part.kind === "beam")
    assert.equal(part.start[0], part.end[0])
    assert.equal(part.start[2], part.end[2])
    assert.ok(Math.abs(part.start[1] - part.end[1]) >= 40)
    tops.add(part.start[2] + part.radius)
  }
  assert.equal(tops.size, 1)
}

/** Swapping the payload must leave the chassis, lights and lidar in place. */
function interchange(): void {
  const pallet: Model | undefined = mobile.find((entry) => entry.id === "amr-pallet")
  const empty: Model | undefined = mobile.find((entry) => entry.id === "amr-empty")
  assert.ok(pallet && empty)
  assert.deepEqual(empty.parts, pallet.parts.slice(0, empty.parts.length))
  const cargo: Part[] = pallet.parts.slice(empty.parts.length)
  assert.ok(cargo.some((part) => part.color === "wood"))
  assert.ok(
    cargo
      .flatMap(faces)
      .flat()
      .every((point) => point[2] >= DECK_HEIGHT),
  )
  assert.ok(empty.parts.every((part) => part.color !== "wood"))
  assert.ok(empty.parts.some((part) => part.kind === "beam" && part.color === "glass"))
}

test("seven distinct warehouse mobile robots", designs)
test("empty and loaded AMR share the same running gear and lidar", interchange)
test("mobile robot assemblies fit a single cell", clearance)
test("mobile robots sit on their wheels with scanners facing forward", motion)
test("roller AMR has a level transfer surface", transfer)
