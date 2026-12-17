import expansion from "./expansion.json"
import type { Sprite } from "./media"
import type { TubeColor } from "./types"

export const TUBE_COLORS: Record<TubeColor, [number, number, number]> = {
  blue: [42, 186, 255],
  teal: [45, 228, 200],
  green: [136, 230, 71],
  yellow: [255, 218, 61],
  orange: [255, 140, 53],
  red: [255, 82, 73],
  pink: [255, 98, 189],
  purple: [180, 129, 255],
}
export const DEFAULT_TUBE_COLOR: TubeColor = "blue"
export const TUBE_IDS: Set<string> = new Set(
  expansion.filter((item) => item.category === "tubes").map((item) => item.id),
)

const CHANNELS: number = 4
const BLUE: number = 2
const MAX_VALUE: number = 255
const TINTS: WeakMap<Sprite, Map<TubeColor, HTMLCanvasElement>> = new WeakMap()

/** Reuse the native blue channel as lighting intensity and leave the alpha mask intact. */
function recolor(sprite: Sprite, color: TubeColor): HTMLCanvasElement {
  const { x, y, width, height } = sprite.bounds
  const canvas: HTMLCanvasElement = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context: CanvasRenderingContext2D | null = canvas.getContext("2d")
  if (!context) throw new Error("Cannot create the tube image.")
  context.drawImage(sprite.image, x, y, width, height, 0, 0, width, height)
  const image: ImageData = context.getImageData(0, 0, width, height)
  const [red, green, blue] = TUBE_COLORS[color]
  for (let i: number = 0; i < image.data.length; i += CHANNELS) {
    const light: number = image.data[i + BLUE] / MAX_VALUE
    image.data[i] = red * light
    image.data[i + 1] = green * light
    image.data[i + BLUE] = blue * light
  }
  context.putImageData(image, 0, 0)
  return canvas
}

/** Cache only the tight visible region for each orientation and color actually in use. */
export function tintedTube(sprite: Sprite, color?: TubeColor): HTMLCanvasElement | undefined {
  if (!color || color === DEFAULT_TUBE_COLOR) return
  const colors: Map<TubeColor, HTMLCanvasElement> = TINTS.get(sprite) ?? new Map()
  const cached: HTMLCanvasElement | undefined = colors.get(color)
  if (cached) return cached
  const canvas: HTMLCanvasElement = recolor(sprite, color)
  colors.set(color, canvas)
  TINTS.set(sprite, colors)
  return canvas
}
