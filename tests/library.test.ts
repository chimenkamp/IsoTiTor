import assert from "node:assert/strict"
import test from "node:test"
import { matchesAsset } from "../src/assetSearch"
import { catalog, CATEGORIES } from "../src/project"
import type { Asset } from "../src/types"

const IOT_EQUIPMENT: string[] = ["iot-dashboard", "iot-gateway", "pc-workstation", "server-rack"]
const OVERLAYS: string[] = [
  "overlay-wifi",
  "overlay-send",
  "overlay-receive",
  "overlay-radio",
  "overlay-temperature",
  "overlay-proximity",
  "overlay-cloud",
  "overlay-network",
  "overlay-pulse",
  "overlay-alert",
]

/** Search the actual native catalog independently of gallery sorting. */
function results(search: string): string[] {
  return catalog([])
    .filter((asset) => matchesAsset(asset, search))
    .map((asset) => asset.id)
}

/** Accept German and English search terms for the corresponding bay types. */
function loading(): void {
  assert.equal(results("LKW").length, 12)
  assert.deepEqual(results("Laderampe"), ["dock-open", "dock-closed"])
  assert.ok(results("LKW bays").includes("lkw-stand"))
  assert.ok(results("LKW bays").includes("dock-open"))
  assert.ok(!results("LKW bays").includes("lkw-reefer"))
  assert.deepEqual(results("delivery bays"), ["delivery-bay"])
  assert.ok(results("truck").includes("lkw-curtainsider"))
  assert.deepEqual(results("  straight belt  "), ["belt-straight-x"])
}

/** Find both robot families, the original kit robots and the original cart. */
function robots(): void {
  assert.equal(results("robot").length, 15)
  assert.equal(results("logistic robots").length, 7)
  assert.equal(results("industrial robots").length, 6)
  assert.equal(results("AMR").length, 5)
  assert.deepEqual(results("empty rack"), ["rack-empty"])
  assert.deepEqual(results("AGV").sort(), ["agv-cart", "agv-forklift", "agv-tug"])
}

test("warehouse tile search understands LKW and delivery bay queries", loading)
test("robot filters distinguish industrial arms from mobile robots", robots)

/**
 * Check that every marker is available separately and alongside physical IoT equipment.
 *
 * @returns Nothing.
 */
function overlays(): void {
  const markers: Asset[] = catalog([]).filter((asset) => asset.category === "overlays")
  assert.equal(CATEGORIES.overlays, "IoT overlays")
  assert.deepEqual(markers.map((asset) => asset.id).sort(), [...OVERLAYS].sort())
  for (const asset of markers)
    assert.deepEqual(
      asset.orientations.map((view) => view.degrees),
      [0, 90, 180, 270],
    )
  assert.deepEqual(results("IoT").sort(), [...IOT_EQUIPMENT, ...OVERLAYS].sort())
  assert.deepEqual(results("overlays").sort(), [...OVERLAYS].sort())
  assert.deepEqual(results("overlay forklift"), [])
}

/**
 * Check common terms for the signals and sensing icons.
 *
 * @returns Nothing.
 */
function signalSearch(): void {
  assert.deepEqual(results("sending data"), ["overlay-send"])
  assert.deepEqual(results("receiving data"), ["overlay-receive"])
  assert.deepEqual(results("WiFi overlay"), ["overlay-wifi"])
  for (const id of ["overlay-radio", "overlay-wifi"]) assert.ok(results("signals").includes(id))
  for (const id of ["overlay-temperature", "overlay-proximity", "overlay-alert"])
    assert.ok(results("sensors").includes(id))
}

test("the IoT overlay filter covers all four views of ten independent markers", overlays)
test("library search finds signals, sensors and sending or receiving data", signalSearch)

/** Custom identifiers must not resolve inherited object properties as keywords. */
function imports(): void {
  const [tile] = catalog([{ id: "constructor", title: "Parcel", dataUrl: "data:image/png;base64,abc" }]).slice(-1)
  assert.equal(matchesAsset(tile, "truck"), false)
  assert.ok(matchesAsset(tile, "parcel"))
}

test("imported artwork searches by its own name", imports)

/** Find the additional workstation, server cabinet and three floor storage options by common names. */
function storage(): void {
  const boxIds: string[] = ["cartons-loose", "cartons-stack", "cartons-tall"]
  assert.deepEqual(results("servers"), ["server-rack"])
  assert.deepEqual(results("PC"), ["pc-workstation"])
  assert.deepEqual(results("boxes").sort(), boxIds)
  assert.deepEqual(results("cartons").sort(), boxIds)
}
test("find servers, PCs and loose boxes in the library", storage)
