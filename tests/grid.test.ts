import assert from "node:assert/strict"
import { test } from "node:test"
import KIT from "../isometric-factory-kit/manifest.json" with { type: "json" }
import { paint } from "../src/edit"
import { beltAt, gridPoint, projectPoint, snapPoint, strokePath } from "../src/grid"
import type { Point, Tile } from "../src/types"

type Orientation = (typeof KIT.assets)[number]["orientations"][number]
type Port = Orientation["ports"][number]
const ORIGIN: Point = { x: 0, y: 0 }
const DIRECTIONS: Point[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
]
const TOLERANCE: number = 1e-10

/** Check the displacement along both axes at the kit's native scale. */
function checkKitProjection(): void {
  const steps: number[][] = [KIT.projection.x_tile_step_px, KIT.projection.y_tile_step_px]
  const width: number = steps[0][0] - steps[1][0]
  for (const [index, step] of steps.entries()) {
    const point: Point = projectPoint(DIRECTIONS[index], width)
    assert.ok(Math.abs(point.x - step[0]) < TOLERANCE)
    assert.ok(Math.abs(point.y - step[1]) < TOLERANCE)
  }
}

/** Check fractional positions and both sides of a negative cell boundary. */
function checkSnapping(): void {
  const cell: Point = { x: -0.49, y: -2.51 }
  for (const width of [32, 127.5, 1024]) {
    const pixel: Point = projectPoint(cell, width)
    const recovered: Point = gridPoint(pixel, width)
    assert.ok(Math.abs(recovered.x - cell.x) < TOLERANCE)
    assert.ok(Math.abs(recovered.y - cell.y) < TOLERANCE)
    assert.deepEqual(snapPoint(pixel, width), { x: 0, y: -3 })
  }
}

/** Check the endpoints, continuity and reversibility of a rapid stroke. */
function checkStroke(): void {
  const start: Point = { x: 3, y: -2 }
  const ends: Point[] = [start, { x: 3, y: 8 }, { x: -4, y: -2 }, ORIGIN, { x: -7, y: 8 }]
  for (const end of ends) {
    const path: Point[] = strokePath(start, end)
    assert.deepEqual(path[0], start)
    assert.deepEqual(path.at(-1), end)
    assert.deepEqual(path, strokePath(end, start).reverse())
    assert.equal(path.length, Math.abs(end.x - start.x) + Math.abs(end.y - start.y) + 1)
    for (let index: number = 1; index < path.length; index++) {
      const a: Point = path[index - 1]
      const b: Point = path[index]
      assert.equal(Math.abs(b.x - a.x) + Math.abs(b.y - a.y), 1)
    }
  }
}

/** Reject fractional or invalid coordinates before constructing a stroke. */
function checkInvalidStroke(): void {
  for (const x of [0.5, Infinity, NaN]) {
    assert.throws(() => strokePath({ x, y: 1 }, ORIGIN), RangeError)
  }
}

/** Read the real kit ports for the selected orientation. */
function ports(belt: Pick<Tile, "assetId" | "rotation">): Port[] {
  const view: Orientation | undefined = KIT.assets
    .find((asset) => asset.id === belt.assetId)
    ?.orientations.find((orientation) => orientation.degrees === belt.rotation)
  assert.ok(view)
  return view.ports
}

/** Match the selected asset's actual port directions to its neighbors. */
function checkPorts(previous: Point | undefined, next: Point | undefined): void {
  const belt: ReturnType<typeof beltAt> = beltAt(previous, ORIGIN, next, 270)
  const corner: boolean = !!previous && !!next && previous.x * next.x + previous.y * next.y === 0
  assert.equal(belt.assetId, corner ? "belt-corner" : "belt-straight-x")
  for (const neighbor of [previous, next]) {
    if (!neighbor) continue
    assert.ok(ports(belt).some(({ outward_direction: [x, y] }) => x === neighbor.x && y === neighbor.y))
  }
  if (!previous && !next) assert.equal(belt.rotation, 270)
}

/** Check every possible stroke endpoint and turn against the supplied ports. */
function checkConnections(): void {
  const neighbors: (Point | undefined)[] = [...DIRECTIONS, undefined]
  for (const previous of neighbors) {
    for (const next of neighbors) checkPorts(previous, next)
  }
}

/** Check that adjacent tiles touch at the same width, position and height with opposed normals. */
function checkJoin(a: Tile, b: Tile): void {
  const outlet: Port | undefined = ports(a).find(({ outward_direction: [x, y] }) => a.x + x === b.x && a.y + y === b.y)
  const inlet: Port | undefined = ports(b).find(({ outward_direction: [x, y] }) => b.x + x === a.x && b.y + y === a.y)
  assert.ok(outlet && inlet)
  assert.equal(outlet.width_units, inlet.width_units)
  assert.equal(a.x + outlet.position[0], b.x + inlet.position[0])
  assert.equal(a.y + outlet.position[1], b.y + inlet.position[1])
  assert.equal(outlet.position[2], inlet.position[2])
}

/** Turn back along a straight run, then branch out in all four possible directions. */
function checkTees(): void {
  for (const { x, y } of DIRECTIONS) {
    const center: Point = { x: 1, y: 0 }
    const start: Point = { x: center.x - y, y: center.y + x }
    const end: Point = { x: center.x + y, y: center.y - x }
    const branch: Point = { x: center.x + x, y: center.y + y }
    const tiles: Tile[] = paint([start, end, center, branch], "belt-straight-x", 0)
    assert.deepEqual(
      tiles.map(({ x, y }) => ({ x, y })),
      [start, center, end, branch],
    )
    assert.equal(tiles[1].assetId, "belt-tee")
    for (const arm of [tiles[0], tiles[2], tiles[3]]) checkJoin(tiles[1], arm)
  }
}

/** Repeated crossings must share one tile and match all four neighbors. */
function checkCross(): void {
  const [east, south, west, north]: Point[] = DIRECTIONS
  const tiles: Tile[] = paint([east, west, ORIGIN, north, south, north], "belt-straight-x", 0)
  assert.equal(tiles.length, 5)
  assert.equal(tiles[1].assetId, "belt-cross")
  for (const arm of [tiles[0], tiles[2], tiles[3], tiles[4]]) checkJoin(tiles[1], arm)
}

/** Side-by-side segments connect only when the stroke crosses their shared edge. */
function checkLoop(): void {
  const path: Point[] = [ORIGIN, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }]
  const open: Tile[] = paint(path, "belt-straight-x", 0)
  assert.equal(open[0].assetId, "belt-straight-x")
  assert.equal(open[3].assetId, "belt-straight-x")
  const closed: Tile[] = paint([...path, ORIGIN], "belt-straight-x", 0)
  assert.equal(closed.length, 4)
  assert.ok(closed.every((tile) => tile.assetId === "belt-corner"))
  for (const [index, tile] of closed.entries()) checkJoin(tile, closed[(index + 1) % closed.length])
}

test("the projected axes match the kit", checkKitProjection)
test("the inverse preserves fractions until grid snapping", checkSnapping)
test("strokes stay connected in both directions", checkStroke)
test("strokes require snapped coordinates", checkInvalidStroke)
test("every connected straight and corner exposes the intended ports", checkConnections)
test("backtracked branches form tees with matching physical ports", checkTees)
test("a retraced intersection uses a single four-way crossing", checkCross)
test("only traversed edges close belt loops", checkLoop)
