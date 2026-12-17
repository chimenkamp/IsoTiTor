import assert from "node:assert/strict"
import test from "node:test"
import { paint } from "../src/edit"
import { blankProject, readProject } from "../src/project"
import { deliveries, deliveryFrame, routeState, type Delivery } from "../src/routes"
import { smartWarehouseProject } from "../src/smartWarehouse"
import type { Point, Project, Tile } from "../src/types"
import { place } from "../src/warehouse"

const TICK_SECONDS: number = 0.1
const ITERATIONS: number = 180
const WAREHOUSE_TRIPS: number = 4
const GATE_OFFSETS: Map<number, Point> = new Map([
  [0, { x: 1, y: 0 }],
  [270, { x: 0, y: -1 }],
])

/** Draw a different route with the normal editor brush, facing west then south. */
function example(): Project {
  const doc: Project = blankProject(128)
  const path: Tile[] = paint(
    [
      { x: 2, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 2 },
    ],
    "tube-arrow",
    180,
    "green",
  )
  doc.layers[0].tiles = [...path, place("amr-pallet", 2, 0, 180), place("rack-empty", 0, 3)]
  return doc
}

/** Ensure that each real pickup is routed to a distinct empty shelf on the aisle behind it. */
function warehouse(): void {
  const project: Project = smartWarehouseProject()
  const trips: Delivery[] = deliveries(project)
  assert.equal(trips.length, WAREHOUSE_TRIPS)
  assert.equal(new Set(trips.map((trip) => trip.rack.id)).size, WAREHOUSE_TRIPS)
  assert.equal(new Set(trips.map((trip) => trip.path[0].tubeColor)).size, WAREHOUSE_TRIPS)
  const tiles: Tile[] = project.layers.flatMap((layer) => layer.tiles)
  const reserved: Set<string> = new Set()
  for (const { robot, path, rack } of trips) {
    const offset: Point | undefined = GATE_OFFSETS.get(robot.rotation)
    assert.ok(offset)
    assert.equal(robot.rotation, path[0].rotation)
    assert.deepEqual([robot.x, robot.y], [path[0].x, path[0].y])
    assert.ok(path.some((tile) => tile.assetId === "tube-corner"))
    assert.deepEqual([path.at(-1)!.x, path.at(-1)!.y], [rack.x, rack.y + 1])
    assert.ok(
      tiles.some(
        (tile) =>
          tile.assetId === "conveyor-stop-gate" &&
          tile.rotation === robot.rotation &&
          tile.x === robot.x - offset.x &&
          tile.y === robot.y - offset.y,
      ),
    )
    for (const cell of path) {
      const location: string = cell.x + "," + cell.y
      assert.ok(!reserved.has(location), location)
      reserved.add(location)
      const occupied: Tile[] = tiles.filter(
        (tile) =>
          tile.x === cell.x &&
          tile.y === cell.y &&
          tile.id !== robot.id &&
          tile.id !== cell.id &&
          !tile.assetId.startsWith("floor-"),
      )
      assert.deepEqual(occupied, [], location)
    }
  }
}

/** Turning, rerouting and hiding tiles should change the robot path immediately. */
function edits(): void {
  const doc: Project = example()
  const layer = doc.layers[0]
  const arrow: Tile = layer.tiles[1]
  assert.equal(deliveries(doc)[0].path.length, 5)
  arrow.rotation = 0
  assert.equal(deliveries(doc).length, 0)
  arrow.rotation = 180
  arrow.tubeColor = "orange"
  assert.equal(deliveries(doc).length, 0)
  arrow.tubeColor = "green"
  layer.visible = false
  assert.equal(deliveries(doc).length, 0)
  layer.visible = true
  layer.tiles[2].rotation = 180
  assert.equal(deliveries(doc).length, 0)
  layer.tiles = [layer.tiles[0], layer.tiles[1], layer.tiles[5], place("rack-empty", 0, 0)]
  assert.equal(deliveries(doc)[0].path.length, 2)
  layer.tiles.pop()
  assert.equal(deliveries(doc).length, 0)
}

/** Verify smooth one-cell-at-a-time travel, a visible shelf transfer and an empty return. */
function cycle(): void {
  const doc: Project = example()
  const original: Project = structuredClone(doc)
  const trips: Delivery[] = deliveries(doc)
  const headings: Set<number> = new Set()
  let delivered: boolean = false
  let reloaded: boolean = false
  let previous: Tile = trips[0].robot
  for (let tick: number = 0; tick < ITERATIONS; tick++) {
    const frame: Project = deliveryFrame(doc, trips, tick * TICK_SECONDS)
    const tiles: Tile[] = frame.layers[0].tiles
    const robot: Tile = tiles.find((tile) => tile.id === trips[0].robot.id)!
    const rack: Tile = tiles.find((tile) => tile.id === trips[0].rack.id)!
    assert.ok(robot.x === 0 || robot.y === 0)
    assert.ok(Math.hypot(previous.x - robot.x, previous.y - robot.y) < 0.5)
    headings.add(robot.rotation)
    if (robot.assetId === "amr-empty") {
      assert.equal(rack.assetId, "rack-loaded")
      if (!delivered) assert.deepEqual([robot.x, robot.y], [0, 2])
      delivered = true
    } else if (delivered && !reloaded) {
      assert.deepEqual([robot.x, robot.y], [2, 0])
      assert.equal(rack.assetId, "rack-empty")
      reloaded = true
    }
    previous = robot
  }
  assert.ok(delivered && reloaded)
  assert.deepEqual(
    [...headings].sort((a, b) => a - b),
    [0, 90, 180, 270],
  )
  assert.deepEqual(readProject(doc), original)
}

test("four clear warehouse robot routes begin at gates and reach separate racks", warehouse)
test("route detection uses visible edited arrows, matching colors and valid bends", edits)
test("carriers deliver, turn and return empty without changing the saved project", cycle)

/** Report wait, travel and material transfer phases in the same order as the animated poses. */
function monitor(): void {
  const trip: Delivery = deliveries(example())[0]
  const phases: Set<string> = new Set()
  for (let tick: number = 0; tick < ITERATIONS; tick++) {
    const state = routeState(trip, tick * TICK_SECONDS, 0)
    assert.ok(state.progress >= 0 && state.progress <= 1)
    phases.add(state.status)
  }
  assert.deepEqual([...phases], ["Ready", "Delivering", "Unloading", "Returning", "Loading"])
}
test("the route monitor reports each phase of a delivery", monitor)
