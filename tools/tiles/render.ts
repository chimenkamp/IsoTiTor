import manifest from "../../isometric-factory-kit/manifest.json"
import { cross, difference, faces } from "./geometry"
import type { Material, Part, Vector } from "./model"

// Native kit shades in world +X, +Y, +Z order. Light stays fixed as the geometry turns.
const SHADES: Record<Material, Vector> = {
  steel: [0x567885, 0x7e9faa, 0xb9ced3],
  white: [0x7895a2, 0xafc5c9, 0xe5efed],
  charcoal: [0x233142, 0x2f4052, 0x47596a],
  teal: [0x1b626f, 0x2e8a89, 0x56b8ab],
  amber: [0xc48636, 0xe8aa4a, 0xffd074],
  glass: [0x2e5368, 0x407888, 0x78c4c9],
  wood: [0x946b4a, 0xb88e62, 0xd9b78b],
  red: [0x9f4140, 0xd15d51, 0xec8374],
  green: [0x31715e, 0x408a70, 0x64bc8b],
  ivory: [0xbeccc8, 0xdce7dd, 0xfafcf4],
  rubber: [0x1a2632, 0x253340, 0x364859],
  concrete: [0xa8bebe, 0xc6d5d2, 0xe5ede9],
  tube: [0x16658c, 0x208cbd, 0x2abaff],
  grass: [0x518455, 0x70a95c, 0x92c969],
  leaf: [0x28684c, 0x4c9850, 0x83c653],
  lime: [0x4d8c49, 0x7db942, 0xb9dc5a],
  pine: [0x174d47, 0x23795c, 0x4eaa75],
  bark: [0x614033, 0x925c40, 0xc98d5d],
  blossom: [0xc95378, 0xed829a, 0xffc7cf],
  maple: [0xb6472a, 0xe8752e, 0xffb637],
  water: [0x24708d, 0x399db2, 0x55bbcf],
  foam: [0x579fbe, 0x7ad4dc, 0xaff0eb],
  sand: [0xb68b60, 0xd8ad71, 0xf6d797],
  earth: [0x805039, 0xa36943, 0xc28b5d],
  stone: [0x536474, 0x7a8990, 0xafbebf],
}
const SUBPIXELS: number = 3
const MAX_BYTE: number = 255
const CHANNEL_SHIFTS: number[] = [16, 8, 0]
const CELL_UNITS: number = 100
const [WIDTH, HEIGHT]: number[] = manifest.canvas_px
const STRIDE: number = WIDTH * SUBPIXELS
const ROWS: number = HEIGHT * SUBPIXELS
const PROJECTION: typeof manifest.projection = manifest.projection

interface Surface {
  color: Uint32Array
  depth: Float64Array
}

/** Rotate a point or normal about the vertical world axis. */
function rotate([x, y, z]: Vector, degrees: number): Vector {
  switch (degrees) {
    case 0:
      return [x, y, z]
    case 90:
      return [-y, x, z]
    case 180:
      return [-x, -y, z]
    case 270:
      return [y, -x, z]
    default:
      throw new RangeError("Use a kit orientation in quarter turns.")
  }
}

/** Project world positions to screen coordinates and depth. */
function project([x, y, z]: Vector): Vector {
  const [cx, cy]: number[] = PROJECTION.ground_anchor_px
  const [dx, dy]: number[] = PROJECTION.x_tile_step_px
  return [
    (cx + ((x - y) * dx) / CELL_UNITS) * SUBPIXELS,
    (cy + ((x + y) * dy - z * PROJECTION.unit_px) / CELL_UNITS) * SUBPIXELS,
    x + y + z,
  ]
}

/** Blend the kit's flat axis shades across the bevels of cylindrical parts. */
function shade(color: Material, axis: Vector): number {
  if (axis[0] + axis[1] + axis[2] <= 0) return 0
  const weights: number[] = axis.map((n) => Math.max(n, 0))
  const total: number = weights[0] + weights[1] + weights[2]
  let rgb: number = 0
  for (const shift of CHANNEL_SHIFTS) {
    const sum: number = SHADES[color].reduce((value, c, i) => value + ((c >> shift) & MAX_BYTE) * weights[i], 0)
    rgb |= Math.round(sum / total) << shift
  }
  return rgb
}

