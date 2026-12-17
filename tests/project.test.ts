import assert from "node:assert/strict"
import test from "node:test"
import layout from "../isometric-factory-kit/examples/factory-layout.json"
import { KIT, blankProject, exampleProject, readProject, catalog } from "../src/project"
import { drawOrder } from "../src/drawOrder"
import { addTiles, arrange, changeLayer, editTiles, paint, historyStep, record } from "../src/edit"
import type { History } from "../src/edit"
import type { Layer, Project, Tile } from "../src/types"

/**
 * Keep an old uncolored blue tube and reject both a tap and a matching stretch.
 *
 * @returns Nothing.
 */
function repeatedTubes(): void {
  const start: Tile = { id: "original", assetId: "tube-arrow", rotation: 0, x: -1, y: 0 }
  const existing: Tile[] = [start]
  const tap: Tile[] = paint([start], start.assetId, start.rotation, "blue")
  assert.equal(addTiles(existing, tap), existing)
  const stroke: Tile[] = paint([start, { x: 1, y: 0 }], start.assetId, 90, "blue")
  const extended: Tile[] = addTiles(existing, stroke)
  assert.deepEqual(extended, [start, ...stroke.slice(1)])
  assert.equal(addTiles(extended, stroke), extended)
  assert.deepEqual(existing, [start])
}

/**
 * Keep distinct designs, rotations and colors, including matches below other tiles.
 *
 * @returns Nothing.
 */
function exactMatch(): void {
  const tube: Tile = { id: "first", assetId: "tube-arrow", x: 0, y: 0, rotation: 0, tubeColor: "blue" }
  const variants: Tile[] = [
    { ...tube, id: "other", assetId: "tube-straight" },
    { ...tube, id: "turned", rotation: 90 },
    { ...tube, id: "red", tubeColor: "red" },
  ]
  const stack: Tile[] = addTiles([tube], variants)
  assert.deepEqual(stack, [tube, ...variants])
  assert.equal(addTiles(stack, [{ ...tube, id: "copy" }]), stack)
}

/**
 * Sort only the ground while retaining props, same-cell variants and the stored stack.
 *
 * @returns Nothing.
 */
function mixedGround(): void {
  const near: Tile = { id: "front", assetId: "terrain-gravel", x: 0, y: 0, rotation: 0 }
  const far: Tile = { ...near, id: "back", assetId: "floor-plain", y: -1 }
  const other: Tile = { ...far, id: "variant", rotation: 90 }
  const machine: Tile = { ...near, id: "machine", assetId: "forklift" }
  const marker: Tile = { ...far, id: "marker", assetId: "overlay-wifi" }
  const stack: Tile[] = [near, machine, far, other, marker]
  assert.deepEqual(drawOrder(stack), [far, other, near, machine, marker])
  assert.deepEqual(drawOrder(arrange(stack, other.id, "back")), [other, far, near, machine, marker])
  assert.deepEqual(stack, [near, machine, far, other, marker])
}

/** Preserve all kit positions and real rotation variants when separating layers. */
function example(): void {
  const model: Project = exampleProject()
  assert.equal(KIT.length, 64)
  assert.ok(KIT.every((asset) => asset.orientations.length === 4))
  assert.equal(model.layers.length, 4)
  const tiles: Tile[] = model.layers.flatMap((layer) => layer.tiles)
  assert.equal(tiles.length, layout.placements.length)
  for (const cell of layout.placements) {
    assert.ok(
      tiles.some(
        (tile) =>
          tile.assetId === cell.asset &&
          tile.rotation === cell.orientation_degrees &&
          tile.x === cell.grid_x &&
          tile.y === cell.grid_y,
      ),
    )
  }
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(model))), model)
}

