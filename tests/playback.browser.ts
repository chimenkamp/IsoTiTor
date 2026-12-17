import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { isDeepStrictEqual } from "node:util"
import { chromium, type Browser, type Download, type Locator, type Page } from "playwright"
import type { Project } from "../src/types"

const HOME: string = process.env.EDITOR_URL ?? "http://127.0.0.1:8000/"
const DIRECT: string = new URL("?project=smart-iot-warehouse-v2", HOME).href
const ORIGINAL: string = "Smart IoT Warehouse 2"
const COPY: string = "Imported route demo"
const DESKTOP: { width: number; height: number } = { width: 1440, height: 900 }
const MOBILE: { width: number; height: number } = { width: 390, height: 844 }
const TIMEOUT_MS: number = 12000
const SAMPLE_MS: number = 150
const STILL_MS: number = 500
const MIN_DISTINCT_FRAMES: number = 3
const PLAY: string = "Play routes"
const PAUSE: string = "Pause routes"
const RESET: string = "Reset routes"

/** Locate a visible toolbar action by the name announced to assistive technology. */
function button(page: Page, name: string): Locator {
  return page.getByRole("button", { name, exact: true }).filter({ visible: true })
}

/** Compare the backing pixels alone, excluding the toolbar, cursor and notices. */
async function frame(page: Page): Promise<string> {
  return page.getByLabel("Isometric canvas", { exact: true }).evaluate(async (canvas: HTMLCanvasElement) => {
    // Direct repeated pixel reads can switch Chrome's editor canvas to a different rasterizer.
    const snapshot: HTMLCanvasElement = document.createElement("canvas")
    snapshot.width = canvas.width
    snapshot.height = canvas.height
    const context: CanvasRenderingContext2D | null = snapshot.getContext("2d", { willReadFrequently: true })
    if (!context) throw new Error("Missing editor canvas context")
    context.drawImage(canvas, 0, 0)
    const pixels: ImageData = context.getImageData(0, 0, canvas.width, canvas.height)
    const digest: ArrayBuffer = await crypto.subtle.digest("SHA-256", pixels.data)
    return new Uint8Array(digest).join(",")
  })
}

/** Require successive changes so that a one-time selection change cannot pass for movement. */
async function play(page: Page, before: string): Promise<void> {
  await button(page, PLAY).click()
  await button(page, PAUSE).waitFor()
  assert.equal(await button(page, "Pan").getAttribute("aria-pressed"), "true")
  const frames: Set<string> = new Set([before])
  const deadline: number = Date.now() + TIMEOUT_MS
  while (frames.size < MIN_DISTINCT_FRAMES && Date.now() < deadline) {
    await page.waitForTimeout(SAMPLE_MS)
    frames.add(await frame(page))
  }
  assert.equal(frames.size, MIN_DISTINCT_FRAMES, "The editor canvas did not animate")
}

/** Confirm the paused transport and a stable canvas for several animation intervals. */
async function still(page: Page): Promise<string> {
  await button(page, PLAY).hover()
  const paused: string = await frame(page)
  await page.waitForTimeout(STILL_MS)
  assert.equal(await frame(page), paused, "Routes advanced while paused")
  return paused
}

/** Read the real project download, retaining its original bytes for import. */
async function download(page: Page): Promise<Buffer> {
  await page.getByText("Saved locally", { exact: true }).waitFor()
  const pending: Promise<Download> = page.waitForEvent("download")
  await page.keyboard.press("Meta+s")
  const file: Download = await pending
  return readFile(await file.path())
}

/** Detect any changes to the saved layers, route data or tile positions. */
async function unchanged(page: Page, expected: Project): Promise<void> {
  const current: Project = JSON.parse((await download(page)).toString("utf8"))
  assert.ok(isDeepStrictEqual(current, expected), "Playback changed the downloaded project")
}

/** Exercise pause, resume and reset while comparing downloads with the untouched project. */
async function playback(page: Page, project: Project): Promise<void> {
  const initial: string = await still(page)
  await play(page, initial)
  await unchanged(page, project)
  await button(page, PAUSE).click()
  const paused: string = await still(page)
  assert.notEqual(paused, initial, "Pause rewound to the start")
  await unchanged(page, project)
  await play(page, paused)
  await button(page, RESET).click()
  assert.equal(await button(page, "Select").getAttribute("aria-pressed"), "true")
  assert.equal(await still(page), initial, "Reset did not restore the starting positions")
  await unchanged(page, project)
}

/** Import the downloaded JSON through the normal project form under a new name. */
async function importCopy(page: Page, buffer: Buffer): Promise<void> {
  const previous: string = page.url()
  await page.locator('input[accept*="application/json"]').setInputFiles({
    name: "warehouse.json",
    mimeType: "application/json",
    buffer,
  })
  await page.getByLabel("Name", { exact: true }).fill(COPY)
  await button(page, "Continue").click()
  await page.waitForURL((next) => next.href !== previous)
  await page.getByRole("dialog").waitFor({ state: "hidden" })
  await page.locator(".project-menu .trigger").getByText(COPY, { exact: true }).waitFor()
}

/** Check each transport control remains clickable in a narrow workspace. */
async function mobile(page: Page): Promise<void> {
  await page.setViewportSize(MOBILE)
  const initial: string = await still(page)
  await play(page, initial)
  await button(page, PAUSE).click()
  await still(page)
  await button(page, RESET).click()
  assert.equal(await still(page), initial, "Reset failed in the narrow workspace")
}

/** Exercise a complete trip and verify that route visibility affects playback immediately. */
async function routeMonitor(page: Page, expected: Project): Promise<void> {
  const displays: Locator = page.locator(".trip span")
  assert.deepEqual(await displays.allTextContents(), ["Ready", "Ready", "Ready", "Ready"])
  await button(page, PLAY).click()
  for (const phase of ["Delivering", "Unloading", "Returning", "Loading"]) {
    await displays.first().getByText(phase, { exact: true }).waitFor()
  }
  await button(page, "Select").click()
  await button(page, PLAY).waitFor()
  await button(page, PLAY).click()
  await button(page, "Hide Robot routes").click()
  await page.getByRole("group", { name: "Robot playback" }).waitFor({ state: "detached" })
  await button(page, "Show Robot routes").click()
  await button(page, PLAY).waitFor()
  await unchanged(page, expected)
}

/** Open a fresh Chrome profile and exercise both the example and a separate JSON copy. */
async function run(): Promise<void> {
  const browser: Browser = await chromium.launch({ channel: "chrome" })
  try {
    const page: Page = await browser.newPage({ viewport: DESKTOP })
    const errors: Error[] = []
    page.on("pageerror", (error: Error) => errors.push(error))
    page.setDefaultTimeout(TIMEOUT_MS)
    const response = await page.goto(DIRECT)
    assert.ok(response?.ok(), "Editor did not load")
    await button(page, PLAY).waitFor()
    const buffer: Buffer = await download(page)
    const project: Project = JSON.parse(buffer.toString("utf8"))
    assert.equal(project.name, ORIGINAL)
    await playback(page, project)
    await routeMonitor(page, project)
    await importCopy(page, buffer)
    await playback(page, { ...project, name: COPY })
    await mobile(page)
    assert.deepEqual(errors, [])
    console.log("Warehouse route playback, unchanged JSON, imported copy and mobile controls passed")
  } finally {
    await browser.close()
  }
}

await run()
