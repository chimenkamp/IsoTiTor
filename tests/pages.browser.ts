import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { after, before, test } from "node:test"
import { chromium, type Browser, type Download, type FileChooser, type Locator, type Page } from "playwright"
import { preview, type PreviewServer } from "vite"
import { catalog, readProject } from "../src/project"
import type { Project } from "../src/types"

const BASE: string = "/sample-repository/"
const HOST: string = "127.0.0.1"
const PORT: number = 5197
const ADDRESS: string = `http://${HOST}:${PORT}${BASE}`
const FACTORY: string = "Factory Floor"
const WAREHOUSE: string = "Smart IoT Warehouse 2"
const CUSTOM: string = "Packing line"
const TIMEOUT_MS: number = 20000
const MOBILE: { width: number; height: number } = { width: 390, height: 844 }
const COMPACT_WIDTHS: number[] = [320, 390, 781, 981]
let server: PreviewServer
let browser: Browser
let page: Page
const failures: string[] = []
const images: Set<string> = new Set()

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
  assert.equal(await page.title(), name + " · Isometric Tiles")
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

before(openPages)
after(closePages)
test("Pages serves all views under a repository path and opens both examples", examples)
test("Pages edits and exchanges JSON without storing projects or favorites", files)
test("Pages file controls fit small screens", compactHeader)
