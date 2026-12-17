import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { chromium, type Browser, type BrowserContext, type Download, type Locator, type Page } from "playwright"
import { blankProject, readProject } from "../src/project"
import type { ImportedAsset, Project } from "../src/types"

const ADDRESS: string = process.env.EDITOR_URL ?? "http://127.0.0.1:8000/"
const TIMEOUT: number = 8000
const DOWNLOAD_INTERVAL: number = 150
const GRID_SIZE: number = 112
const SHARED_IMPORT: string = "local-import"
const LEGACY: Project = await embeddedProject("Original plant", "forklift")
const ROBOTS: string = "Robot fleet"
const COPY: string = "Alternate layout"
const RECOVERED: string = "Recovered route"
const FOLDER: string = "Logistics"

/** Use different real images with the same project-local asset ID. */
async function embeddedProject(name: string, file: string): Promise<Project> {
  const project: Project = { ...blankProject(GRID_SIZE), name }
  const png: string = await readFile("isometric-factory-kit/png/logistics/" + file + "--r000.png", "base64")
  project.imports.push({ id: SHARED_IMPORT, title: "Imported " + file, dataUrl: "data:image/png;base64," + png })
  project.layers[0].tiles.push({ id: crypto.randomUUID(), assetId: SHARED_IMPORT, x: 0, y: 0, rotation: 0 })
  return project
}

/** Recreate the prior version's actual autosave in an isolated browser profile. */
async function seedPreviousVersion(page: Page): Promise<void> {
  await page.goto(new URL("/mark.svg", ADDRESS).href)
  await page.evaluate((project: Project) => {
    const store: string = "projects"
    return new Promise<void>((resolve, reject) => {
      const request: IDBOpenDBRequest = indexedDB.open("isoforge")
      request.onupgradeneeded = () => request.result.createObjectStore(store)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const tx: IDBTransaction = request.result.transaction(store, "readwrite")
        tx.objectStore(store).put(project, "working-copy")
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject(tx.error)
        request.result.close()
      }
    })
  }, LEGACY)
}

/** Locate editor actions independently in each tab. */
function button(page: Page, name: string): Locator {
  return page.getByRole("button", { name, exact: true })
}

/** Wait for the intended document to become active and finish saving. */
async function saved(page: Page, name: string): Promise<void> {
  await page.locator(".project-menu .trigger").getByText(name, { exact: true }).waitFor()
  await page.getByText("Saved locally", { exact: true }).waitFor()
}

/** Check the downloaded document, including embedded assets and tile references. */
async function download(page: Page, fromList?: string): Promise<Project> {
  await page.waitForTimeout(DOWNLOAD_INTERVAL)
  const pending: Promise<Download> = page.waitForEvent("download")
  if (fromList) await button(page, "Download " + fromList).click()
  else await page.keyboard.press("Meta+s")
  const file: Download = await pending
  const document: Project = readProject(JSON.parse(await readFile(await file.path(), "utf8")))
  assert.equal(file.suggestedFilename(), document.name + ".json")
  return document
}

/** Commit a name from the active creation or rename form. */
async function nameProject(page: Page, name: string, action: string = "Continue"): Promise<void> {
  await page.getByLabel("Name", { exact: true }).fill(name)
  await button(page, action).click()
  await saved(page, name)
}

/** Keep the old working copy and create an independent, editable project. */
async function migrateAndCreate(page: Page): Promise<void> {
  await seedPreviousVersion(page)
  await page.goto(ADDRESS)
  await saved(page, LEGACY.name)
  assert.deepEqual(await download(page), LEGACY)
  await button(page, "Projects").click()
  await button(page, "New project").click()
  await page.getByLabel("Name", { exact: true }).fill("  ")
  assert.ok(await button(page, "Continue").isDisabled())
  await nameProject(page, "Second plant")
  await button(page, "Project menu").click()
  await button(page, "Rename project").click()
  await nameProject(page, ROBOTS, "Rename")
  await button(page, "Add layer").click()
  await saved(page, ROBOTS)
}

/** Search for a saved project and switch to it without sharing undo history. */
async function switchProject(page: Page): Promise<void> {
  await button(page, "Projects").click()
  await checkPreview(page)
  const search: Locator = page.getByPlaceholder("Search projects")
  await search.fill("missing project")
  assert.equal(await button(page, "Open " + LEGACY.name).count(), 0)
  await search.fill("original")
  await button(page, "Open " + LEGACY.name).click()
  await saved(page, LEGACY.name)
  await page.keyboard.press("Meta+z")
  assert.deepEqual(await download(page), LEGACY)
}

