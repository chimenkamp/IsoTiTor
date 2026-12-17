import kit from "../isometric-factory-kit/manifest.json" with { type: "json" }
import { IS_PAGES } from "./deployment"
import { DIAMOND_ASPECT, projectPoint } from "./grid"
import { tintedTube } from "./tubes"
import type { Asset, ImportedAsset, Point, Rect, Tile } from "./types"

const KIT_ANCHOR: Point = {
  x: kit.projection.ground_anchor_px[0],
  y: kit.projection.ground_anchor_px[1],
}
const KIT_TILE_WIDTH: number = kit.projection.x_tile_step_px[0] - kit.projection.y_tile_step_px[0]
const IMPORT_CATEGORY: string = "imports"
const IMAGE_TYPES: Set<string> = new Set(["image/png", "image/jpeg", "image/webp", "image/svg+xml"])
const MAX_IMAGE_SIDE: number = 4096
const MAX_ACTIVE_VIEWS: number = 12
const PAGES_RETRY_DELAYS_MS: readonly number[] = [350, 1000]
const RGBA_CHANNELS: number = 4
const ALPHA_CHANNEL: number = 3

interface Mask {
  bounds: Rect
  alpha: Uint8Array
}

interface PendingView {
  key: string
  url: string
  imported: boolean
}

export interface Sprite extends Mask {
  image: HTMLImageElement
  imported: boolean
}

/** Find the inclusive extent of all visible pixels and retain only their alpha channel. */
export function scanPixels({ data, width, height }: Pick<ImageData, "data" | "width" | "height">): Mask {
  const alpha: Uint8Array = new Uint8Array(width * height)
  let left: number = width
  let top: number = height
  let right: number = -1
  let bottom: number = -1
  for (let i: number = 0; i < alpha.length; i++) {
    alpha[i] = data[i * RGBA_CHANNELS + ALPHA_CHANNEL]
    if (!alpha[i]) continue
    const x: number = i % width
    const y: number = Math.floor(i / width)
    left = Math.min(left, x)
    top = Math.min(top, y)
    right = Math.max(right, x)
    bottom = y
  }
  if (right < 0) throw new Error("The image is fully transparent.")
  return { alpha, bounds: { x: left, y: top, width: right - left + 1, height: bottom - top + 1 } }
}

/** Retry temporary Pages failures with a fresh image, without retrying private file imports. */
async function loadImage(url: string, retry: boolean): Promise<HTMLImageElement> {
  for (let attempt: number = 0; ; attempt++) {
    const image: HTMLImageElement = new Image()
    image.src = url
    try {
      await image.decode()
      return image
    } catch (cause) {
      if (!retry) throw new Error("Could not decode the tile image.", { cause })
      if (attempt >= PAGES_RETRY_DELAYS_MS.length) {
        throw new Error(`Could not load ${image.src} after ${attempt + 1} attempts. Reload the page to try again.`, {
          cause,
        })
      }
      await new Promise<void>((resolve) => window.setTimeout(resolve, PAGES_RETRY_DELAYS_MS[attempt]))
    }
  }
}

/** Decode the image as inert artwork and check dimensions before allocating pixel buffers. */
async function decode(url: string, retry: boolean = false): Promise<HTMLImageElement> {
  const image: HTMLImageElement = await loadImage(url, retry)
  if (!image.naturalWidth || !image.naturalHeight) {
    throw new Error("Image dimensions must be greater than zero.")
  }
  if (Math.max(image.naturalWidth, image.naturalHeight) > MAX_IMAGE_SIDE) {
    throw new Error(`Image too large. Use an image up to ${MAX_IMAGE_SIDE} px per side.`)
  }
  return image
}

/** Create a drawing surface for repeated alpha reads. */
function pixelContext(): CanvasRenderingContext2D {
  const ctx: CanvasRenderingContext2D | null = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true })
  if (!ctx) throw new Error("Cannot create a canvas to read the tile.")
  return ctx
}

/** Measure a decoded frame without retaining any pixels from the previous sprite. */
function measure(ctx: CanvasRenderingContext2D, image: HTMLImageElement): Mask {
  const width: number = image.naturalWidth
  const height: number = image.naturalHeight
  if (ctx.canvas.width !== width || ctx.canvas.height !== height) {
    ctx.canvas.width = width
    ctx.canvas.height = height
  } else {
    ctx.clearRect(0, 0, width, height)
  }
  ctx.drawImage(image, 0, 0, width, height)
  return scanPixels(ctx.getImageData(0, 0, width, height))
}

