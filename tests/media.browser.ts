import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { chromium, type Browser, type Page } from "playwright"
import { createServer, type ViteDevServer } from "vite"
import type { ImageFormat } from "../src/export"
import { projectPoint } from "../src/grid"
import type { Media, Sprite } from "../src/media"
import type { Asset, ImportedAsset, Layer, Point, Project, Rect, Tile } from "../src/types"

interface Rendered {
  crop: Rect
  pixel: number[]
  width: number
  height: number
  encoding: string
  title: string
}

const PORT: number = 5198
const EXPANSION_VIEWS: number = 472
const HOST: string = "127.0.0.1"
const MODULES: Record<"media" | "output" | "project" | "viewport", string> = {
  media: "/src/media.ts",
  output: "/src/export.ts",
  project: "/src/project.ts",
  viewport: "/src/viewport.ts",
}
const GROUND: string[] = ["terrain-gravel", "floor-plain", "road-asphalt", "lkw-lane"]
const GROUND_COLUMNS: number = 2
const GROUND_WIDTH: number = 200
const EDGE_INSET: number = 1
const ARTWORK: string =
  '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40">' + '<path d="M5,5 H25 V35 H5 Z" fill="COLOR"/></svg>'

let server: ViteDevServer
let browser: Browser
let page: Page

/** Exercise the real media modules and the supplied kit in a blank same-origin page. */
async function openBrowser(): Promise<void> {
  server = await createServer({ server: { host: HOST, port: PORT, strictPort: true } })
  await server.listen()
  browser = await chromium.launch({ channel: "chrome" })
  page = await browser.newPage()
  await page.goto(`http://${HOST}:${PORT}/isometric-factory-kit/README.txt`)
}

/** Stop the test server and browser even when an assertion fails. */
async function closeBrowser(): Promise<void> {
  await browser?.close()
  await server?.close()
}

before(openBrowser)
after(closeBrowser)

/** Check native orientation decoding, ground projection, cache hits, and alpha picking. */
async function checkKit(): Promise<void> {
  const result = await page.evaluate(async (paths) => {
    const { Media }: typeof import("../src/media") = await import(paths.media)
    const { KIT }: typeof import("../src/project") = await import(paths.project)
    const media: Media = new Media()
    await media.load(KIT)
    let loaded: number = 0
    for (const asset of KIT) {
      for (const view of asset.orientations) {
        const sprite: Sprite = media.get(asset.id, view.degrees)
        if (sprite.image.naturalWidth === 512 && sprite.image.src.endsWith(view.png)) loaded++
      }
    }
    const floor: Tile = { id: "piece", assetId: "floor-plain", x: 1, y: 1, rotation: 0 }
    const sprite: Sprite = media.get(floor.assetId, floor.rotation)
    await media.load(KIT)
    const width: number = Math.sqrt(3) * 200
    const rect: Rect = media.rect(floor, width)
    return {
      loaded,
      same: sprite === media.get(floor.assetId, floor.rotation),
      center: media.hit(floor, { x: 0, y: 200 }, width),
      corner: media.hit(floor, rect, width),
      offsetX: rect.x - sprite.bounds.x,
      offsetY: rect.y - sprite.bounds.y,
    }
  }, MODULES)
  assert.equal(result.loaded, 256)
  assert.equal(result.same, true)
  assert.equal(result.center, true)
  assert.equal(result.corner, false)
  assert.ok(Math.abs(result.offsetX + 256) < 1e-8)
  assert.ok(Math.abs(result.offsetY + 152) < 1e-8)
}