/** Check for the forklift's warm yellow paint in the project thumbnail. */
async function checkPreview(page: Page): Promise<void> {
  const preview: Locator = button(page, "Open " + LEGACY.name).locator("canvas")
  await preview.waitFor()
  await page.waitForFunction(
    (canvas: HTMLElement | SVGElement | null) => {
      if (!(canvas instanceof HTMLCanvasElement)) return false
      const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d")
      if (!ctx || !canvas.width || !canvas.height) return false
      const pixels: Uint8ClampedArray = ctx.getImageData(0, 0, canvas.width, canvas.height).data
      const rgba: number = 4
      for (let index: number = 0; index < pixels.length; index += rgba) {
        const [red, green, blue, alpha] = pixels.subarray(index, index + rgba)
        if (alpha && red > green && green > blue && green > 2 * blue) return true
      }
      return false
    },
    await preview.elementHandle(),
  )
}

/** Open a saved project in a real second tab sharing the same browser profile. */
async function openTab(page: Page, name: string): Promise<Page> {
  await button(page, "Projects").click()
  const pending: Promise<Page> = page.context().waitForEvent("page")
  await button(page, "Open " + name + " in new tab").click()
  const tab: Page = await pending
  await saved(tab, name)
  await page.keyboard.press("Escape")
  return tab
}

/** Check independent edits and tab-specific reloads, even when both autosave together. */
async function parallelProjects(page: Page): Promise<void> {
  const other: Page = await openTab(page, ROBOTS)
  await Promise.all([button(page, "Add layer").click(), button(other, "Add layer").click()])
  await Promise.all([saved(page, LEGACY.name), saved(other, ROBOTS)])
  await Promise.all([page.reload(), other.reload()])
  await Promise.all([saved(page, LEGACY.name), saved(other, ROBOTS)])
  const original: Project = await download(page)
  const robots: Project = await download(other)
  assert.equal(original.layers.length, 2)
  assert.deepEqual(original.layers[0], LEGACY.layers[0])
  assert.equal(robots.layers.length, 3)
  assert.notEqual(robots.layers[0].id, LEGACY.layers[0].id)
  await checkLiveFolder(page, other)
  await other.close()
}

/** Reflect changes made by another editor while the project folder is already open. */
async function checkLiveFolder(page: Page, other: Page): Promise<void> {
  await button(page, "Projects").click()
  const card: Locator = button(page, "Open " + ROBOTS)
  await card.getByText(/3 layers/).waitFor()
  await button(other, "Add layer").click()
  await saved(other, ROBOTS)
  await card.getByText(/4 layers/).waitFor()
  await page.keyboard.press("Escape")
}

/** Verify duplication, direct JSON download, and confirmed deletion of an inactive project. */
async function manageCopy(page: Page): Promise<void> {
  await button(page, "Projects").click()
  const source: Project = await download(page, ROBOTS)
  await button(page, "Duplicate " + ROBOTS).click()
  await nameProject(page, COPY)
  assert.deepEqual(await download(page), { ...source, name: COPY })
  await button(page, "Add layer").click()
  await saved(page, COPY)
  await button(page, "Projects").click()
  await button(page, "Open " + ROBOTS).click()
  await saved(page, ROBOTS)
  assert.deepEqual(await download(page), source)
  await button(page, "Projects").click()
  await button(page, "Delete " + COPY).click()
  await button(page, "Delete project").click()
  await button(page, "Delete project").waitFor({ state: "hidden" })
  await page.reload()
  await saved(page, ROBOTS)
  await button(page, "Projects").click()
  await button(page, "Open " + LEGACY.name).waitFor()
  assert.equal(await button(page, "Open " + COPY).count(), 0)
  await page.keyboard.press("Escape")
}

