import assert from "node:assert/strict"
import { chromium, type Browser, type Page } from "playwright"
import { createServer, type ViteDevServer } from "vite"
import type { Project } from "../src/types"

const HOST: string = "127.0.0.1"
const SOURCE: string = "/src/storage.ts"
const PORT: number = 5199
const server: ViteDevServer = await createServer({ server: { host: HOST, port: PORT, strictPort: true } })
await server.listen()
const browser: Browser = await chromium.launch({ channel: "chrome" })

/** Test simultaneous startup, independent files and stale writes on two real database connections. */
async function projects(page: Page): Promise<void> {
  const result = await page.evaluate(async (source) => {
    const files: typeof import("../src/storage") = await import(source)
    const a: IDBDatabase = await files.openStorage()
    const b: IDBDatabase = await files.openStorage()
    const [first, second] = await Promise.all([files.restore(a), files.restore(b)])
    const start = await files.listProjects(a)
    const scene: Project = { ...first.project, name: "Annex", tileSize: 96 }
    const copy = await files.createProject(b, scene)
    const selected = await files.restore(a)
    const other = await files.loadProject(a, first.entry.id)
    const writes = await Promise.allSettled([
      files.persist(a, first.entry, { ...scene, name: "North" }),
      files.persist(b, second.entry, { ...scene, name: "South" }),
    ])
    const updated = await files.loadProject(a, first.entry.id)
    const stale = await Promise.allSettled([files.deleteProject(b, first.entry)])
    await files.deleteProject(a, updated.entry)
    const removed = await Promise.allSettled([
      files.persist(b, updated.entry, scene),
      files.loadProject(a, first.entry.id),
    ])
    const left = await files.listProjects(b)
    const fallback = await files.restore(a, first.entry.id)
    a.close()
    b.close()
    return {
      start,
      same: first.entry.id === second.entry.id,
      separate: selected.entry.id === copy.entry.id && selected.entry.id !== other.entry.id,
      original: other.project.name,
      conflicts: [...writes, ...stale, ...removed].filter(
        (item) => item.status === "rejected" && item.reason instanceof files.SaveConflict,
      ).length,
      failures: removed.map((item) => item.status),
      title: updated.entry.name,
      updated: updated.project.name,
      left,
      fallback: fallback.project,
    }
  }, SOURCE)
  assert.equal(result.start.length, 1)
  assert.equal(result.same, true)
  assert.equal(result.separate, true)
  assert.equal(result.original, "Factory Floor")
  assert.equal(result.conflicts, 3)
  assert.deepEqual(result.failures, ["rejected", "rejected"])
  assert.ok(["North", "South"].includes(result.title))
  assert.equal(result.updated, result.title)
  assert.equal(result.left.length, 1)
  assert.equal(result.left[0].name, "Annex")
  assert.equal(result.left[0].tiles, 113)
  assert.equal(result.left[0].layers, 4)
  assert.equal(result.fallback.tileSize, 96)
  assert.equal(result.fallback.name, "Annex")
}

/** Keep folder organization independent from autosave revisions and portable documents. */
async function folders(page: Page): Promise<void> {
  const result = await page.evaluate(async (source) => {
    const files: typeof import("../src/storage") = await import(source)
    const db = await files.openStorage()
    const current = await files.restore(db)
    const folder = await files.saveFolder(db, " Assembly ")
    const renamed = await files.saveFolder(db, "Robots", folder)
    const invalid = await Promise.allSettled([
      files.saveFolder(db, " "),
      files.saveFolder(db, "robots"),
      files.saveFolder(db, "All projects"),
      files.saveFolder(db, "Unfiled"),
      files.moveProject(db, current.entry, "missing"),
    ])
    await files.moveProject(db, current.entry, folder.id)
    const saved = await files.persist(db, current.entry, current.project)
    const copy = await files.createProject(db, current.project, folder.id)
    const list = await files.listFolders(db)
    await files.deleteFolder(db, renamed)
    const remaining = await files.listProjects(db)
    const count = (await files.listFolders(db)).length
    const original = await files.loadProject(db, current.entry.id)
    db.close()
    return {
      invalid: invalid.map((item) => item.status),
      list,
      folder: folder.name,
      assigned: saved.folder === folder.id && copy.entry.folder === folder.id,
      remaining,
      count,
      portable: !("folder" in original.project),
    }
  }, SOURCE)
  assert.equal(result.folder, "Assembly")
  assert.deepEqual(result.invalid, Array(5).fill("rejected"))
  assert.equal(result.list.length, 1)
  assert.equal(result.list[0].name, "Robots")
  assert.equal(result.assigned, true)
  assert.equal(result.count, 0)
  assert.equal(result.remaining.length, 2)
  assert.ok(result.remaining.every((file) => !file.folder))
  assert.ok(result.portable)
}

/** Different projects may embed different artwork with the same local identifier. */
async function independentMedia(page: Page): Promise<void> {
  const result = await page.evaluate(async (source) => {
    const { Media }: typeof import("../src/media") = await import(source)
    const original = new Media()
    const asset = { id: "shared", title: "Shared", category: "imports" }
    const first = { ...asset, orientations: [{ degrees: 0, png: "/tiles/delivery-van--r000.png" }] }
    const next = { ...asset, orientations: [{ degrees: 0, png: "/tiles/guard-booth--r000.png" }] }
    await original.load([first])
    const other = await original.forProject([next])
    return [original.get("shared", 0).image.src, other.get("shared", 0).image.src]
  }, "/src/media.ts")
  assert.match(result[0], /delivery-van/)
  assert.match(result[1], /guard-booth/)
}

try {
  const page: Page = await browser.newPage()
  await page.goto(`http://${HOST}:${PORT}/isometric-factory-kit/README.txt`)
  await projects(page)
  await folders(page)
  await independentMedia(page)
  console.log("Browser storage, concurrency and independent artwork checks passed")
} finally {
  await browser.close()
  await server.close()
}