/** Import three SVGs with transparent margins and stack them in two layers. */
async function scene(): Promise<Project> {
  const imports: ImportedAsset[] = await page.evaluate(
    async ({ path, artwork }) => {
      const { importAsset }: typeof import("../src/media") = await import(path)
      const assets: ImportedAsset[] = []
      for (const color of ["red", "lime", "blue"]) {
        const file: File = new File([artwork.replace("COLOR", color)], color + ".svg", { type: "image/svg+xml" })
        assets.push(await importAsset(file))
      }
      return assets
    },
    { path: MODULES.media, artwork: ARTWORK },
  )
  assert.ok(imports.every((asset) => asset.dataUrl.startsWith("data:image/png;base64,")))
  const tiles: Tile[] = imports.map((asset) => ({ id: asset.title, assetId: asset.id, x: 0, y: 0, rotation: 0 }))
  const foreground: Layer = {
    id: "front",
    name: "Front",
    visible: true,
    locked: true,
    opacity: 0.5,
    tiles: tiles.slice(0, 2),
  }
  const background: Layer = { ...foreground, id: "back", opacity: 1, visible: false, tiles: tiles.slice(2) }
  return { name: "Example", tileSize: 100, imports, layers: [background, foreground] }
}

/** Encode, sample the central pixel, and import the actual resulting file. */
async function render(project: Project, format: ImageFormat, scale: number, transparent: boolean): Promise<Rendered> {
  return page.evaluate(
    async ({ project, format, scale, transparent, paths }) => {
      const { Media, importAsset }: typeof import("../src/media") = await import(paths.media)
      const { exportImage, exportBounds }: typeof import("../src/export") = await import(paths.output)
      const { catalog }: typeof import("../src/project") = await import(paths.project)
      const cache: Media = new Media()
      for (const asset of catalog(project.imports)) {
        if (asset.category === "imports") await cache.load([asset])
      }
      const crop: Rect = exportBounds(project, cache, scale)
      const blob: Blob = await exportImage(project, cache, format, scale, transparent)
      const bitmap: ImageBitmap = await createImageBitmap(blob)
      const { width, height }: ImageBitmap = bitmap
      const ctx: OffscreenCanvasRenderingContext2D = new OffscreenCanvas(width, height).getContext("2d")!
      ctx.drawImage(bitmap, 0, 0)
      bitmap.close()
      const pixel: number[] = [...ctx.getImageData(width / 2, height / 2, 1, 1).data]
      const file: File = new File([blob], "result." + format, { type: blob.type })
      const imported: ImportedAsset = await importAsset(file)
      return { crop, pixel, width, height, encoding: blob.type, title: imported.title }
    },
    { project, format, scale, transparent, paths: MODULES },
  )
}

/** Verify tight crops, import sizing, and grouped opacity for every supported encoding. */
async function checkExport(): Promise<void> {
  const project: Project = await scene()
  const formats: ImageFormat[] = ["png", "jpeg", "webp"]
  for (const format of formats) {
    const { crop, pixel, width, height, encoding, title }: Rendered = await render(project, format, 2, true)
    assert.equal(crop.width, 200)
    assert.equal(crop.height, 300)
    assert.equal(crop.x, -100)
    assert.ok(Math.abs(crop.y + 300 - 100 / Math.sqrt(3)) < 1e-8)
    assert.equal(width, crop.width)
    assert.equal(height, crop.height)
    assert.equal(encoding, "image/" + format)
    assert.equal(title, "result")
    if (format === "png") assert.deepEqual(pixel, [0, 255, 0, 128])
    const expected: number[] = format === "jpeg" ? [127, 255, 127, 255] : [0, 255, 0, 128]
    assert.ok(pixel.every((v, i) => Math.abs(v - expected[i]) < 4))
  }
}

/** A white background and the bottom layer must both sit behind the grouped green tile. */
async function checkStack(): Promise<void> {
  const project: Project = await scene()
  assert.deepEqual((await render(project, "png", 1, false)).pixel, [127, 255, 127, 255])
  project.layers[0].visible = true
  assert.deepEqual((await render(project, "png", 1, false)).pixel, [0, 128, 127, 255])
}

/** Reject excessive canvas area and excessive side length before allocating the image. */
async function checkLimits(): Promise<void> {
  const project: Project = await scene()
  await assert.rejects(render(project, "png", 80, true), /too large/i)
  project.layers[1].tiles[0].x = 200
  project.layers[1].tiles[0].y = -200
  await assert.rejects(render(project, "png", 1, true), /too large/i)
}