/** Keep folder membership after reloading and filter without losing other projects. */
async function organizeFolder(page: Page): Promise<void> {
  await button(page, "Projects").click()
  await button(page, "New folder").click()
  await page.getByLabel("Name", { exact: true }).fill(FOLDER)
  await button(page, "Create folder").click()
  await button(page, "All projects").click()
  await button(page, "Move " + LEGACY.name).click()
  await page.getByLabel("Folder", { exact: true }).selectOption({ label: FOLDER })
  await button(page, "Move project").click()
  await button(page, FOLDER).waitFor()
  await page.reload()
  await saved(page, ROBOTS)
  await button(page, "Projects").click()
  await button(page, FOLDER).click()
  await button(page, "Open " + LEGACY.name).waitFor()
  assert.equal(await button(page, "Duplicate " + ROBOTS).count(), 0)
  await button(page, "All projects").click()
  await button(page, "Duplicate " + ROBOTS).waitFor()
  await button(page, "Open " + LEGACY.name).waitFor()
  await page.keyboard.press("Escape")
}

/** Retain folder contents after a rename, cancellation or confirmed folder removal. */
async function folderActions(page: Page): Promise<void> {
  const renamed: string = "Assembly"
  await button(page, "Projects").click()
  await button(page, FOLDER).click()
  await button(page, "Rename folder").click()
  await page.getByLabel("Name", { exact: true }).fill(renamed)
  await button(page, "Rename folder").click()
  await button(page, renamed).click()
  await button(page, "Open " + LEGACY.name).waitFor()
  await button(page, "Delete folder").click()
  await button(page, "Cancel").click()
  await button(page, renamed).waitFor()
  await button(page, "Delete folder").click()
  await button(page, "Delete folder").click()
  await button(page, "Unfiled").click()
  await button(page, "Open " + LEGACY.name).waitFor()
  assert.equal(await button(page, renamed).count(), 0)
  await page.keyboard.press("Escape")
}

/** Preserve a stale editor's work as a copy without overwriting the first writer. */
async function saveConflict(page: Page): Promise<void> {
  const stale: Page = await page.context().newPage()
  await stale.goto(page.url())
  await saved(stale, ROBOTS)
  await button(page, "Add layer").click()
  await saved(page, ROBOTS)
  const latest: Project = await download(page)
  await button(stale, "Hide Layer 1").click()
  await stale.getByText("Save conflict", { exact: true }).first().waitFor()
  await button(stale, "Save as copy").click()
  await nameProject(stale, RECOVERED)
  await stale.reload()
  await saved(stale, RECOVERED)
  const copy: Project = await download(stale)
  assert.equal(copy.layers[0].visible, false)
  assert.equal(copy.layers.length, latest.layers.length - 1)
  await page.reload()
  await saved(page, ROBOTS)
  assert.deepEqual(await download(page), latest)
  await stale.close()
}

/** Match decoded library artwork to the current project's embedded image. */
async function checkArtwork(page: Page, expected: Project): Promise<void> {
  await saved(page, expected.name)
  const asset: ImportedAsset = expected.imports[0]
  const source: string | null = await button(page, asset.title).locator("image").getAttribute("href")
  assert.ok(source === asset.dataUrl, "An imported tile was replaced by another project's image.")
}

/** Open a downloaded file as its own project and revisit the first project's assets. */
async function openFile(page: Page): Promise<void> {
  const incoming: Project = await embeddedProject("Delivery route", "agv-cart")
  await button(page, "Projects").click()
  const file = page.waitForEvent("filechooser")
  await button(page, "Import JSON").click()
  await (
    await file
  ).setFiles({
    name: "delivery.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(incoming)),
  })
  await button(page, "Continue").click()
  await checkArtwork(page, incoming)
  assert.deepEqual(await download(page), incoming)
  await button(page, "Projects").click()
  await button(page, "Open " + LEGACY.name).click()
  await checkArtwork(page, LEGACY)
  await button(page, "Projects").click()
  await button(page, "Open " + incoming.name).click()
  await checkArtwork(page, incoming)
}

/** Exercise project management with real local storage and downloads. */
async function run(): Promise<void> {
  const browser: Browser = await chromium.launch({ channel: "chrome" })
  try {
    const context: BrowserContext = await browser.newContext()
    context.setDefaultTimeout(TIMEOUT)
    const errors: Error[] = []
    context.on("page", (tab) => tab.on("pageerror", (error) => errors.push(error)))
    const page: Page = await context.newPage()
    await migrateAndCreate(page)
    await switchProject(page)
    await parallelProjects(page)
    await manageCopy(page)
    await organizeFolder(page)
    await folderActions(page)
    await saveConflict(page)
    await openFile(page)
    assert.deepEqual(errors, [])
    console.log("Project migration, management and parallel editing checks passed")
  } finally {
    await browser.close()
  }
}

await run()
