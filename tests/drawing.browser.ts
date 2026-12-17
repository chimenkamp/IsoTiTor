import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { chromium, type Browser, type Locator, type Page } from "playwright"
import { projectPoint } from "../src/grid"
import type { Point, Rect } from "../src/types"

const ADDRESS: string = process.env.EDITOR_URL ?? "http://127.0.0.1:8000/"
const SCREEN: Pick<Rect, "width" | "height"> = { width: 1440, height: 900 }
const TIMEOUT_MS: number = 10000
const TILE_WIDTH: number = 128
const ORIGIN: Point = { x: 0, y: 0 }
const END: Point = { x: 3, y: 0 }
const GRAVEL_END: Point = { x: 0, y: -3 }
const RIGHT: { button: "right" } = { button: "right" }
let browser: Browser
let page: Page
let canvas: Locator
let center: Point

/**
 * Find a toolbar or library action by its accessible label.
 *
 * @param name Label displayed in the editor.
 * @returns Visible control.
 */
function button(name: string): Locator {
  return page.getByRole("button", { name, exact: true }).filter({ visible: true })
}

/**
 * Open the production editor in a disposable browser profile.
 *
 * @returns Resolves after the editor is ready.
 */
async function open(): Promise<void> {
  browser = await chromium.launch({ channel: "chrome" })
  page = await browser.newPage({ viewport: SCREEN })
  page.setDefaultTimeout(TIMEOUT_MS)
  await page.goto(ADDRESS)
  canvas = page.getByLabel("Isometric canvas")
  await canvas.waitFor()
}

/**
 * Start each check with an empty document, no selection and the grid centered.
 *
 * @returns Resolves once the new project has replaced the previous workspace.
 */
async function blank(): Promise<void> {
  const previous: string = page.url()
  await button("Project menu").click()
  await button("New project").click()
  await button("Continue").click()
  await page.waitForURL((next) => next.href !== previous)
  await page.getByRole("dialog").waitFor({ state: "hidden" })
  const bounds: Rect | null = await canvas.boundingBox()
  assert.ok(bounds)
  center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }
}

/**
 * Move to an exact grid cell in the starting viewport.
 *
 * @param cell Target grid location.
 * @returns Resolves after a single pointer sample.
 */
async function pointAt(cell: Point): Promise<void> {
  const offset: Point = projectPoint(cell, TILE_WIDTH)
  await page.mouse.move(center.x + offset.x, center.y + offset.y)
}

/**
 * Check that the entire primary drag translated the camera without editing the model.
 *
 * @returns Resolves after placing a single tile at the translated origin.
 */
async function commandPan(): Promise<void> {
  await button("Concrete floor").click()
  await pointAt(ORIGIN)
  await page.keyboard.down("Meta")
  try {
    assert.equal(await button("Pan").getAttribute("aria-pressed"), "true")
    assert.equal(await canvas.evaluate((surface) => getComputedStyle(surface).cursor), "grab")
    await page.mouse.down()
    await pointAt(END)
    await page.mouse.up()
  } finally {
    await page.keyboard.up("Meta")
  }
  assert.equal(await button("Place tile").getAttribute("aria-pressed"), "true")
  assert.ok(await button("Undo").isDisabled())
  await page.mouse.down()
  await page.mouse.up()
  await button("Select").click()
  assert.equal(await page.getByLabel("Grid X").inputValue(), "0")
  assert.equal(await page.getByLabel("Grid Y").inputValue(), "0")
}

/**
 * Keep pan keys independent, respect focus changes and prevent modified drags from drawing.
 *
 * @returns Resolves after checking the temporary tool and edit history.
 */
async function temporaryTool(): Promise<void> {
  await button("Eraser").click()
  await page.keyboard.down("Space")
  await page.keyboard.down("Meta")
  await page.keyboard.up("Space")
  assert.equal(await button("Pan").getAttribute("aria-pressed"), "true")
  const search: Locator = page.getByPlaceholder("Search assets")
  await search.focus()
  await page.keyboard.up("Meta")
  assert.equal(await button("Eraser").getAttribute("aria-pressed"), "true")
  await page.keyboard.down("Meta")
  assert.equal(await button("Eraser").getAttribute("aria-pressed"), "true")
  await page.keyboard.up("Meta")
  await button("Concrete floor").click()
  await page.keyboard.down("Control")
  await pointAt(ORIGIN)
  await page.mouse.down(RIGHT)
  await pointAt(END)
  await page.mouse.up(RIGHT)
  await page.keyboard.up("Control")
  assert.ok(await button("Undo").isDisabled())
  assert.equal(await button("Place tile").getAttribute("aria-pressed"), "true")
}

