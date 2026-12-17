import assert from "node:assert/strict"
import { chromium, type Browser, type Page, type Locator, type Download } from "playwright"
import { readFile } from "node:fs/promises"
import { blankProject } from "../src/project"
import type { Project, Tile } from "../src/types"

const ADDRESS: string = process.env.EDITOR_URL ?? "http://127.0.0.1:8000/"
const SMALL_TILE: number = 96
const BUILT_IN_COUNT: number = 182
const OVERLAY_COUNT: number = 10
const OUTDOOR_CATEGORIES: string[] = ["Terrain", "Garden", "Paths", "Park", "Trees"]
const DESIGNS_PER_OUTDOOR_CATEGORY: number = 6
const PNG_HEIGHT_OFFSET: number = 20
const VIEWPORT: { width: number; height: number } = { width: 1440, height: 900 }
const DOWNLOAD_INTERVAL: number = 150
const TIMEOUT: number = 8000
const browser: Browser = await chromium.launch({ channel: "chrome" })
const page: Page = await browser.newPage({ viewport: VIEWPORT })
const errors: Error[] = []
page.on("pageerror", (error) => errors.push(error))
page.setDefaultTimeout(TIMEOUT)

/** Click a visible control by its accessible name. */
async function click(name: string): Promise<void> {
  await page.getByRole("button", { name, exact: true }).filter({ visible: true }).first().click()
}

/** A new workspace is shown only once its IndexedDB transaction has committed. */
async function enterProject(): Promise<void> {
  const previous: string = page.url()
  await click("Continue")
  await page.waitForURL((next) => next.href !== previous)
  await page.getByRole("dialog").waitFor({ state: "hidden" })
}

/** Test saved project content using the same download path as the user. */
async function save(): Promise<Project> {
  // Space repeated downloads beyond Chrome’s burst limit.
  await page.waitForTimeout(DOWNLOAD_INTERVAL)
  await page.getByText("Saved locally", { exact: true }).waitFor()
  const wait: Promise<Download> = page.waitForEvent("download")
  await page.keyboard.press("Meta+s")
  const downloaded: Download = await wait
  const project: Project = JSON.parse(await readFile(await downloaded.path(), "utf8"))
  return project
}

/** Check the supplied layout, layer controls, tile order and history. */
async function layers(): Promise<void> {
  const before: Project = await save()
  assert.equal(before.layers.flatMap((layer) => layer.tiles).length, 113)
  await page.keyboard.press("Meta+Shift+ArrowLeft")
  assert.equal((await save()).layers.at(-1)?.tiles[0].assetId, "forklift")
  await page.keyboard.press("Meta+ArrowRight")
  assert.equal((await save()).layers.at(-1)?.tiles[1].assetId, "forklift")
  await page.keyboard.press("Meta+ArrowLeft")
  await page.keyboard.press("Meta+Shift+ArrowRight")
  assert.equal((await save()).layers.at(-1)?.tiles.at(-1)?.assetId, "forklift")
  await page.keyboard.press("Meta+z")
  assert.equal((await save()).layers.at(-1)?.tiles[0].assetId, "forklift")
  await click("Hide Equipment")
  assert.equal((await save()).layers.at(-1)?.visible, false)
  await click("Show Equipment")
  await page.getByRole("slider", { name: "Opacity" }).press("ArrowLeft")
  assert.equal((await save()).layers.at(-1)?.opacity, 0.99)
  await changeOpacity()
  await click("Add layer")
  assert.equal((await save()).layers.length, 5)
  await click("Layer options")
  await click("Move layer down")
  assert.equal((await save()).layers.at(-2)?.name, "Layer 5")
}

