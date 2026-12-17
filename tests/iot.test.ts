import assert from "node:assert/strict"
import test from "node:test"
import { faces } from "../tools/tiles/geometry"
import { iot } from "../tools/tiles/iot"
import type { Material, Model, Part, Vector } from "../tools/tiles/model"
import { render } from "../tools/tiles/render"

const HALF_CELL: number = 50
const HEIGHT_LIMIT: number = 110
const CHART_COLORS: Material[] = ["teal", "amber", "green"]
const ORIENTATIONS: number[] = [0, 90, 180, 270]
const RGBA: number = 4
const MIN_LED_PIXELS: number = 36
const LED_FACES: Set<number> = new Set([0x16658c, 0x208cbd, 0x2abaff])
type Prism = Extract<Part, { kind: "box" }>

/** Require each freestanding device to sit inside one tile and touch the floor. */
function clearance(): void {
  assert.equal(iot.length, 4)
  for (const model of iot) {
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

/** Require two raised aerials and separately colored status indicators. */
function gateway(): void {
  const device: Model | undefined = iot.find((entry) => entry.id === "iot-gateway")
  assert.ok(device)
  const antennas: Part[] = device.parts.filter((part) => part.kind === "beam" && part.end[2] - part.start[2] >= 25)
  assert.equal(antennas.length, 2)
  for (const color of ["green", "amber"]) assert.ok(device.parts.some((part) => part.color === color))
}

/** Check there is a readable chart on either side of the display. */
function dashboard(): void {
  const device: Model | undefined = iot.find((entry) => entry.id === "iot-dashboard")
  assert.ok(device)
  for (const side of [-1, 1]) {
    const panel: Part[] = device.parts.filter((part) => part.kind === "box" && part.center[1] * side > 0)
    for (const color of CHART_COLORS) assert.ok(panel.some((part) => part.color === color))
  }
}

/** Count visible cyan indicators after depth sorting so hidden lamps cannot satisfy the check. */
function litPixels(pixels: Uint8Array): number {
  let count: number = 0
  for (let offset: number = 0; offset < pixels.length; offset += RGBA) {
    if (pixels[offset + 3] !== 255) continue
    const rgb: number = (pixels[offset] << 16) | (pixels[offset + 1] << 8) | pixels[offset + 2]
    if (LED_FACES.has(rgb)) count++
  }
  return count
}

/** Require lit equipment facing out on both sides of the cabinet. */
function server(): void {
  const rack: Model | undefined = iot.find((entry) => entry.id === "server-rack")
  assert.ok(rack)
  assert.equal(rack.title, "Server rack")
  for (const angle of ORIENTATIONS) assert.ok(litPixels(render(rack.parts, angle)) >= MIN_LED_PIXELS, String(angle))
}

/** Require a large upright display and a separate keyboard, mouse and tower. */
function workstation(): void {
  const computer: Model | undefined = iot.find((entry) => entry.id === "pc-workstation")
  assert.ok(computer)
  assert.equal(computer.title, "PC workstation")
  const boxes: Prism[] = computer.parts.filter((part) => part.kind === "box")
  assert.ok(
    boxes.some((part) => part.size[0] >= 50 && part.size[2] >= 30 && part.size[1] < 10),
    "display",
  )
  assert.ok(
    boxes.some((part) => part.size[2] >= 30 && part.size[1] >= 25 && part.center[2] > 45),
    "tower",
  )
  assert.ok(
    boxes.some((part) => part.center[1] > 0 && part.size[0] >= 30 && part.size[1] >= 12 && part.size[2] <= 4),
    "keyboard",
  )
  assert.ok(
    computer.parts.some((part) => part.kind === "beam" && part.start[1] > 0 && part.start[2] >= 40),
    "mouse",
  )
}

test("four one-cell industrial IoT devices", clearance)
test("gateway carries two antennas and status lights", gateway)
test("the dashboard has two visible chart faces", dashboard)
test("server indicator lights are visible at all four rotations", server)
test("workstation includes a display, keyboard, mouse and PC", workstation)
