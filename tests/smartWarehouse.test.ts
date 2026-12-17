import assert from "node:assert/strict"
import test from "node:test"
import manifest from "../isometric-factory-kit/manifest.json"
import { readProject } from "../src/project"
import { smartWarehouseProject } from "../src/smartWarehouse"
import type { Project, Tile } from "../src/types"

type Port = (typeof manifest.assets)[number]["orientations"][number]["ports"][number]
const ENDPOINTS: number = 5
const RECEIVING_DOOR: string = "delivery-bay"
const HANDOFF: string = "amr-pallet"
const ORANGE_LIMITS: { right: number; back: number; front: number } = { right: 7, back: 6, front: 11 }
const CORNER_LIMIT: number = 2
const DEEP_RACKS: number = 12
const ORIGINAL_ROBOTS: number = 17
const ORIGINAL_STOCKED_RACKS: number = 12
const CARTONS: string[] = ["cartons-loose", "cartons-stack", "cartons-tall"]
const SORTING_ROWS: number[] = [7, 9, 11]
const SHARED_COLUMNS: number[] = [1, 2, 3, 4]

/** Preserve the material chain, controllers and editable document on JSON import. */
function scene(): void {
  const project: Project = smartWarehouseProject()
  assert.equal(project.name, "Smart IoT Warehouse 2")
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(project))), project)
  const inventory: Set<string> = new Set(project.layers.flatMap((layer) => layer.tiles.map((tile) => tile.assetId)))
  for (const id of [
    "dock-open",
    "lkw-flatbed",
    RECEIVING_DOOR,
    "iot-gateway",
    "iot-dashboard",
    "inspection-station",
    "conveyor-photoeye",
    "weighing-station",
    "labeling-machine",
    "conveyor-diverter",
    "robot-delta",
    "robot-palletizer",
    "rack-loaded",
    "rack-empty",
    HANDOFF,
    "tube-arrow",
  ])
    assert.ok(inventory.has(id), id)
}

/** Get each port in the original kit's actual orientation. */
function ports(tile: Tile): Port[] {
  return (
    manifest.assets
      .find((asset) => asset.id === tile.assetId)
      ?.orientations.find((view) => view.degrees === tile.rotation)?.ports ?? []
  )
}

/** Match opposite-facing ports at equal world position, width and height. */
function joins(port: Port, other: Port): boolean {
  return (
    port.width_units === other.width_units &&
    port.position[2] === other.position[2] &&
    port.outward_direction.every((n, i) => n === -other.outward_direction[i])
  )
}

/** Walk the real belt network from receiving to all four robot pickups. */
function flow(): void {
  const tiles: Tile[] = smartWarehouseProject().layers.flatMap((layer) => layer.tiles)
  const belts: Tile[] = tiles.filter((tile) => ports(tile).length)
  const door: Tile = tiles.find((tile) => tile.assetId === RECEIVING_DOOR)!
  const entrance: Tile = belts.find((tile) => tile.x === door.x && tile.y === door.y - 1)!
  assert.ok(entrance)
  const seen: Set<Tile> = new Set([entrance])
  const endpoints: Tile[] = []
  for (const tile of seen) {
    for (const port of ports(tile)) {
      const [dx, dy]: number[] = port.outward_direction
      const adjacent: Tile[] = tiles.filter((t) => t.x === tile.x + dx && t.y === tile.y + dy)
      const belt: Tile | undefined = adjacent.find((t) => ports(t).some((other) => joins(port, other)))
      if (belt) seen.add(belt)
      else {
        const transfer: Tile | undefined = adjacent.find((t) => [RECEIVING_DOOR, HANDOFF].includes(t.assetId))
        assert.ok(transfer, JSON.stringify(tile))
        endpoints.push(transfer)
      }
    }
  }
  assert.equal(seen.size, belts.length)
  assert.equal(new Set(endpoints).size, ENDPOINTS)
  assert.equal(endpoints.length, ENDPOINTS)
  assert.equal(endpoints.filter((t) => t === door).length, 1)
}

/** Match the marked production floor and the small server corner on the reference grid. */
function zones(): void {
  const tiles: Tile[] = smartWarehouseProject().layers.flatMap((layer) => layer.tiles)
  const line: Tile[] = tiles.filter((tile) => ports(tile).length)
  const { right, back, front } = ORANGE_LIMITS
  assert.ok(line.every((tile) => tile.x >= 0 && tile.x <= right && tile.y >= back && tile.y <= front))
  assert.ok(line.some((tile) => tile.x <= 1))
  assert.ok(line.some((tile) => tile.x === right))
  for (const y of SORTING_ROWS) {
    for (const x of SHARED_COLUMNS)
      assert.ok(
        line.some((tile) => tile.x === x && tile.y === y),
        "missing belt at " + x + "," + y,
      )
  }
  const corner: Tile[] = tiles.filter((tile) => tile.x <= CORNER_LIMIT && tile.y <= CORNER_LIMIT)
  assert.ok(corner.filter((tile) => tile.assetId === "server-rack").length >= 2)
  assert.ok(corner.some((tile) => tile.assetId === "pc-workstation"))
}

/** Keep low staging piles close to receiving and fill the more distant shelf rows. */
function inventory(): void {
  const tiles: Tile[] = smartWarehouseProject().layers.flatMap((layer) => layer.tiles)
  const boxes: Tile[] = tiles.filter((tile) => CARTONS.includes(tile.assetId))
  const racks: Tile[] = tiles.filter((tile) => tile.assetId === "rack-loaded")
  assert.deepEqual(new Set(boxes.map((tile) => tile.assetId)), new Set(CARTONS))
  assert.ok(boxes.every((tile) => tile.x < DEEP_RACKS))
  assert.ok(boxes.some((tile) => tile.y === ORANGE_LIMITS.front))
  assert.ok(boxes.some((tile) => tile.y < ORANGE_LIMITS.back))
  assert.ok(racks.length > ORIGINAL_STOCKED_RACKS)
  assert.ok(racks.every((tile) => tile.x >= DEEP_RACKS || tile.y <= CORNER_LIMIT))
  assert.ok(tiles.filter((tile) => /^(amr-|agv-|robot-)/.test(tile.assetId)).length > ORIGINAL_ROBOTS)
}

/** A tall stack one diagonal step nearer projects above the wheels of an overlaid robot. */
function sightLines(): void {
  const tiles: Tile[] = smartWarehouseProject().layers.flatMap((layer) => layer.tiles)
  const obstacles: Set<string> = new Set(
    tiles
      .filter((tile) => /^(rack-|cartons-(stack|tall)|robot-|iot-)/.test(tile.assetId))
      .map((tile) => tile.x + "," + tile.y),
  )
  const vehicles: Tile[] = tiles.filter(
    (tile) => /^(agv-|amr-|tube-)/.test(tile.assetId) && tile.y < ORANGE_LIMITS.front,
  )
  for (const tile of vehicles) {
    const nearer: string = tile.x + 1 + "," + (tile.y + 1)
    assert.ok(!obstacles.has(nearer), tile.assetId + " would appear above " + nearer)
  }
}

test("warehouse robots do not appear above nearer racks or tall piles", sightLines)
test("the editable smart warehouse includes receiving, IoT, processing, sorting and storage", scene)
test("one continuous conveyor connects the receiving door and all four pickup points", flow)
test("conveyors stay in orange and the servers and PC occupy the red corner", zones)
test("loose stacks lead to stocked shelves with more robot coverage than the previous layout", inventory)