/** Paint and undo a full gesture, then import into a resized project. */
async function paintAndImport(): Promise<void> {
  await click("Settings")
  await page.getByLabel("Default tile size").fill(String(SMALL_TILE))
  await click("Apply")
  assert.equal((await save()).tileSize, SMALL_TILE)
  const search: Locator = page.getByPlaceholder("Search assets")
  await search.fill("straight belt")
  await click("Straight belt")
  const canvas: Locator = page.locator("canvas").first()
  const box = await canvas.boundingBox()
  assert.ok(box)
  await page.mouse.move(box.x + 50, box.y + 130)
  await page.mouse.down({ button: "right" })
  await page.mouse.move(box.x + 310, box.y + 280, { steps: 10 })
  await page.mouse.up({ button: "right" })
  const tiles: Tile[] = (await save()).layers.at(-2)!.tiles
  assert.ok(tiles.length >= 4)
  assert.ok(tiles.every((tile) => tile.assetId.startsWith("belt-")))
  await page.keyboard.press("Meta+z")
  assert.equal((await save()).layers.at(-2)?.tiles.length, 0)
  await page.keyboard.press("Meta+Shift+z")
  assert.deepEqual((await save()).layers.at(-2)?.tiles, tiles)
  await page
    .locator('input[accept*="image/png"]')
    .setInputFiles("isometric-factory-kit/png/logistics/forklift--r000.png")
  await page.getByRole("button", { name: "forklift--r000", exact: true }).waitFor()
  await canvas.click({ position: { x: 120, y: 220 } })
  const project: Project = await save()
  assert.equal(project.imports[0].id, project.layers.at(-2)?.tiles.at(-1)?.assetId)
  await page.getByText("Saved locally", { exact: true }).waitFor()
  await page.reload()
  await canvas.waitFor()
  assert.deepEqual(await save(), project)
}

/** Verify that a real export downloads a PNG. */
async function downloadImage(): Promise<Buffer> {
  await click("Export")
  const wait: Promise<Download> = page.waitForEvent("download")
  await click("Export image")
  const data: Buffer = await readFile(await (await wait).path())
  assert.equal(data.subarray(1, 4).toString(), "PNG")
  return data
}

/** One opacity drag should undo as a unit, however many pointer events it sends. */
async function changeOpacity(): Promise<void> {
  const slider: Locator = page.getByRole("slider", { name: "Opacity" })
  const box = await slider.boundingBox()
  assert.ok(box)
  await page.mouse.move(box.x + box.width - 6, box.y + 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + 2, { steps: 10 })
  await page.mouse.up()
  assert.ok(Math.abs(Number(await slider.inputValue()) - 50) < 2)
  await click("Undo")
  assert.equal(await slider.inputValue(), "99")
}

/** Check editing actions, searching, project replacement and opening the original file. */
async function exerciseTools(): Promise<void> {
  const source: Project = await save()
  await click("Rotate right")
  assert.equal(await page.locator(".segments output").textContent(), "90°")
  await click("Duplicate")
  assert.equal(await page.getByLabel("Grid X").inputValue(), "2")
  await click("Delete tile")
  await click("Star Forklift")
  await click("Favorites")
  assert.equal(await page.locator(".asset").count(), 1)
  await click("Favorites")
  await click("Filter categories")
  await click("Machines")
  assert.equal(await page.locator(".asset").count(), 16)
  await click("Filter categories")
  await click("All categories")
  await page.getByPlaceholder("Search assets").fill("forklift")
  await click("Project menu")
  await click("New project")
  await enterProject()
  assert.equal(await page.getByPlaceholder("Search assets").inputValue(), "")
  await click("Concrete floor")
  await placeAndErase()
  await reopen(source)
}

/** Verify dragging, erasing and preventing edits to locked tiles. */
async function placeAndErase(): Promise<void> {
  const canvas: Locator = page.locator("canvas").first()
  await canvas.click()
  await click("Select")
  const box = await canvas.boundingBox()
  assert.ok(box)
  const centerX: number = box.x + box.width / 2
  const centerY: number = box.y + box.height / 2
  await page.mouse.move(centerX, centerY)
  await page.mouse.down()
  await page.mouse.move(centerX + 64, centerY + 37)
  await page.mouse.up()
  assert.equal(await page.getByLabel("Grid X").inputValue(), "1")
  await click("Eraser")
  await page.mouse.click(centerX + 64, centerY + 37)
  assert.equal((await save()).layers[0].tiles.length, 0)
  await click("Lock Layer 1")
  await click("Brush")
  await canvas.click()
  await canvas.click({ button: "right" })
  assert.equal((await save()).layers[0].tiles.length, 0)
  await click("Unlock Layer 1")
  await click("Hide Layer 1")
  await canvas.click({ button: "right" })
  assert.equal((await save()).layers[0].tiles.length, 0)
}

