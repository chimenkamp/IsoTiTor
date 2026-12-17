import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { after, before, test } from "node:test"
import {
  chromium,
  type Browser,
  type Download,
  type FileChooser,
  type Locator,
  type Page,
  type Request,
  type Route,
} from "playwright"
import { preview, type PreviewServer } from "vite"
import { catalog, readProject } from "../src/project"
import type { Project } from "../src/types"

const BASE: string = "/IsoTiTor/"
const PUBLIC_URL: string = "https://chimenkamp.github.io/IsoTiTor/"
const TITLE: string = "Free Isometric Tile Editor · Isometric Tiles"
const HOST: string = "127.0.0.1"
const PORT: number = 5197
const ADDRESS: string = `http://${HOST}:${PORT}${BASE}`
const FACTORY: string = "Factory Floor"
const WAREHOUSE: string = "Smart IoT Warehouse 2"
const CUSTOM: string = "Packing line"
const TIMEOUT_MS: number = 20000
const MOBILE: { width: number; height: number } = { width: 390, height: 844 }
const COMPACT_WIDTHS: number[] = [320, 390, 781, 981]
const PARALLEL_LIMIT: number = 12
const RETRY_LIMIT: number = 2
const UNAVAILABLE: number = 503
const PICNIC: string = "tiles/park-picnic--r000.png"
const BELT: string = "isometric-factory-kit/png/conveyors/belt-straight-x--r000.png"
let server: PreviewServer
let browser: Browser
let page: Page
const failures: string[] = []
const images: Set<string> = new Set()
const pending: Set<Request> = new Set()
let peak: number = 0

/** Measure the browser's outstanding PNG requests during a cold load. */
function track(request: Request): void {
  if (!request.url().endsWith(".png")) return
  pending.add(request)
  peak = Math.max(peak, pending.size)
}

/** Mount only the static build beneath a repository path, without SPA fallbacks. */
async function openPages(): Promise<void> {
  server = await preview({
    base: BASE,
    appType: "mpa",
    build: { outDir: "dist-pages" },
    preview: { host: HOST, port: PORT, strictPort: true },
  })
  browser = await chromium.launch({ channel: "chrome" })
  page = await browser.newPage()
  page.setDefaultTimeout(TIMEOUT_MS)
  page.on("request", track)
  page.on("requestfinished", (request: Request) => pending.delete(request))
  page.on("requestfailed", (request: Request) => pending.delete(request))
  page.on("pageerror", (error: Error) => failures.push(error.message))
  page.on("response", (response) => {
    const url: string = response.url()
    if (!url.startsWith(ADDRESS) || response.status() >= 400) failures.push(url)
    if (url.endsWith(".png")) images.add(url)
  })
  await page.goto(ADDRESS)
  assert.deepEqual(failures, [])
  await ready(FACTORY)
}

/** Stop the browser and release the preview port even on failure. */
async function closePages(): Promise<void> {
  await browser?.close()
  await server?.close()
}

/** Wait for the new workspace to finish loading its artwork. */
async function ready(name: string): Promise<void> {
  await page.locator(".project-menu .trigger").getByText(name, { exact: true }).waitFor()
  assert.equal(await page.title(), TITLE + " · " + name)
  assert.equal(page.url(), ADDRESS)
}

/** Activate a visible UI command, including icon-only controls. */
async function click(name: string): Promise<void> {
  await page.getByRole("button", { name, exact: true }).click()
}

/** Read the real file delivered by the browser and check the local editor accepts it. */
async function download(shortcut: boolean = false): Promise<Project> {
  const pending: Promise<Download> = page.waitForEvent("download")
  if (shortcut) await page.keyboard.press("Control+s")
  else await click("Download JSON")
  const file: Download = await pending
  const project: Project = readProject(JSON.parse(await readFile(await file.path(), "utf8")))
  assert.equal(file.suggestedFilename(), project.name + ".json")
  return project
}

/** Check the complete kit, license files and both editable examples on a project site. */
async function examples(): Promise<void> {
  const expected: string[] = catalog([]).flatMap((asset) =>
    asset.orientations.map((view) => ADDRESS + view.png.slice(1)),
  )
  assert.deepEqual(images, new Set(expected))
  for (const name of ["LICENSE", "THIRD_PARTY_NOTICES.txt"]) {
    const response: Response = await fetch(ADDRESS + name)
    assert.equal(await response.text(), await readFile(name === "LICENSE" ? name : "public/" + name, "utf8"))
  }
  assert.equal(await page.getByRole("button", { name: "Projects", exact: true }).count(), 0)
  await click("Project menu")
  assert.equal(await page.getByText("Manage projects").count(), 0)
  assert.equal(await page.getByText("Duplicate project").count(), 0)
  await click(WAREHOUSE)
  await click("Continue")
  await ready(WAREHOUSE)
  await click("Play routes")
  await click("Reset routes")
  await click("Project menu")
  await click(FACTORY)
  await click("Continue")
  await ready(FACTORY)
}

/** Confirm replacement is explicit and the user can keep editing after cancelling. */
async function newProject(): Promise<void> {
  await click("Add layer")
  await click("Project menu")
  await click("New project")
  await page.getByText(/replace your current edits/i).waitFor()
  await click("Close")
  await click("Undo")
  await click("Project menu")
  await click("New project")
  const name: Locator = page.getByRole("dialog").getByRole("textbox")
  await name.fill("  ")
  assert.ok(await page.getByRole("button", { name: "Continue" }).isDisabled())
  await name.fill(CUSTOM)
  await click("Continue")
  await ready(CUSTOM)
  await click("Forklift")
  await page.getByLabel("Isometric canvas").click()
}

