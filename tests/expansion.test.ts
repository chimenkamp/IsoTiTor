import assert from "node:assert/strict"
import test from "node:test"
import { existsSync } from "node:fs"
import { catalog, blankProject, KIT, readProject, CATEGORIES } from "../src/project"
import { paint } from "../src/edit"
import type { Asset, Project, Tile } from "../src/types"

const GROUPS: string[] = ["utilities", "workshop", "buildings", "yard", "roads"]
const EXTRA_COUNT: number = 118
const ORIENTATIONS: number[] = [0, 90, 180, 270]

/** Every expansion tile is discoverable in a named group and ships with all rotations. */
function library(): void {
  const designs: Asset[] = catalog([])
  assert.equal(designs.length, KIT.length + EXTRA_COUNT)
  assert.equal(new Set(designs.map((asset) => asset.id)).size, designs.length)
  for (const category of GROUPS) {
    assert.ok(CATEGORIES[category])
    const models: Asset[] = designs.filter((asset) => asset.category === category)
    assert.equal(models.length, 8)
    for (const asset of models) {
      assert.deepEqual(
        asset.orientations.map((view) => view.degrees),
        ORIENTATIONS,
      )
      for (const view of asset.orientations) assert.ok(existsSync("public" + view.png), view.png)
    }
  }
}

/** Preserve placement IDs and quarter turns without embedding the library in the project. */
function roundTrip(): void {
  const scene: Project = blankProject(128)
  scene.layers[0].tiles = paint([{ x: 1, y: 2 }], "delivery-van", 270)
  assert.deepEqual(readProject(JSON.parse(JSON.stringify(scene))), scene)
  scene.imports.push({ id: "delivery-van", title: "Van", dataUrl: "data:image/png;base64,abc" })
  assert.throws(() => readProject(scene), /identifier/)
}

/** Check the same traced edges produce the matching elbow, tee and crossing in each set. */
function networks(): void {
  const west = { x: -1, y: 0 }
  const east = { x: 1, y: 0 }
  const south = { x: 0, y: 1 }
  const north = { x: 0, y: -1 }
  const center = { x: 0, y: 0 }
  for (const family of ["road", "pipe", "tube", "path"]) {
    const id: string = family + "-straight"
    const corner: Tile[] = paint([west, center, south], id, 0)
    assert.equal(corner[1].assetId, family + "-corner")
    assert.equal(corner[1].rotation, 90)
    assert.equal(corner[2].rotation, 90)
    const tee: Tile = paint([east, west, center, south], id, 0)[1]
    assert.equal(tee.assetId, family + "-tee")
    assert.equal(tee.rotation, 0)
    assert.equal(paint([east, west, center, north, south], id, 0)[1].assetId, family + "-cross")
    assert.equal(paint([center], id, 270)[0].rotation, 270)
  }
}

/** Keep the two kinds of robot distinct and verify the referenced native views. */
function robotics(): void {
  const groups: Record<string, string[]> = {
    robots: ["robot-cobot", "robot-scara", "robot-delta", "robot-palletizer", "robot-gantry", "robot-welder"],
    mobile: ["amr-pallet", "amr-shelf", "amr-roller", "agv-forklift", "agv-tug", "amr-picker", "amr-empty"],
    iot: ["iot-gateway", "iot-dashboard", "pc-workstation", "server-rack"],
    cartons: ["cartons-loose", "cartons-stack", "cartons-tall"],
  }
  for (const [category, ids] of Object.entries(groups)) {
    const models: Asset[] = catalog([]).filter((asset) => asset.category === category)
    assert.ok(CATEGORIES[category])
    assert.deepEqual(models.map((asset) => asset.id).sort(), ids.sort())
    for (const asset of models) {
      assert.deepEqual(
        asset.orientations.map((view) => view.degrees),
        ORIENTATIONS,
      )
      for (const view of asset.orientations) assert.ok(existsSync("public" + view.png), view.png)
    }
  }
}

test("118 expansion designs are indexed with unique identifiers", library)
test("industrial and logistics robots have four views each", robotics)
test("new tiles load from projects and reserve their identifiers", roundTrip)
test("road, tube, pipe and path brushes connect on turns and revisits", networks)