/**
 * Check the selected placement takes precedence over the last library stamp.
 *
 * @returns Resolves after inspecting both a tap and a sparse stroke.
 */
async function selectedTube(): Promise<void> {
  await button("Straight tube").click()
  await canvas.click()
  await button("Select").click()
  await button("Purple tube").click()
  await button("Rotate right").click()
  await pointAt(END)
  await page.mouse.down(RIGHT)
  await page.mouse.up(RIGHT)
  assert.equal(await page.getByLabel("Grid X").inputValue(), String(END.x))
  assert.equal(await button("Purple tube").getAttribute("aria-pressed"), "true")
  assert.equal(await page.locator(".segments output").textContent(), "90°")
  await button("Undo").click()
  await pointAt({ x: 1, y: 0 })
  await page.mouse.down(RIGHT)
  await pointAt(END)
  await page.mouse.up(RIGHT)
  assert.equal(await page.locator(".layer.active small").textContent(), "4")
  assert.equal(await button("Purple tube").getAttribute("aria-pressed"), "true")
  assert.equal(await button("Select").getAttribute("aria-pressed"), "true")
  await page.keyboard.press("Meta+z")
  assert.equal(await page.locator(".layer.active small").textContent(), "1")
}

/**
 * Repeat a stamp with each button and verify that undo removes the original.
 *
 * @returns Resolves after checking the layer and its history.
 */
async function repeatedStamp(): Promise<void> {
  const count: Locator = page.locator(".layer.active small")
  await button("Concrete floor").click()
  await canvas.click()
  await canvas.click()
  await button("Select").click()
  await canvas.click(RIGHT)
  assert.equal(await count.textContent(), "1")
  await button("Undo").click()
  assert.equal(await count.textContent(), "0")
  assert.ok(await button("Undo").isDisabled())
}

/**
 * Finish a brush stroke on an existing tile, then try the occupied cell after undo.
 *
 * @returns Resolves after checking selection and redo of the partial stroke.
 */
async function partialStroke(): Promise<void> {
  const count: Locator = page.locator(".layer.active small")
  const gridX: Locator = page.getByLabel("Grid X")
  await button("Concrete floor").click()
  await pointAt(END)
  await page.mouse.down()
  await page.mouse.up()
  await button("Brush").click()
  await pointAt(ORIGIN)
  await page.mouse.down()
  await pointAt(END)
  await page.mouse.up()
  await button("Select").click()
  assert.equal(await count.textContent(), String(END.x + 1))
  assert.equal(await gridX.inputValue(), String(END.x - 1))
  await button("Undo").click()
  assert.equal(await count.textContent(), "1")
  await pointAt(END)
  await page.mouse.down(RIGHT)
  await page.mouse.up(RIGHT)
  assert.ok(await button("Redo").isEnabled())
  await button("Redo").click()
  assert.equal(await count.textContent(), String(END.x + 1))
  assert.equal(await gridX.inputValue(), String(END.x - 1))
}

/**
 * Allow distinct rotations, colors and layers while rejecting edits that would duplicate a tube.
 *
 * @returns Resolves after inspecting both layers and the selected tube.
 */
async function tubeVariants(): Promise<void> {
  await button("Straight tube").click()
  await canvas.click()
  await button("Rotate right").click()
  await canvas.click()
  await button("Purple tube").click()
  await canvas.click()
  await button("Add layer").click()
  await canvas.click()
  assert.deepEqual(await page.locator(".layer small").allTextContents(), ["1", "3"])
  await button("Undo").click()
  await button("Undo").click()
  await button("Select").click()
  await button("Blue tube").click()
  assert.equal(await button("Purple tube").getAttribute("aria-pressed"), "true")
  await button("Undo").click()
  await button("Rotate left").click()
  assert.equal(await page.locator(".segments output").textContent(), "90°")
}

