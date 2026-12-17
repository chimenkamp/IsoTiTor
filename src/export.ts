import { drawOrder } from "./drawOrder"
import type { Media } from "./media"
import type { Layer, Project, Rect } from "./types"

export type ImageFormat = "png" | "jpeg" | "webp"

const MAX_SIDE: number = 16_384
const MAX_PIXELS: number = 64_000_000
const ENCODER_QUALITY: number = 0.95
const BACKGROUND: string = "#ffffff"

/** Skip invisible content in both the output dimensions and the actual drawing. */
function visible(layer: Layer): boolean {
  return layer.visible && layer.opacity > 0 && layer.tiles.length > 0
}

/** Calculate the visible crop in final output pixels without allocating an image. */
export function exportBounds(project: Project, media: Media, scale: number): Rect {
  if (!Number.isFinite(scale) || scale <= 0) throw new RangeError("Choose a positive export scale.")
  let x: number = Infinity
  let y: number = Infinity
  let right: number = -Infinity
  let bottom: number = -Infinity
  for (const layer of project.layers) {
    if (!visible(layer)) continue
    for (const tile of layer.tiles) {
      const rect: Rect = media.rect(tile, project.tileSize * scale)
      x = Math.min(x, rect.x)
      y = Math.min(y, rect.y)
      right = Math.max(right, rect.x + rect.width)
      bottom = Math.max(bottom, rect.y + rect.height)
    }
  }
  if (!Number.isFinite(x)) throw new Error("Add a visible tile to export an image.")
  return { x, y, width: Math.ceil(right - x), height: Math.ceil(bottom - y) }
}

/** Allocate a bounded export surface, with a second surface only for translucent layers. */
function surface({ width, height }: Rect): CanvasRenderingContext2D {
  if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
    throw new RangeError("Image too large. Reduce the export scale or tile size.")
  }
  const canvas: HTMLCanvasElement = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d")
  if (!ctx) throw new Error("Cannot create the export canvas.")
  ctx.imageSmoothingQuality = "high"
  return ctx
}

/**
 * Draw the visible portion of a single stack in projected order.
 *
 * @param ctx Output canvas or layer buffer.
 * @param layer Layer to draw.
 * @param media Loaded project artwork.
 * @param size Width of a grid cell in output pixels.
 * @param crop Visible rectangle in world pixels.
 * @returns Nothing.
 */
function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer, media: Media, size: number, crop: Rect): void {
  ctx.save()
  ctx.translate(-crop.x, -crop.y)
  for (const tile of drawOrder(layer.tiles)) {
    const area: Rect = media.rect(tile, size)
    if (area.x + area.width < crop.x || area.x > crop.x + crop.width) continue
    if (area.y + area.height < crop.y || area.y > crop.y + crop.height) continue
    media.draw(ctx, tile, size)
  }
  ctx.restore()
}

/**
 * Composite each layer as a group so overlapping tiles share its opacity.
 *
 * @param output Destination canvas.
 * @param project Document to render.
 * @param media Loaded project artwork.
 * @param size Width of a grid cell in output pixels.
 * @param crop Visible rectangle in world pixels.
 * @returns Nothing.
 */
export function drawLayers(
  output: CanvasRenderingContext2D,
  project: Project,
  media: Media,
  size: number,
  crop: Rect,
): void {
  let buffer: CanvasRenderingContext2D | undefined
  for (const layer of project.layers) {
    if (!visible(layer)) continue
    const translucent: boolean = layer.opacity < 1
    const ctx: CanvasRenderingContext2D = translucent ? (buffer ??= surface(crop)) : output
    if (translucent) ctx.clearRect(0, 0, crop.width, crop.height)
    drawLayer(ctx, layer, media, size, crop)
    if (translucent) {
      output.globalAlpha = layer.opacity
      output.drawImage(ctx.canvas, 0, 0)
      output.globalAlpha = 1
    }
  }
}

/** Reject browser encoder failures, including silent fallback to a different MIME type. */
function encode(canvas: HTMLCanvasElement, format: ImageFormat): Promise<Blob> {
  const mime: string = `image/${format}`
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob: Blob | null): void => {
        if (blob?.type === mime) resolve(blob)
        else reject(new Error(`The browser could not encode this image as ${format.toUpperCase()}.`))
      },
      mime,
      ENCODER_QUALITY,
    )
  })
}

/** Render the whole composition without viewport clipping, editor overlays or selection. */
export async function exportImage(
  project: Project,
  media: Media,
  format: ImageFormat,
  scale: number,
  transparent: boolean,
): Promise<Blob> {
  const crop: Rect = exportBounds(project, media, scale)
  const output: CanvasRenderingContext2D = surface(crop)
  if (!transparent || format === "jpeg") {
    output.fillStyle = BACKGROUND
    output.fillRect(0, 0, crop.width, crop.height)
  }
  drawLayers(output, project, media, project.tileSize * scale, crop)
  return encode(output.canvas, format)
}