/** Exercise bad input and a valid round trip without ever writing to origin storage. */
async function files(): Promise<void> {
  await newProject()
  const project: Project = await download()
  assert.equal(project.name, CUSTOM)
  assert.deepEqual(
    project.layers.flatMap((layer) => layer.tiles.map((tile) => tile.assetId)),
    ["forklift"],
  )
  const input: Locator = page.locator('input[accept*="application/json"]')
  await input.setInputFiles({ name: "bad.json", mimeType: "application/json", buffer: Buffer.from("{}") })
  await page.getByText("This file is not a valid Isometric Tiles project.").waitFor()
  await ready(CUSTOM)
  await click("Project menu")
  await click(FACTORY)
  assert.equal(await page.getByText(/replace your current edits/i).count(), 0)
  await click("Continue")
  await ready(FACTORY)
  const picker: Promise<FileChooser> = page.waitForEvent("filechooser")
  await click("Project menu")
  await click("Open project")
  await (
    await picker
  ).setFiles({
    name: "packing.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(project)),
  })
  await click("Continue")
  await ready(CUSTOM)
  assert.deepEqual(await download(true), project)
  await click("Star Forklift")
  assert.equal(await page.evaluate(() => localStorage.length), 0)
  assert.deepEqual(await page.evaluate(() => indexedDB.databases()), [])
  await page.reload()
  await ready(FACTORY)
  assert.deepEqual(failures, [])
}

/** Keep the menu and download controls inside the viewport with a long project name. */
async function compactHeader(): Promise<void> {
  await page.setViewportSize(MOBILE)
  await click("Project menu")
  await click(WAREHOUSE)
  await click("Continue")
  await ready(WAREHOUSE)
  assert.equal((await download()).name, WAREHOUSE)
  for (const width of COMPACT_WIDTHS) {
    await page.setViewportSize({ ...MOBILE, width })
    await click("Project menu")
    const menu: { x: number; width: number } | null = await page.locator(".project-menu .popover").boundingBox()
    assert.ok(menu && menu.x >= 0 && menu.x + menu.width <= width, `Menu clipped at ${width}px`)
    assert.equal(await page.locator("header").evaluate((element) => element.scrollWidth), width)
    await click("Project menu")
  }
  assert.deepEqual(failures, [])
}

/** Prevent the editor from requesting the entire library at once. */
function boundedRequests(): void {
  assert.ok(peak > 0 && peak <= PARALLEL_LIMIT, `Peak simultaneous image requests: ${peak}`)
}

/** Return the observed Pages error for a single image, then let Chrome fetch the real PNG. */
async function unavailableTile(path: string, failures: number): Promise<void> {
  const tab: Page = await browser.newPage()
  tab.setDefaultTimeout(TIMEOUT_MS)
  let attempts: number = 0
  await tab.route(ADDRESS + path, async (route: Route): Promise<void> => {
    attempts++
    if (attempts <= failures) {
      await route.fulfill({ status: UNAVAILABLE, contentType: "text/html", body: "Service Unavailable" })
    } else await route.continue()
  })
  try {
    await tab.goto(ADDRESS, { waitUntil: "domcontentloaded" })
    await tab.locator('canvas, [role="alert"]').first().waitFor()
    assert.equal(attempts, RETRY_LIMIT + 1)
    if (failures > RETRY_LIMIT) {
      assert.ok((await tab.getByRole("alert").innerText()).includes(path))
      assert.equal(await tab.locator("canvas").count(), 0)
    } else {
      await tab.getByLabel("Isometric canvas").waitFor()
      assert.equal(await tab.getByRole("alert").count(), 0)
      assert.equal(await tab.locator(".asset").count(), catalog([]).length)
    }
  } finally {
    await tab.close()
  }
}

/** Check the published HTML before JavaScript or the artwork loader can run. */
async function searchPreview(): Promise<void> {
  const tab: Page = await browser.newPage({ javaScriptEnabled: false })
  try {
    await tab.goto(ADDRESS)
    assert.equal(await tab.title(), TITLE)
    assert.equal(await tab.locator("h1").innerText(), "Free isometric tile editor")
    assert.match((await tab.locator('meta[name="description"]').getAttribute("content")) ?? "", /warehouse/i)
    assert.equal(await tab.locator('link[rel="canonical"]').getAttribute("href"), PUBLIC_URL)
    assert.equal(await tab.locator('meta[property="og:url"]').getAttribute("content"), PUBLIC_URL)
    const previewURL: string = PUBLIC_URL + "editor.png"
    assert.equal(await tab.locator('meta[property="og:image"]').getAttribute("content"), previewURL)
    const screenshot: Response = await fetch(ADDRESS + "editor.png")
    assert.deepEqual(Buffer.from(await screenshot.arrayBuffer()), await readFile("docs/editor.png"))
    const data: { url: string; isAccessibleForFree: boolean; screenshot: string } = JSON.parse(
      await tab.locator('script[type="application/ld+json"]').innerText(),
    )
    assert.equal(data.url, PUBLIC_URL)
    assert.equal(data.isAccessibleForFree, true)
    assert.equal(data.screenshot, previewURL)
  } finally {
    await tab.close()
  }
}

before(openPages)
after(closePages)
test("Pages describes the free editor without JavaScript", searchPreview)
test("Pages limits concurrent artwork requests", boundedRequests)
test("Pages recovers when a tile returns temporary HTTP 503 errors", () => unavailableTile(PICNIC, RETRY_LIMIT))
test("Pages stops retrying and names a persistently failing tile", () => unavailableTile(BELT, RETRY_LIMIT + 1))
test("Pages serves all views under a repository path and opens both examples", examples)
test("Pages edits and exchanges JSON without storing projects or favorites", files)
test("Pages file controls fit small screens", compactHeader)