/** Embed a single raster frame, including for SVGs, so projects have no external dependencies. */
export async function importAsset(file: File): Promise<ImportedAsset> {
  if (!IMAGE_TYPES.has(file.type)) throw new Error("Choose a PNG, JPEG, WebP or SVG image.")
  const url: string = URL.createObjectURL(file)
  try {
    const image: HTMLImageElement = await decode(url)
    const ctx: CanvasRenderingContext2D = pixelContext()
    measure(ctx, image)
    const dataUrl: string = ctx.canvas.toDataURL("image/png")
    if (dataUrl === "data:,") throw new Error("Could not encode the imported image.")
    const title: string = file.name.replace(/\.[^.]+$/, "").trim() || file.name
    return { id: crypto.randomUUID(), title, dataUrl }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Align imported footprints by their bottom edge and all kit views by their shared anchor. */
function placement(sprite: Sprite, center: Point, size: number): Rect {
  const bounds: Rect = sprite.bounds
  if (sprite.imported) {
    const height: number = (bounds.height * size) / bounds.width
    const base: number = center.y + size / (2 * DIAMOND_ASPECT)
    return { x: center.x - size / 2, y: base - height, width: size, height }
  }
  const scale: number = size / KIT_TILE_WIDTH
  return {
    x: center.x + (bounds.x - KIT_ANCHOR.x) * scale,
    y: center.y + (bounds.y - KIT_ANCHOR.y) * scale,
    width: bounds.width * scale,
    height: bounds.height * scale,
  }
}

/** Index native orientation images and share the same transform for rendering and picking. */
export class Media {
  private readonly sprites: Map<string, Sprite> = new Map()

  /** Share decoded kit art while isolating import identifiers and lifetimes by document. */
  async forProject(assets: Asset[]): Promise<Media> {
    const media: Media = new Media()
    for (const [key, sprite] of this.sprites) {
      if (!sprite.imported) media.sprites.set(key, sprite)
    }
    await media.load(assets)
    return media
  }

  /** Yield only uncached views, rejecting conflicting image identifiers. */
  private *missingViews(assets: Asset[]): Generator<PendingView> {
    for (const asset of assets) {
      for (const view of asset.orientations) {
        const key: string = `${asset.id}:${view.degrees}`
        const source: string | null | undefined = this.sprites.get(key)?.image.getAttribute("src")
        if (source === view.png) continue
        if (source) throw new Error("Tile ID conflict. A different image already uses this identifier.")
        yield { key, url: view.png, imported: asset.category === IMPORT_CATEGORY }
      }
    }
  }

  /** Limit simultaneous requests and publish the new sprites only after the whole batch succeeds. */
  async load(assets: Asset[]): Promise<void> {
    const pending: Generator<PendingView> = this.missingViews(assets)
    const loaded: Map<string, Sprite> = new Map()
    const ctx: CanvasRenderingContext2D = pixelContext()

    /** Take the next view from the shared iterator as soon as the previous one finishes. */
    async function loadViews(): Promise<void> {
      for (const { key, url, imported } of pending) {
        const image: HTMLImageElement = await decode(url, IS_PAGES && !imported)
        loaded.set(key, { image, imported, ...measure(ctx, image) })
      }
    }

    await Promise.all(Array.from({ length: MAX_ACTIVE_VIEWS }, loadViews))
    for (const [key, sprite] of loaded) this.sprites.set(key, sprite)
  }

  /** Resolve the exact rendered view without rotating flat artwork. */
  get(assetId: string, rotation: number): Sprite {
    const sprite: Sprite | undefined = this.sprites.get(`${assetId}:${rotation}`)
    if (!sprite) throw new Error(`Missing view for ${assetId} at ${rotation}°.`)
    return sprite
  }

  /** Return visible bounds in world pixels. */
  rect(tile: Tile, tileSize: number): Rect {
    return placement(this.get(tile.assetId, tile.rotation), projectPoint(tile, tileSize), tileSize)
  }

  /** Pick nontransparent pixels, allowing clicks through empty parts of a sprite. */
  hit(tile: Tile, point: Point, tileSize: number): boolean {
    const sprite: Sprite = this.get(tile.assetId, tile.rotation)
    const target: Rect = placement(sprite, projectPoint(tile, tileSize), tileSize)
    const u: number = (point.x - target.x) / target.width
    const v: number = (point.y - target.y) / target.height
    if (u < 0 || u >= 1 || v < 0 || v >= 1) return false
    const x: number = sprite.bounds.x + Math.floor(u * sprite.bounds.width)
    const y: number = sprite.bounds.y + Math.floor(v * sprite.bounds.height)
    return sprite.alpha[y * sprite.image.naturalWidth + x] > 0
  }

  /** Draw the tight image region in the caller's world coordinate system. */
  draw(ctx: CanvasRenderingContext2D, tile: Tile, tileSize: number): void {
    const sprite: Sprite = this.get(tile.assetId, tile.rotation)
    const source: Rect = sprite.bounds
    const dest: Rect = placement(sprite, projectPoint(tile, tileSize), tileSize)
    const tube: HTMLCanvasElement | undefined = tintedTube(sprite, tile.tubeColor)
    if (tube) {
      ctx.drawImage(tube, dest.x, dest.y, dest.width, dest.height)
      return
    }
    ctx.drawImage(
      sprite.image,
      source.x,
      source.y,
      source.width,
      source.height,
      dest.x,
      dest.y,
      dest.width,
      dest.height,
    )
  }
}