/** Reject corrupt, invisible and oversized files without inserting them into the project. */
async function checkBadImports(): Promise<void> {
  const invalid: [string, RegExp][] = [
    ["broken", /decode/i],
    [ARTWORK.replace("COLOR", "none"), /transparent/i],
    [ARTWORK.replace('width="30"', 'width="99999"'), /large/i],
    [ARTWORK.replace('width="30"', 'width="0"'), /decode|dimensions/i],
  ]
  for (const [svg, expected] of invalid) {
    await assert.rejects(
      page.evaluate(
        async ({ path, svg }) => {
          const { importAsset }: typeof import("../src/media") = await import(path)
          await importAsset(new File([svg], "invalid.svg", { type: "image/svg+xml" }))
        },
        { path: MODULES.media, svg },
      ),
      expected,
    )
  }
}

test("kit imagery and anchor", checkKit)
test("import sizing, crop, group opacity and real encoders", checkExport)
test("layer and background ordering", checkStack)
test("export limits", checkLimits)
test("import errors", checkBadImports)

/**
 * Compare the exported PNG bytes of a floor laid in opposite directions on both axes.
 *
 * @returns Resolves when front edges are hidden consistently without rewriting the project.
 */
async function groundEdges(): Promise<void> {
  const identical: boolean = await page.evaluate(
    async ({ paths, ids, width, columns }): Promise<boolean> => {
      const { Media }: typeof import("../src/media") = await import(paths.media)
      const { blankProject, catalog }: typeof import("../src/project") = await import(paths.project)
      const { exportImage }: typeof import("../src/export") = await import(paths.output)
      const media: Media = new Media()
      await media.load(catalog([]).filter((asset: Asset): boolean => ids.includes(asset.id)))
      const project: Project = blankProject(width)
      const layer: Layer = project.layers[0]
      layer.tiles = ids.map(
        (assetId: string, index: number): Tile => ({
          assetId,
          id: assetId,
          rotation: 0,
          x: (index % columns) - 1,
          y: Math.floor(index / columns) - 1,
        }),
      )
      const forward: Blob = await exportImage(project, media, "png", 1, true)
      layer.tiles = [...layer.tiles].reverse()
      const before: string = JSON.stringify(layer.tiles)
      const reverse: Blob = await exportImage(project, media, "png", 1, true)
      const expected: Uint8Array = new Uint8Array(await forward.arrayBuffer())
      const actual: Uint8Array = new Uint8Array(await reverse.arrayBuffer())
      return (
        JSON.stringify(layer.tiles) === before &&
        expected.length === actual.length &&
        expected.every((value: number, index: number): boolean => value === actual[index])
      )
    },
    { paths: MODULES, ids: GROUND, width: GROUND_WIDTH, columns: GROUND_COLUMNS },
  )
  assert.ok(identical, "Shuffling ground placements changed the image or the renderer reordered the document")
}
test("ground exports are identical in either placement direction", groundEdges)

/**
 * Pick one pixel into the front tile where both gravel sprites are opaque.
 *
 * @returns Resolves when picking follows visible depth even on a reversed, mixed layer.
 */
async function groundPick(): Promise<void> {
  const midpoint: Point = projectPoint({ x: 0.5, y: 0 }, GROUND_WIDTH)
  const edge: Point = { ...midpoint, y: midpoint.y + EDGE_INSET }
  const picked: string | undefined = await page.evaluate(
    async ({ paths, width, edge }): Promise<string | undefined> => {
      const { Media }: typeof import("../src/media") = await import(paths.media)
      const { blankProject, catalog }: typeof import("../src/project") = await import(paths.project)
      const { pick }: typeof import("../src/viewport") = await import(paths.viewport)
      const media: Media = new Media()
      const project: Project = blankProject(width)
      const back: Tile = { x: 0, y: 0, assetId: "terrain-gravel", id: "back", rotation: 0 }
      const front: Tile = { ...back, x: 1, id: "front" }
      const prop: Tile = { ...back, x: -1, assetId: "forklift", id: "prop" }
      project.layers[0].tiles = [front, prop, back]
      await media.load(catalog([]).filter((asset: Asset): boolean => [back.assetId, prop.assetId].includes(asset.id)))
      if (!media.hit(front, edge, width) || !media.hit(back, edge, width)) throw new Error("Missing shared edge")
      return pick(project, media, { x: 0, y: 0, zoom: 1 }, edge)?.tile.id
    },
    { paths: MODULES, width: GROUND_WIDTH, edge },
  )
  assert.equal(picked, "front")
}
test("picking targets the nearer gravel at a shared edge", groundPick)