/** Verify rejection and reloading of project files. */
async function reopen(source: Project): Promise<void> {
  const file: Locator = page.locator('input[accept*="application/json"]')
  await file.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{}") })
  await page.getByText("This file is not a valid Isometric Tiles project.").waitFor()
  await file.setInputFiles({
    name: "scene.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(source)),
  })
  await enterProject()
  assert.deepEqual(await save(), source)
}

/** Check an immediate reload after the latest edit reports success. */
async function reloadLatest(): Promise<void> {
  await click("Add layer")
  const count: number = await page.locator(".layer").count()
  await page.getByText("Saved locally", { exact: true }).waitFor()
  await page.reload()
  await page.locator("canvas").first().waitFor()
  assert.equal(await page.locator(".layer").count(), count)
}

/** Open and export a grid much larger than the visible canvas. */
async function largeScene(): Promise<void> {
  const side: number = 100
  const scene: Project = blankProject(32)
  scene.layers[0].tiles = Array.from({ length: side * side }, (_, i) => ({
    id: String(i),
    x: i % side,
    y: Math.floor(i / side),
    rotation: 0,
    assetId: "floor-plain",
  }))
  const file: Locator = page.locator('input[accept*="application/json"]')
  await file.setInputFiles({
    name: "large.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(scene)),
  })
  await enterProject()
  await page.getByText("10000 tiles", { exact: false }).first().waitFor()
  await click("Zoom in")
  const image: Buffer = await downloadImage()
  const pngWidthOffset: number = 16
  const width: number = image.readUInt32BE(pngWidthOffset)
  assert.ok(Math.abs(width - side * scene.tileSize) <= 1)
}

/** Find every new category and place, rotate, save and export a new design. */
async function expansion(): Promise<void> {
  const count: Locator = page.locator(".asset")
  assert.equal(await count.count(), BUILT_IN_COUNT + 1)
  await click("Project menu")
  await click("New project")
  await enterProject()
  assert.equal(await count.count(), BUILT_IN_COUNT)
  await click("Filter categories")
  await click("Warehouse IoT")
  assert.equal(await count.count(), 4)
  await click("Filter categories")
  await click("Boxes & cartons")
  assert.equal(await count.count(), 3)
  for (const group of ["Buildings", "Workshop", "Utilities", "Roads", "Yard"]) {
    await click("Filter categories")
    await click(group)
    assert.equal(await count.count(), 8)
  }
  await click("Delivery van")
  await click("Rotate right")
  await page.locator("canvas").first().click()
  const saved: Project = await save()
  assert.equal(saved.layers[0].tiles[0].assetId, "delivery-van")
  assert.equal(saved.layers[0].tiles[0].rotation, 90)
  assert.equal(saved.imports.length, 0)
  const output: Buffer = await downloadImage()
  assert.ok(output.readUInt32BE(16) > 0)
  await page.reload()
  await page.locator("canvas").first().waitFor()
  assert.deepEqual(await save(), saved)
}

/**
 * Check the five filters and leave the tree group selected.
 *
 * @returns Resolves after checking the outdoor designs in the gallery.
 */
async function outdoorFilters(): Promise<void> {
  const cards: Locator = page.locator(".asset")
  await page.getByPlaceholder("Search assets").fill("outside")
  assert.equal(await cards.count(), OUTDOOR_CATEGORIES.length * DESIGNS_PER_OUTDOOR_CATEGORY)
  for (const category of OUTDOOR_CATEGORIES) {
    await click("Filter categories")
    await click(category)
    assert.equal(await cards.count(), DESIGNS_PER_OUTDOOR_CATEGORY)
  }
}

