import assert from "node:assert/strict"
import test from "node:test"
import { faces } from "../tools/tiles/geometry"
import type { Model, Part, Vector } from "../tools/tiles/model"
import { render } from "../tools/tiles/render"
import { robots } from "../tools/tiles/robots"

const HALF_CELL: number = 50
const HEIGHT_LIMIT: number = 115
const CHANNELS: number = 4
const ALPHA: number = CHANNELS - 1
const OPAQUE: number = 255
const LONG_LINK_DROP: number = 30
const QUARTER_TURNS: number[] = [0, 90, 180, 270]
const TITLES: Record<string, string> = {
  "robot-cobot": "Cobot",
  "robot-scara": "SCARA robot",
  "robot-delta": "Delta picker",
  "robot-palletizer": "Palletizer",
  "robot-gantry": "Gantry robot",
  "robot-welder": "Welding robot",
}

/** Require all six distinct machines and test their tessellated surfaces at cell boundaries. */
function footprint(): void {
  assert.equal(robots.length, Object.keys(TITLES).length)
  assert.deepEqual(Object.fromEntries(robots.map(({ id, title }) => [id, title])), TITLES)
  for (const robot of robots) {
    let bottom: number = Infinity
    for (const [x, y, z] of robot.parts.flatMap(faces).flat()) {
      assert.ok(Math.max(Math.abs(x), Math.abs(y)) <= HALF_CELL, robot.id)
      assert.ok(z <= HEIGHT_LIMIT, robot.id)
      bottom = Math.min(bottom, z)
    }
    assert.equal(bottom, 0, robot.id)
  }
}

/** Retrieve an assembly for geometry checks. */
function parts(id: string): Part[] {
  const model: Model | undefined = robots.find((item) => item.id === id)
  assert.ok(model, id)
  return model.parts
}

/** Validate a six-rod delta linkage and four suction cups seated on the lifted carton. */
function tooling(): void {
  const links: Part[] = parts("robot-delta").filter(
    (part) => part.kind === "beam" && part.color === "steel" && part.start[2] - part.end[2] > LONG_LINK_DROP,
  )
  assert.equal(links.length, 6)
  const picker: Part[] = parts("robot-palletizer")
  const carton: Part | undefined = picker.find((part) => part.kind === "box" && part.color === "wood")
  assert.ok(carton?.kind === "box")
  const top: number = carton.center[2] + carton.size[2] / 2
  const contacts: Vector[] = []
  for (const part of picker) {
    if (part.kind === "beam" && part.color === "rubber" && part.start[2] === top) contacts.push(part.start)
  }
  assert.equal(contacts.length, 4)
  assert.equal(new Set(contacts.map((point) => point.join(","))).size, 4)
  for (const point of contacts) {
    for (const axis of [0, 1]) assert.ok(Math.abs(point[axis] - carton.center[axis]) < carton.size[axis] / 2)
  }
}

/** Every view must fit the native canvas and have a unique nonempty silhouette. */
function views(): void {
  const masks: Set<string> = new Set()
  for (const robot of robots) {
    for (const degrees of QUARTER_TURNS) {
      const pixels: Uint8Array = render(robot.parts, degrees)
      const mask: Buffer = Buffer.alloc(pixels.length / CHANNELS)
      for (let i: number = 0; i < mask.length; i++) mask[i] = pixels[i * CHANNELS + ALPHA]
      assert.ok(mask.includes(OPAQUE), robot.id)
      masks.add(mask.toString("base64"))
    }
  }
  assert.equal(masks.size, robots.length * QUARTER_TURNS.length)
}

test("six floor-mounted industrial robots each fit one grid cell", footprint)
test("the delta picker has six rods and all four palletizer cups contact the carton", tooling)
test("industrial robot views fit and are visually distinct at each rotation", views)
