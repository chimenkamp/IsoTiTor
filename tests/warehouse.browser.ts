import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { isDeepStrictEqual } from "node:util"
import { chromium, type Browser, type Download, type Page } from "playwright"
import { blankProject, readProject } from "../src/project"
import type { Project } from "../src/types"

const HOME: string = process.env.EDITOR_URL ?? "http://127.0.0.1:8000/"
const PREVIOUS_ID: string = "smart-iot-warehouse"
const PREVIOUS_FILE: string = "docs/smart-iot-warehouse.json"
const WAREHOUSE: string = "Smart IoT Warehouse 2"
const DIRECT: string = new URL("?project=smart-iot-warehouse-v2", HOME).href
const ADDITIONS: string[] = ["server-rack", "cartons-stack", "pc-workstation"]
const FACTORY: string = "Factory Floor"
const RENAMED: string = "Receiving extension"
const FOLDER: string = "My warehouses"
const TIMEOUT: number = 12000

/** Use the same controls as the normal editor. */
async function click(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name, exact: true }).click()
}

/** Wait for the intended editable document and its committed autosave. */
async function ready(page: Page, name: string): Promise<void> {
  await page.locator(".project-menu .trigger").getByText(name, { exact: true }).waitFor()
  await page.getByText("Saved locally", { exact: true }).waitFor()
}

/** Simultaneous first visits to the direct link must share one installation. */
async function firstVisit(page: Page): Promise<void> {
  const second: Page = await page.context().newPage()
  await Promise.all([page.goto(DIRECT), second.goto(DIRECT)])
  await Promise.all([ready(page, WAREHOUSE), ready(second, WAREHOUSE)])
  await second.close()
  assert.equal(page.url(), DIRECT)
  await click(page, "Projects")
  await page.getByRole("button", { name: "Open " + FACTORY, exact: true }).waitFor()
  assert.equal(await page.locator(".project-card").count(), 2)
  await page.keyboard.press("Escape")
}

/** Exercise normal edits, title changes and organizational moves on the installed file. */
async function editWarehouse(page: Page): Promise<void> {
  const count: number = await page.locator(".layer").count()
  assert.ok(count > 1)
  await click(page, "Add layer")
  await ready(page, WAREHOUSE)
  await click(page, "Project menu")
  await click(page, "Rename project")
  await page.getByLabel("Name", { exact: true }).fill(RENAMED)
  await click(page, "Rename")
  await ready(page, RENAMED)
  await click(page, "Projects")
  await click(page, "New folder")
  await page.getByLabel("Name", { exact: true }).fill(FOLDER)
  await click(page, "Create folder")
  await click(page, "All projects")
  await click(page, "Move " + RENAMED)
  await page.getByLabel("Folder", { exact: true }).selectOption({ label: FOLDER })
  await click(page, "Move project")
  await page.getByRole("button", { name: FOLDER, exact: true }).waitFor()
  await page.goto(DIRECT)
  await ready(page, RENAMED)
  assert.equal(await page.locator(".layer").count(), count + 1)
  await click(page, "Projects")
  await click(page, FOLDER)
  await click(page, "Open " + RENAMED)
}

/** The original link must not recreate a deliberately removed warehouse. */
async function removeWarehouse(page: Page): Promise<void> {
  await click(page, "Projects")
  await click(page, "Open " + FACTORY)
  await ready(page, FACTORY)
  await click(page, "Projects")
  await click(page, "Delete " + RENAMED)
  await click(page, "Delete project")
  await page.getByRole("button", { name: "Delete project", exact: true }).waitFor({ state: "hidden" })
  await page.goto(DIRECT)
  await ready(page, FACTORY)
  await click(page, "Projects")
  await page.getByRole("button", { name: "Open " + FACTORY, exact: true }).waitFor()
  assert.equal(await page.locator(".project-card").count(), 1)
}

