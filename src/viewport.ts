import { drawOrder } from "./drawOrder"
import { drawLayers, exportBounds } from "./export"
import { DIAMOND_ASPECT, projectPoint, snapPoint } from "./grid"
import type { Media } from "./media"
import type { Layer, Point, Project, Rect, Tile } from "./types"

export interface Camera extends Point {
  zoom: number
}
export interface Hit {
  tile: Tile
  layer: Layer
}
export interface Size {
  width: number
  height: number
}
const FIT_WIDTH: number = 0.92
const TOOL_CLEARANCE: number = 154
const MIN_CELL: number = 6
const MAX_CELL: number = 2048
const MAX_FIT: number = 1.5
const GRID_COLOR: string = "#ffffff15"
const GRID_MIN_GAP: number = 12
const SELECT_COLOR: string = "#ff853c"
const VERTEX_RADIUS: number = 3

/** Center the full composition, preserving clearance for the tools. */
export function fit(project: Project, media: Media, screen: Size): Camera {
  const x: number = screen.width / 2
  const y: number = screen.height / 2
  if (!project.layers.some((item) => item.visible && item.opacity && item.tiles.length)) return { x, y, zoom: 1 }
  const area: Rect = exportBounds(project, media, 1)
  const scale: number = Math.min(
    (screen.width * FIT_WIDTH) / area.width,
    (screen.height - TOOL_CLEARANCE) / area.height,
    MAX_FIT,
  )
  const zoom: number = Math.max(MIN_CELL / project.tileSize, scale)
  return { x: x - (area.x + area.width / 2) * zoom, y: y - (area.y + area.height / 2) * zoom, zoom }
}

/** Keep the same world location beneath the zoom focus. */
export function zoomAt(camera: Camera, point: Point, size: number, target: number): Camera {
  const zoom: number = Math.max(MIN_CELL / size, Math.min(MAX_CELL / size, target))
  const ratio: number = zoom / camera.zoom
  return { zoom, x: point.x - (point.x - camera.x) * ratio, y: point.y - (point.y - camera.y) * ratio }
}

/** Convert a canvas location to a snapped grid cell. */
export function cellAt(point: Point, camera: Camera, size: number): Point {
  return snapPoint({ x: point.x - camera.x, y: point.y - camera.y }, size * camera.zoom)
}

/**
 * Pick the first nontransparent sprite pixel in reverse paint order.
 *
 * @param project Active document.
 * @param media Loaded project artwork.
 * @param camera Current canvas transform.
 * @param point Local pointer position.
 * @param only Optional layer restriction for erasing or isolated selection.
 * @returns The topmost editable hit, if any.
 */
export function pick(project: Project, media: Media, camera: Camera, point: Point, only?: Layer): Hit | undefined {
  const position: Point = { x: point.x - camera.x, y: point.y - camera.y }
  const layers: Layer[] = only ? [only] : project.layers
  for (let i: number = layers.length - 1; i >= 0; i--) {
    const layer: Layer = layers[i]
    if (!layer.visible || layer.locked || !layer.opacity) continue
    const tiles: Tile[] = drawOrder(layer.tiles)
    for (let j: number = tiles.length - 1; j >= 0; j--) {
      const tile: Tile = tiles[j]
      if (media.hit(tile, position, project.tileSize * camera.zoom)) return { layer, tile }
    }
  }
}

/** Draw two families of shared diamond edges, reducing density at distant zooms. */
function drawGrid(ctx: CanvasRenderingContext2D, area: Rect, size: number, dpr: number): void {
  let gap: number = size / DIAMOND_ASPECT
  while (gap < GRID_MIN_GAP * dpr) gap *= 2
  const rise: number = area.width / DIAMOND_ASPECT
  ctx.lineWidth = dpr
  ctx.strokeStyle = GRID_COLOR
  ctx.beginPath()
  for (const sign of [-1, 1]) {
    const base: number = -area.y + (sign * area.x) / DIAMOND_ASPECT + gap / 2
    for (let y: number = (base % gap) - gap * (1 + Math.ceil(rise / gap)); y < area.height + rise; y += gap) {
      ctx.moveTo(0, y)
      ctx.lineTo(area.width, y + sign * rise)
    }
  }
  ctx.stroke()
}

/** Show the selected ground footprint and its four corners. */
function highlight(ctx: CanvasRenderingContext2D, cell: Point, size: number, dpr: number, ghost: boolean): void {
  const { x, y }: Point = projectPoint(cell, size)
  const w: number = size / 2
  const h: number = w / DIAMOND_ASPECT
  const points: Point[] = [
    { x: x - w, y },
    { x, y: y - h },
    { x: x + w, y },
    { x, y: y + h },
  ]
  ctx.strokeStyle = SELECT_COLOR
  ctx.fillStyle = ghost ? "#ff853c35" : "#ff853c18"
  ctx.lineWidth = dpr * 2
  ctx.beginPath()
  for (const p of points) ctx.lineTo(p.x, p.y)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  if (ghost) return
  ctx.fillStyle = SELECT_COLOR
  for (const p of points) {
    ctx.beginPath()
    ctx.arc(p.x, p.y, VERTEX_RADIUS * dpr, 0, Math.PI * 2)
    ctx.fill()
  }
}

interface RenderOptions {
  camera: Camera
  project: Project
  media: Media
  grid: boolean
  selection?: Tile
  ghost?: Tile
}

/** Render the viewport in device pixels, sharing the export compositor. */
export function render(canvas: HTMLCanvasElement, options: RenderOptions): void {
  const { camera, project, media, grid, selection, ghost }: RenderOptions = options
  const dpr: number = window.devicePixelRatio
  const ctx: CanvasRenderingContext2D = canvas.getContext("2d")!
  const size: number = project.tileSize * camera.zoom * dpr
  const area: Rect = { x: -camera.x * dpr, y: -camera.y * dpr, width: canvas.width, height: canvas.height }
  ctx.clearRect(0, 0, area.width, area.height)
  if (grid) drawGrid(ctx, area, size, dpr)
  ctx.imageSmoothingQuality = "high"
  drawLayers(ctx, project, media, size, area)
  ctx.save()
  ctx.translate(-area.x, -area.y)
  if (selection) highlight(ctx, selection, size, dpr, false)
  if (ghost) {
    highlight(ctx, ghost, size, dpr, true)
    ctx.globalAlpha = 0.72
    media.draw(ctx, ghost, size)
  }
  ctx.restore()
}