/** Reordering cannot cross a layer boundary, even with repeated commands. */
function order(): void {
  const scene: Project = exampleProject()
  const layer: Layer = scene.layers[1]
  const first: Tile = layer.tiles[0]
  assert.equal(arrange(layer.tiles, first.id, "backward"), layer.tiles)
  const changed: Project = editTiles(scene, layer.id, arrange(layer.tiles, first.id, "front"))
  assert.equal(changed.layers[1].tiles.at(-1), first)
  assert.equal(changed.layers[2], scene.layers[2])
  assert.equal(layer.tiles[0], first)
  const lowered: Tile[] = arrange(changed.layers[1].tiles, first.id, "backward")
  assert.equal(lowered.at(-2), first)
  assert.deepEqual(arrange(lowered, first.id, "back"), layer.tiles)
  assert.equal(arrange(scene.layers, layer.id, "forward")[2], layer)
}

/** Hidden and locked layers protect their tiles without affecting neighbors. */
function protection(): void {
  const scene: Project = exampleProject()
  const id: string = scene.layers[0].id
  for (const patch of [{ locked: true }, { visible: false }]) {
    const protectedScene: Project = changeLayer(scene, id, patch)
    assert.equal(editTiles(protectedScene, id, []), protectedScene)
    assert.equal(protectedScene.layers[1], scene.layers[1])
  }
}

/** Drawing suppresses revisits, bridges long pointer movements and turns a belt. */
function flow(): void {
  const tiles: Tile[] = paint(
    [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 1 },
    ],
    "belt-straight-x",
    0,
  )
  assert.deepEqual(
    tiles.map((tile) => [tile.x, tile.y]),
    [
      [0, 0],
      [1, 0],
      [2, 0],
      [2, 1],
    ],
  )
  assert.equal(tiles[2].assetId, "belt-corner")
  assert.equal(tiles[3].rotation, 90)
  const floor: Tile[] = paint(
    [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 0, y: 0 },
    ],
    "floor-plain",
    270,
  )
  assert.equal(floor.length, 4)
  assert.ok(floor.every((tile) => tile.rotation === 270))
}

/** A branch after undo must discard redo and preserve the original project. */
function history(): void {
  const initial: History<number> = { past: [], current: 1, future: [] }
  const twice: History<number> = record(record(initial, 2), 3)
  const undone: History<number> = historyStep(twice, "undo")
  assert.equal(undone.current, 2)
  assert.deepEqual(historyStep(undone, "redo"), twice)
  assert.deepEqual(record(undone, 4), { past: [1, 2], current: 4, future: [] })
  assert.equal(historyStep(initial, "undo"), initial)
}

/** Accept embedded assets and reject broken cross-references prior to loading. */
function validation(): void {
  const scene: Project = blankProject(240)
  assert.equal(scene.tileSize, 240)
  assert.equal(scene.layers[0].tiles.length, 0)
  assert.throws(() => readProject({ ...scene, layers: [] }))
  assert.throws(() => readProject({ ...scene, tileSize: 0 }))
  assert.throws(() => readProject({ ...scene, layers: [scene.layers[0], scene.layers[0]] }))
  scene.layers[0].tiles.push({ x: 1, y: 1, id: "1", assetId: "custom", rotation: 0 })
  assert.throws(() => readProject(scene))
  scene.imports.push({ id: "custom", title: "Custom", dataUrl: "https://invalid.invalid/img.png" })
  assert.throws(() => readProject(scene))
  scene.imports[0].dataUrl =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="
  assert.deepEqual(readProject(scene), scene)
  assert.equal(catalog(scene.imports).length, catalog([]).length + 1)
  assert.equal(catalog(scene.imports).at(-1)?.id, "custom")
  scene.layers[0].tiles[0].rotation = 55
  assert.throws(() => readProject(scene))
}

test("complete editable example", example)
test("two independent stack orders", order)
test("implicit blue and explicit blue match after a brush resolves its direction", repeatedTubes)
test("only exact matches are blocked, even under other variants", exactMatch)
test("ground depth preserves prop order and manual stacking in one cell", mixedGround)
test("layer protection", protection)
test("continuous paint", flow)
test("undo redo and branching", history)
test("project validation and custom assets", validation)