/** Populate a prior version's browser data before the updated editor runs. */
async function seed(page: Page, project: Project, legacy: boolean, installedId?: string): Promise<void> {
  await page.goto(new URL("/mark.svg", HOME).href)
  await page.evaluate(
    ({ project, legacy, installedId }) => {
      const table: string = "projects"
      const request: IDBOpenDBRequest = indexedDB.open("isoforge")
      return new Promise<void>((resolve, reject) => {
        request.onupgradeneeded = () => request.result.createObjectStore(table)
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const tx: IDBTransaction = request.result.transaction(table, "readwrite")
          const store: IDBObjectStore = tx.objectStore(table)
          const id: string = installedId ?? crypto.randomUUID()
          if (legacy) store.put(project, "working-copy")
          else {
            const tiles: number = project.layers.reduce((count, layer) => count + layer.tiles.length, 0)
            const layers: number = project.layers.length
            store.put(project, "document/" + id)
            store.put(
              { id, name: project.name, revision: installedId ? 2 : 1, updated: Date.now(), folder: "", tiles, layers },
              "index/" + id,
            )
            if (installedId) store.put(true, "installed/" + id)
            store.put(id, "last-opened")
          }
          tx.oncomplete = () => resolve()
          tx.onabort = () => reject(tx.error)
          request.result.close()
        }
      })
    },
    { project, legacy, installedId },
  )
}

/** Reopen the prior working copy or last active file on ordinary visits. */
async function previousWork(page: Page, legacy: boolean): Promise<void> {
  const project: Project = { ...blankProject(96), name: "My existing floor" }
  await seed(page, project, legacy)
  await page.goto(HOME)
  await ready(page, project.name)
  await page.goto(HOME)
  await ready(page, project.name)
  await click(page, "Projects")
  await click(page, "Open " + WAREHOUSE)
  await ready(page, WAREHOUSE)
  assert.equal(page.url(), DIRECT)
}

/** Check the actual downloaded scene rather than the available library entries. */
async function download(page: Page): Promise<Project> {
  const pending: Promise<Download> = page.waitForEvent("download")
  await page.keyboard.press("Meta+s")
  const file: Download = await pending
  return readProject(JSON.parse(await readFile(await file.path(), "utf8")))
}

/** Keep user edits to the installed first edition and expose the revised scene separately. */
async function upgradeWarehouse(page: Page): Promise<void> {
  const previous: Project = readProject(JSON.parse(await readFile(PREVIOUS_FILE, "utf8")))
  previous.name = "My adapted warehouse"
  previous.layers[0].name = "Custom loading area"
  previous.layers[0].visible = false
  await seed(page, previous, false, PREVIOUS_ID)
  await page.goto(HOME)
  await ready(page, previous.name)
  await page.goto(DIRECT)
  await ready(page, WAREHOUSE)
  assert.equal(page.url(), DIRECT)
  const updated: Project = await download(page)
  const placements: Set<string> = new Set(updated.layers.flatMap((layer) => layer.tiles.map((tile) => tile.assetId)))
  for (const id of ADDITIONS) assert.ok(placements.has(id), "Missing placement for " + id)
  await click(page, "Projects")
  await click(page, "Open " + previous.name)
  await ready(page, previous.name)
  assert.equal(page.url(), new URL("?project=" + PREVIOUS_ID, HOME).href)
  assert.ok(isDeepStrictEqual(await download(page), previous), "Upgrade modified the original warehouse")
}

/** Test first installation, deliberate removal and upgrades with separate profiles. */
async function run(): Promise<void> {
  const browser: Browser = await chromium.launch({ channel: "chrome" })
  try {
    const upgraded: Page = await browser.newPage()
    upgraded.context().setDefaultTimeout(TIMEOUT)
    await upgradeWarehouse(upgraded)
    await upgraded.close()
    const fresh: Page = await (await browser.newContext()).newPage()
    fresh.context().setDefaultTimeout(TIMEOUT)
    await firstVisit(fresh)
    await editWarehouse(fresh)
    await removeWarehouse(fresh)
    await fresh.context().close()
    for (const legacy of [false, true]) {
      const previous: Page = await browser.newPage()
      previous.context().setDefaultTimeout(TIMEOUT)
      await previousWork(previous, legacy)
      await previous.close()
    }
    console.log("Warehouse installation, editing, upgrades and removal passed")
  } finally {
    await browser.close()
  }
}

await run()