/**
 * Place a tree over grass using the actual search, category menu and layer controls.
 *
 * @returns Resolves after checking the exported scene and its autosave.
 */
async function outdoors(): Promise<void> {
  await click("Project menu")
  await click("New project")
  await enterProject()
  const canvas: Locator = page.locator("canvas").first()
  await click("Grass")
  await canvas.click()
  await click("Add layer")
  await outdoorFilters()
  await click("Oak tree")
  await click("Rotate right")
  await canvas.click()
  const scene: Project = await save()
  assert.deepEqual(
    scene.layers.map((layer) => layer.tiles.map((tile) => tile.assetId)),
    [["terrain-grass"], ["tree-oak"]],
  )
  const grass: Tile = scene.layers[0].tiles[0]
  const tree: Tile = scene.layers[1].tiles[0]
  assert.deepEqual([tree.x, tree.y, tree.rotation], [grass.x, grass.y, 90])
  assert.equal(scene.imports.length, 0)
  const output: Buffer = await downloadImage()
  assert.ok(output.readUInt32BE(PNG_HEIGHT_OFFSET) > scene.tileSize)
  await page.reload()
  await canvas.waitFor()
  assert.deepEqual(await save(), scene)
}

/**
 * Place a rotated marker over equipment and verify both layers survive an export and reload.
 *
 * @returns Resolves after checking the project and rendered bounds.
 */
async function overlayLayer(): Promise<void> {
  await click("Project menu")
  await click("New project")
  await enterProject()
  const canvas: Locator = page.locator("canvas").first()
  await click("Edge gateway")
  await canvas.click()
  const bare: Buffer = await downloadImage()
  await click("Add layer")
  await click("Filter categories")
  await click("IoT overlays")
  assert.equal(await page.locator(".asset").count(), OVERLAY_COUNT)
  await click("Wi-Fi signal")
  await click("Rotate right")
  await canvas.click({ button: "right" })
  const scene: Project = await save()
  const gateway: Tile = scene.layers[0].tiles[0]
  const marker: Tile = scene.layers[1].tiles[0]
  assert.deepEqual(
    scene.layers.map((layer) => layer.tiles.length),
    [1, 1],
  )
  assert.equal(gateway.assetId, "iot-gateway")
  assert.deepEqual([marker.assetId, marker.x, marker.y, marker.rotation], ["overlay-wifi", gateway.x, gateway.y, 90])
  assert.deepEqual(scene.imports, [])
  const annotated: Buffer = await downloadImage()
  assert.ok(annotated.readUInt32BE(PNG_HEIGHT_OFFSET) > bare.readUInt32BE(PNG_HEIGHT_OFFSET))
  await click("Hide Layer 2")
  assert.deepEqual(await downloadImage(), bare)
  await click("Show Layer 2")
  await page.getByText("Saved locally", { exact: true }).waitFor()
  await page.reload()
  await canvas.waitFor()
  assert.deepEqual(await save(), scene)
}

/** Exercise palette controls for brush and selected tube, undo and autosave. */
async function tubes(): Promise<void> {
  await click("Filter categories")
  await click("Flow tubes")
  assert.equal(await page.locator(".asset").count(), 6)
  await click("Straight tube")
  await click("Red tube")
  await click("Rotate right")
  await page.locator("canvas").first().click()
  const placed: Project = await save()
  const tile: Tile = placed.layers[0].tiles.at(-1)!
  assert.equal(tile.assetId, "tube-straight")
  assert.equal(tile.tubeColor, "red")
  assert.equal(tile.rotation, 90)
  await click("Select")
  await click("Purple tube")
  const changed: Project = await save()
  assert.equal(changed.layers[0].tiles.at(-1)?.tubeColor, "purple")
  await click("Undo")
  assert.deepEqual(await save(), placed)
  await click("Redo")
  await page.getByText("Saved locally", { exact: true }).waitFor()
  await page.reload()
  await page.locator("canvas").first().waitFor()
  assert.deepEqual(await save(), changed)
}

