import assert from "node:assert/strict"
import test from "node:test"
import { exportBounds } from "../src/export"
import { Media, scanPixels } from "../src/media"
import type { Layer, Project, Tile } from "../src/types"

const TILE: Tile = { id: "piece", assetId: "floor-plain", x: 0, y: 0, rotation: 0 }
const LAYER: Layer = {
  id: "floor",
  name: "Floor",
  visible: true,
  locked: false,
  opacity: 1,
  tiles: [TILE],
}
const PROJECT: Project = { name: "Scene", tileSize: 128, imports: [], layers: [LAYER] }

/** Include a partially covered pixel on the last row, excluding transparent RGB. */
function checkMask(): void {
  const data: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray([
    255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1,
  ])
  const { bounds, alpha }: ReturnType<typeof scanPixels> = scanPixels({ data, width: 3, height: 3 })
  assert.deepEqual(bounds, { x: 1, y: 1, width: 2, height: 2 })
  assert.deepEqual([...alpha], [0, 0, 0, 0, 255, 0, 0, 0, 1])
}

/** Reject an import with no visible pixels. */
function checkBlank(): void {
  const data: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(4)
  assert.throws(() => scanPixels({ data, width: 1, height: 1 }), /transparent/i)
}

/** Invisible content must never require decoding or contribute to a crop. */
function checkEmptyScene(): void {
  const project: Project = {
    ...PROJECT,
    layers: [
      { ...LAYER, visible: false },
      { ...LAYER, opacity: 0 },
      { ...LAYER, tiles: [] },
    ],
  }
  assert.throws(() => exportBounds(project, new Media(), 1), /visible/i)
}

/** Reject unsupported image sizes and unavailable image references explicitly. */
function checkInputErrors(): void {
  const media: Media = new Media()
  for (const scale of [0, -1, Infinity, NaN]) {
    assert.throws(() => exportBounds(PROJECT, media, scale), /scale/i)
  }
  assert.throws(() => media.get("floor-plain", 90), /floor-plain/)
}

test("tight bounds and per-pixel alpha mask", checkMask)
test("fully transparent tile", checkBlank)
test("no visible tiles to export", checkEmptyScene)
test("invalid export scales and unknown sprites", checkInputErrors)