/**
 * Try moving a neighbor onto the original floor through each position control.
 *
 * @returns Resolves after checking the rejected moves and duplicate left history intact.
 */
async function occupiedDestination(): Promise<void> {
  const gridX: Locator = page.getByLabel("Grid X")
  const count: Locator = page.locator(".layer.active small")
  await button("Concrete floor").click()
  await canvas.click()
  await button("Select").click()
  await button("Duplicate").click()
  await pointAt({ x: 1, y: 0 })
  await page.mouse.down()
  await pointAt(ORIGIN)
  await page.mouse.up()
  assert.equal(await gridX.inputValue(), "1")
  await page.keyboard.press("ArrowLeft")
  assert.equal(await gridX.inputValue(), "1")
  await gridX.fill("0")
  await gridX.press("Enter")
  assert.equal(await gridX.inputValue(), "1")
  await canvas.click()
  await button("Duplicate").click()
  assert.equal(await count.textContent(), "2")
  assert.equal(await gridX.inputValue(), "0")
  await button("Undo").click()
  assert.equal(await count.textContent(), "1")
}

/**
 * Capture the artwork and grid without the floating toolbars.
 *
 * @returns The rendered canvas as a lossless PNG.
 */
async function canvasImage(): Promise<string> {
  return canvas.evaluate((surface: HTMLCanvasElement): string => surface.toDataURL())
}

/**
 * Compare the same run of gravel drawn toward and away from the camera.
 *
 * @returns Resolves after checking live drawing, individual stamps and the occupied cursor.
 */
async function gravelDirection(): Promise<void> {
  await button("Gravel").click()
  await pointAt(GRAVEL_END)
  await page.mouse.down(RIGHT)
  await pointAt(ORIGIN)
  await page.mouse.up(RIGHT)
  await button("Undo").hover()
  const forward: string = await canvasImage()
  await button("Undo").click()
  await button("Brush").click()
  await pointAt(ORIGIN)
  await page.mouse.down()
  await pointAt(GRAVEL_END)
  const preview: string = await canvasImage()
  await page.mouse.up()
  assert.ok(preview === forward, "The reverse brush preview exposed side faces")
  assert.ok((await canvasImage()) === forward, "The cursor painted over an occupied cell")
  await button("Undo").click()
  await button("Place tile").click()
  for (let y: number = ORIGIN.y; y >= GRAVEL_END.y; y--) {
    await pointAt({ x: ORIGIN.x, y })
    await page.mouse.down()
    await page.mouse.up()
  }
  await button("Undo").hover()
  assert.ok((await canvasImage()) === forward, "Reverse stamps left seams between gravel tiles")
}

/**
 * Ensure Escape clears quick drawing and only the canvas consumes the browser menu.
 *
 * @returns Resolves once both context menus have been observed.
 */
async function deselected(): Promise<void> {
  await button("Concrete floor").click()
  await page.keyboard.press("Escape")
  await page.evaluate(() => {
    document.addEventListener("contextmenu", (event) => {
      document.body.dataset.menuPrevented = String(event.defaultPrevented)
    })
  })
  await canvas.click(RIGHT)
  assert.ok(await button("Undo").isDisabled())
  assert.equal(await page.locator("body").getAttribute("data-menu-prevented"), "true")
  await page.getByPlaceholder("Search assets").click(RIGHT)
  assert.equal(await page.locator("body").getAttribute("data-menu-prevented"), "false")
}

before(open)
beforeEach(blank)
after(() => browser?.close())
test("Command temporarily switches from stamp to pan and keeps the original grid anchor", commandPan)
test("pan modifiers respect input focus, take precedence over drawing and release independently", temporaryTool)
test("right-click and right-drag copy the selected tube, respecting its rotation and color", selectedTube)
test("repeating a stamp in the same layer adds no tile or undo step", repeatedStamp)
test("a partly occupied stroke selects its last new tile and redoes in one step", partialStroke)
test("tube variants may share a cell but edits cannot create an identical tube", tubeVariants)
test("dragging, nudging, entering coordinates and duplicating respect occupied destinations", occupiedDestination)
test("gravel has the same edges in both brush directions and with separate stamps", gravelDirection)
test("deselection prevents right-click edits and context menus stay local to the canvas", deselected)