/** Check the loading yard, German lookup and a rotated warehouse wall in the editor. */
async function freight(): Promise<void> {
  await click("Project menu")
  await click("Load warehouse example")
  await enterProject()
  const scene: Project = await save()
  assert.equal(scene.name, "Warehouse yard")
  const tiles: Tile[] = scene.layers.flatMap((layer) => layer.tiles)
  assert.ok(tiles.some((tile) => tile.assetId === "dock-open"))
  assert.ok(tiles.some((tile) => tile.assetId === "lkw-curtainsider"))
  const image: Buffer = await downloadImage()
  assert.ok(image.readUInt32BE(16) > scene.tileSize)
  const search: Locator = page.getByPlaceholder("Search assets")
  await search.fill("LKW")
  assert.equal(await page.locator(".asset").count(), 12)
  await search.fill("Laderampe")
  await page.getByRole("button", { name: "Open dock", exact: true }).waitFor()
  await search.fill("")
  await click("Filter categories")
  await click("Trucks & bays")
  assert.equal(await page.locator(".asset").count(), 12)
  await click("Container truck")
  await page.getByText(/one cell in front of the dock/).waitFor()
  await click("Open dock")
  await page.getByText(/in place of a wall panel/).waitFor()
  await click("Delivery bay")
  await click("Rotate right")
  await page.locator("canvas").first().click()
  const changed: Project = await save()
  const placement: Tile = changed.layers.at(-1)!.tiles.at(-1)!
  assert.equal(placement.assetId, "delivery-bay")
  assert.equal(placement.rotation, 90)
  await page.reload()
  await page.locator("canvas").first().waitFor()
  assert.deepEqual(await save(), changed)
}

/** Exercise both robot groups and preserve the rotated models in a downloaded project. */
async function robots(): Promise<void> {
  const search: Locator = page.getByPlaceholder("Search assets")
  await search.fill("logistics robot")
  assert.equal(await page.locator(".asset").count(), 7)
  await search.fill("")
  const canvas: Locator = page.locator("canvas").first()
  for (const [group, title, size] of [
    ["Industrial robots", "Cobot", 6],
    ["Logistics robots", "AGV forklift", 7],
  ] as const) {
    await click("Filter categories")
    await click(group)
    assert.equal(await page.locator(".asset").count(), size)
    await click(title)
    await click("Rotate left")
    await canvas.click()
  }
  const placed: Tile[] = (await save()).layers.at(-1)!.tiles.slice(-2)
  assert.deepEqual(
    placed.map((tile) => [tile.assetId, tile.rotation]),
    [
      ["robot-cobot", 270],
      ["agv-forklift", 270],
    ],
  )
  await downloadImage()
}

/** Verify mobile access to both panels and icon-only export. */
async function compactWorkspace(): Promise<void> {
  await page.setViewportSize({ width: 390, height: 844 })
  await click("Library")
  await click("Straight belt")
  await click("Layers")
  await click("Close inspector")
  await click("Export")
  await click("Close")
}

try {
  const response = await page.goto(ADDRESS)
  assert.ok(response?.ok(), "Editor did not load")
  await page.locator("canvas").first().waitFor()
  assert.equal(await page.locator(".brand").innerText(), "Isometric Tiles")
  assert.equal(await page.title(), "Factory Floor · Isometric Tiles")
  await exerciseTools()
  await layers()
  await paintAndImport()
  await downloadImage()
  await reloadLatest()
  await expansion()
  await tubes()
  await outdoors()
  await overlayLayer()
  await freight()
  await robots()
  await largeScene()
  await compactWorkspace()
  assert.deepEqual(errors, [])
  console.log("Editor interaction and download checks passed")
} finally {
  await browser.close()
}