/** Opening another project cannot replace an imported image used by undo. */
async function checkConflict(): Promise<void> {
  const project: Project = await scene()
  const result: boolean = await page.evaluate(
    async ({ paths, imports }) => {
      const { Media }: typeof import("../src/media") = await import(paths.media)
      const { catalog }: typeof import("../src/project") = await import(paths.project)
      const media: Media = new Media()
      const first: Asset = catalog([imports[0]]).at(-1)!
      const second: Asset = catalog([{ ...imports[1], id: first.id }]).at(-1)!
      await media.load([first])
      const original: Sprite = media.get(first.id, 0)
      try {
        await media.load([second])
      } catch (error) {
        return error instanceof Error && /conflict/i.test(error.message) && original === media.get(first.id, 0)
      }
      return false
    },
    { paths: MODULES, imports: project.imports },
  )
  assert.ok(result)
}
test("a conflicting project cannot overwrite live artwork", checkConflict)

/** Decode all expansion rotations through the same asset loader used by the editor. */
async function expansionArt(): Promise<void> {
  const loaded: number = await page.evaluate(async (paths) => {
    const { Media }: typeof import("../src/media") = await import(paths.media)
    const { KIT, catalog }: typeof import("../src/project") = await import(paths.project)
    const pack: Asset[] = catalog([]).filter((asset) => !KIT.includes(asset))
    const media: Media = new Media()
    await media.load(pack)
    let views: number = 0
    for (const design of pack) {
      for (const view of design.orientations) {
        const { bounds, image, imported }: Sprite = media.get(design.id, view.degrees)
        if (
          !imported &&
          image.naturalWidth === 512 &&
          image.naturalHeight === 512 &&
          bounds.x > 0 &&
          bounds.y > 0 &&
          bounds.x + bounds.width < 512 &&
          bounds.y + bounds.height < 512
        )
          views++
      }
    }
    return views
  }, MODULES)
  assert.equal(loaded, EXPANSION_VIEWS)
}
test("expansion views are complete transparent sprites at native scale", expansionArt)

/** Verify two real PNG exports of the same view with different swatches. */
async function tubeExports(): Promise<void> {
  const colors: number[][] = await page.evaluate(async (paths) => {
    const { Media }: typeof import("../src/media") = await import(paths.media)
    const { blankProject, catalog }: typeof import("../src/project") = await import(paths.project)
    const { exportImage }: typeof import("../src/export") = await import(paths.output)
    const cache: Media = new Media()
    const model: Project = blankProject(160)
    await cache.load(catalog([]).filter((asset) => asset.category === "tubes"))
    const tile: Tile = { id: "route", assetId: "tube-straight", rotation: 90, x: 0, y: 1 }
    model.layers[0].tiles = [tile]
    const pixels: number[][] = []
    for (const color of ["red", "blue"] as const) {
      tile.tubeColor = color
      const bitmap: ImageBitmap = await createImageBitmap(await exportImage(model, cache, "png", 1, true))
      const context: OffscreenCanvasRenderingContext2D = new OffscreenCanvas(1, 1).getContext("2d")!
      context.drawImage(bitmap, -Math.floor(bitmap.width / 2), -Math.floor(bitmap.height / 2))
      bitmap.close()
      pixels.push([...context.getImageData(0, 0, 1, 1).data])
    }
    return pixels
  }, MODULES)
  assert.ok(colors.every((pixel) => pixel[3] === 255))
  assert.ok(colors[0][0] > colors[0][2] * 2)
  assert.ok(colors[1][2] > colors[1][0] * 2)
}
test("a recolored tube exports in the chosen hue", tubeExports)