/** Fill a triangle with interpolated depth so intersecting parts occlude correctly. */
function triangle(surface: Surface, color: number, a: Vector, b: Vector, c: Vector): void {
  const [dx, dy, dz]: Vector = difference(b, a)
  const [ex, ey, ez]: Vector = difference(c, a)
  const area: number = dx * ey - dy * ex
  if (!area) return
  const startX: number = Math.floor(Math.min(a[0], b[0], c[0]))
  const endX: number = Math.ceil(Math.max(a[0], b[0], c[0]))
  const startY: number = Math.floor(Math.min(a[1], b[1], c[1]))
  const endY: number = Math.ceil(Math.max(a[1], b[1], c[1]))
  if (startX < 0 || startY < 0 || endX > STRIDE || endY > ROWS) throw new RangeError("Tile would be clipped.")
  for (let y: number = startY; y < endY; y++) {
    const py: number = y + 0.5 - a[1]
    for (let x: number = startX; x < endX; x++) {
      const px: number = x + 0.5 - a[0]
      const u: number = (px * ey - py * ex) / area
      const v: number = (dx * py - dy * px) / area
      if (u < 0 || v < 0 || u + v > 1) continue
      const i: number = y * STRIDE + x
      const depth: number = a[2] + u * dz + v * ez
      if (depth < surface.depth[i]) continue
      surface.depth[i] = depth
      surface.color[i] = color
    }
  }
}

/** Resolve covered samples to straight alpha so transparent edges stay free of dark fringes. */
function resolvePixel(surface: Surface, output: Uint8Array, x: number, y: number): void {
  const first: number = (y * STRIDE + x) * SUBPIXELS
  let samples: number = 0
  let red: number = 0
  let green: number = 0
  let blue: number = 0
  for (let j: number = 0; j < SUBPIXELS; j++) {
    for (let i: number = 0; i < SUBPIXELS; i++) {
      const color: number = surface.color[first + j * STRIDE + i]
      if (!color) continue
      samples++
      red += color >> 16
      green += (color >> 8) & MAX_BYTE
      blue += color & MAX_BYTE
    }
  }
  if (!samples) return
  const offset: number = 4 * (y * WIDTH + x)
  output[offset] = Math.round(red / samples)
  output[offset + 1] = Math.round(green / samples)
  output[offset + 2] = Math.round(blue / samples)
  output[offset + 3] = Math.round((MAX_BYTE * samples) / (SUBPIXELS * SUBPIXELS))
}

/** Reduce the supersampled surface to one native kit canvas. */
function pixels(surface: Surface): Uint8Array {
  const output: Uint8Array = new Uint8Array(WIDTH * HEIGHT * 4)
  for (let y: number = 0; y < HEIGHT; y++) {
    for (let x: number = 0; x < WIDTH; x++) resolvePixel(surface, output, x, y)
  }
  return output
}

/** Project and triangulate the visible side of a convex face. */
function drawFace(surface: Surface, material: Material, face: Vector[], degrees: number): void {
  const normal: Vector = cross(difference(face[1], face[0]), difference(face[2], face[0]))
  const color: number = shade(material, rotate(normal, degrees))
  if (!color) return
  const points: Vector[] = face.map((point) => project(rotate(point, degrees)))
  for (let i: number = 2; i < points.length; i++) triangle(surface, color, points[0], points[i - 1], points[i])
}

/** Render a single model in one native orientation as transparent RGBA. */
export function render(parts: Part[], degrees: number): Uint8Array {
  const surface: Surface = {
    color: new Uint32Array(STRIDE * ROWS),
    depth: new Float64Array(STRIDE * ROWS).fill(-Infinity),
  }
  for (const part of parts) {
    for (const face of faces(part)) drawFace(surface, part.color, face, degrees)
  }
  return pixels(surface)
}
