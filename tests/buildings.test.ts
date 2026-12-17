import assert from "node:assert/strict"
import test from "node:test"
import { buildings } from "../tools/tiles/buildings"
import type { Model, Part } from "../tools/tiles/model"

const TILE_EDGE: number = 100
const HALF_EDGE: number = TILE_EDGE / 2
const TOLERANCE: number = 1e-8
const WALL_IDS: string[] = ["loading-shutter", "personnel-door", "exhaust-wall", "service-ladder"]

/** Require a specific tile rather than testing only a total count. */
function parts(id: string): Part[] {
  const tile: Model | undefined = buildings.find((entry) => entry.id === id)
  assert.ok(tile, id)
  return tile.parts
}

/** Include the radius projected perpendicular to each cylindrical beam. */
function extent(part: Part, axis: 0 | 1 | 2): [number, number] {
  if (part.kind === "box") {
    const half: number = part.size[axis] / 2
    return [part.center[axis] - half, part.center[axis] + half]
  }
  const length: number = Math.hypot(...part.end.map((n, i) => n - part.start[i]))
  const from: number = part.start[axis]
  const to: number = part.end[axis]
  const radius: number = part.radius * Math.sqrt(Math.max(0, 1 - ((to - from) / length) ** 2))
  return [Math.min(from, to) - radius, Math.max(from, to) + radius]
}

/** Keep all structural parts inside a cell and seat each assembly on the floor. */
function footprint(): void {
  assert.equal(new Set(buildings.map((item) => item.id)).size, 8)
  for (const tile of buildings) {
    for (const axis of [0, 1] as const) {
      for (const part of tile.parts) {
        const [low, high]: [number, number] = extent(part, axis)
        assert.ok(low >= -HALF_EDGE - TOLERANCE && high <= HALF_EDGE + TOLERANCE, tile.id)
      }
    }
    const lowest: number = Math.min(...tile.parts.map((part) => extent(part, 2)[0]))
    assert.ok(Math.abs(lowest) < TOLERANCE, tile.id)
  }
}

/** Match the kit's solid wall width, position and 96-unit cap elevation. */
function wallFit(): void {
  for (const id of WALL_IDS) {
    const cap: Part | undefined = parts(id).find(
      (part) => part.kind === "box" && part.color === "ivory" && part.size[0] === TILE_EDGE,
    )
    assert.ok(cap, id)
    assert.deepEqual(extent(cap, 0), [-50, 50])
    assert.deepEqual(extent(cap, 1), [-50, -42])
    assert.deepEqual(extent(cap, 2), [93.5, 96])
  }
}

/** A stair flight and the next walkway must share their deck and guardrail heights. */
function deckFit(): void {
  const flight: Part[] = parts("steel-stairs")
  const bridge: Part[] = parts("catwalk")
  const step: Part | undefined = flight.find(
    (p) => p.kind === "box" && p.color === "steel" && extent(p, 0)[0] === -HALF_EDGE,
  )
  const deck: Part | undefined = bridge.find((p) => p.kind === "box" && p.color === "steel" && p.size[0] === TILE_EDGE)
  assert.ok(step && deck)
  assert.equal(extent(step, 2)[1], extent(deck, 2)[1])
  assert.deepEqual(extent(step, 1), extent(deck, 1))
  const rails: Part[] = bridge.filter((p) => p.kind === "beam" && p.start[0] === -HALF_EDGE && p.end[0] === HALF_EDGE)
  assert.ok(rails.length >= 2)
  for (const rail of rails) {
    assert.ok(rail.kind === "beam")
    assert.ok(flight.some((p) => p.kind === "beam" && p.start.every((n, i) => n === rail.start[i])))
  }
}

test("eight building models fit within one grid cell each", footprint)
test("new wall sections line up with the supplied kit", wallFit)
test("industrial stairs meet a modular catwalk", deckFit)
