import manifest from "../../isometric-factory-kit/manifest.json"

type Point = [number, number]
type Ink = "accent" | "light" | "face" | "edge"
type Stroke = [ink: Ink, width: number, start: Point, ...path: Point[]]
interface Overlay {
  id: string
  title: string
  render: (degrees: number) => Uint8Array
}

const [WIDTH, HEIGHT]: number[] = manifest.canvas_px
const [ANCHOR_X, ANCHOR_Y]: number[] = manifest.projection.ground_anchor_px
const [STEP_X, STEP_Y]: number[] = manifest.projection.x_tile_step_px
const UNIT: number = manifest.projection.unit_px
const LABEL_HEIGHT: number = 1.425
const LABEL_SHIFT: number = 0.17
const TARGET_HEIGHT: number = 0.85
const TARGET: Point = [ANCHOR_X, ANCHOR_Y - UNIT * TARGET_HEIGHT]
const QUARTERS: Map<number, Point> = new Map([
  [0, [1, 1]],
  [90, [-1, 1]],
  [180, [-1, -1]],
  [270, [1, -1]],
])
const INK: Record<Exclude<Ink, "accent">, number> = { edge: 0x112434, face: 0x1e3549, light: 0xf2fcff }
const ORIGIN: Point = [0, 0]
const CHANNELS: number = 4
const ALPHA: number = 3
const MAX_BYTE: number = 255
const SHIFTS: number[] = [16, 8, 0]
const ARC_STEP: number = 8
const TO_RADIANS: number = Math.PI / 180
const RIM_DIAMETER: number = 94
const MEDALLION: Stroke[] = [
  ["edge", RIM_DIAMETER, ORIGIN],
  ["accent", 88, ORIGIN],
  ["face", 78, ORIGIN],
]
const PIN: Stroke[] = [
  ["edge", 20, ORIGIN],
  ["accent", 13, ORIGIN],
]
const LEADER_SPACING: number = 17
const LEADER_CLEARANCE: number = 8
const DOT_DIAMETER: number = 10
const DOT_CORE: number = 6
const TRANSFER_TOP: number = -23
const TRANSFER_BOTTOM: number = 11
const ARROW_HEAD: number = 14

/**
 * Composite partially covered edges in straight alpha so the same badge works on light and dark tiles.
 *
 * @param data Native RGBA surface.
 * @param offset Red channel index.
 * @param color Packed RGB paint color.
 * @param coverage Pixel coverage in the range from zero to one.
 */
function blend(data: Uint8Array, offset: number, color: number, coverage: number): void {
  const under: number = ((1 - coverage) * data[offset + ALPHA]) / MAX_BYTE
  const alpha: number = coverage + under
  for (const [channel, shift] of SHIFTS.entries()) {
    const value: number = (color >> shift) & MAX_BYTE
    data[offset + channel] = Math.round((coverage * value + under * data[offset + channel]) / alpha)
  }
  data[offset + ALPHA] = Math.round(alpha * MAX_BYTE)
}

/**
 * Paint a round-ended segment, including a disc for a single point.
 *
 * @param data Native RGBA surface.
 * @param center Screen-space origin of the artwork.
 * @param from Local start.
 * @param to Local end.
 * @param radius Half the stroke width.
 * @param color Packed RGB paint color.
 */
function segment(data: Uint8Array, center: Point, from: Point, to: Point, radius: number, color: number): void {
  const dx: number = to[0] - from[0]
  const dy: number = to[1] - from[1]
  const lengthSquared: number = dx * dx + dy * dy
  const left: number = Math.floor(Math.min(from[0], to[0]) - radius)
  const right: number = Math.ceil(Math.max(from[0], to[0]) + radius)
  const top: number = Math.floor(Math.min(from[1], to[1]) - radius)
  const bottom: number = Math.ceil(Math.max(from[1], to[1]) + radius)
  for (let y: number = top; y < bottom; y++) {
    for (let x: number = left; x < right; x++) {
      const px: number = x + 0.5 - from[0]
      const py: number = y + 0.5 - from[1]
      const along: number = lengthSquared ? Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared)) : 0
      const coverage: number = radius + 0.5 - Math.hypot(px - along * dx, py - along * dy)
      if (coverage <= 0) continue
      const offset: number = ((center[1] + y) * WIDTH + center[0] + x) * CHANNELS
      blend(data, offset, color, Math.min(1, coverage))
    }
  }
}

/**
 * Draw colored paths in their specified stacking order.
 *
 * @param data Native RGBA surface.
 * @param center Origin in the kit canvas.
 * @param accent Highlight color.
 * @param paths Symbol geometry in native pixels.
 */
function draw(data: Uint8Array, center: Point, accent: number, paths: Stroke[]): void {
  for (const [ink, width, start, ...points] of paths) {
    const color: number = ink === "accent" ? accent : INK[ink]
    let previous: Point = start
    if (!points.length) points.push(start)
    for (const point of points) {
      segment(data, center, previous, point, width / 2, color)
      previous = point
    }
  }
}

/**
 * Route a dotted leader from the rim to the same point above the equipment at each rotation.
 *
 * @param center Projected badge center.
 * @returns Dots with a dark outline to preserve contrast over equipment.
 */
function leader(center: Point): Stroke[] {
  const dx: number = center[0] - TARGET[0]
  const dy: number = center[1] - TARGET[1]
  const length: number = Math.hypot(dx, dy)
  const end: number = length - RIM_DIAMETER / 2 - LEADER_CLEARANCE
  const paths: Stroke[] = [...PIN]
  for (let distance: number = LEADER_SPACING; distance < end; distance += LEADER_SPACING) {
    const point: Point = [(dx * distance) / length, (dy * distance) / length]
    paths.push(["edge", DOT_DIAMETER, point], ["accent", DOT_CORE, point])
  }
  return paths
}

/**
 * Keep the icon upright while rotating the label offset around the vertical axis of the cell.
 *
 * @param degrees Native quarter-turn view.
 * @param accent Highlight color.
 * @param glyph Local pictogram paths.
 * @returns A transparent kit-size tile.
 */
function render(degrees: number, accent: number, glyph: Stroke[]): Uint8Array {
  const direction: Point | undefined = QUARTERS.get(degrees)
  if (!direction) throw new RangeError("Use a kit orientation in quarter turns.")
  const center: Point = [
    ANCHOR_X + direction[0] * Math.round(STEP_X * LABEL_SHIFT),
    ANCHOR_Y - UNIT * LABEL_HEIGHT + direction[1] * Math.round(STEP_Y * LABEL_SHIFT),
  ]
  const data: Uint8Array = new Uint8Array(WIDTH * HEIGHT * CHANNELS)
  draw(data, TARGET, accent, leader(center))
  draw(data, center, accent, [...MEDALLION, ...glyph])
  return data
}

/**
 * Trace a curved stroke with explicit endpoints, measured clockwise from the right.
 *
 * @param center Local center.
 * @param radius Distance from the center.
 * @param start First angle in degrees.
 * @param end Final angle in degrees.
 * @returns A connected sequence of points.
 */
function arc(center: Point, radius: number, start: number, end: number): [Point, ...Point[]] {
  const count: number = Math.ceil(Math.abs(end - start) / ARC_STEP)
  /** Convert a position on the arc to a local point. */
  function point(index: number): Point {
    const angle: number = (start + ((end - start) * index) / count) * TO_RADIANS
    return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]
  }
  return [point(0), ...Array.from({ length: count }, (_, index) => point(index + 1))]
}

/**
 * Keep the transfer tray stationary and reverse the arrow for incoming data.
 *
 * @param sign Vertical arrow direction.
 * @returns The transfer symbol.
 */
function transfer(sign: -1 | 1): Stroke[] {
  const tip: number = sign < 0 ? TRANSFER_TOP : TRANSFER_BOTTOM
  const back: number = tip - ARROW_HEAD * sign
  return [
    ["light", 7, [-21, 12], [-21, 22], [21, 22], [21, 12]],
    ["accent", 8, [0, TRANSFER_TOP], [0, TRANSFER_BOTTOM]],
    ["accent", 8, [-ARROW_HEAD, back], [0, tip], [ARROW_HEAD, back]],
  ]
}

/**
 * Bind a distinctive pictogram and accent to the native rotation renderer.
 *
 * @param name Stable design suffix.
 * @param title Gallery label.
 * @param accent Highlight color.
 * @param glyph Local screen-facing symbol.
 * @returns A tile definition for offline generation.
 */
function badge(name: string, title: string, accent: number, glyph: Stroke[]): Overlay {
  return { id: "overlay-" + name, title, render: (degrees: number): Uint8Array => render(degrees, accent, glyph) }
}

export const overlays: Overlay[] = [
  badge("wifi", "Wi-Fi signal", 0x51caff, [
    ["light", 7.5, ...arc([0, 21], 42, 232, 308)],
    ["light", 7.5, ...arc([0, 21], 28, 232, 308)],
    ["accent", 7.5, ...arc([0, 21], 14, 232, 308)],
    ["accent", 11, [0, 21]],
  ]),
  badge("send", "Send data", 0x4bdad3, transfer(-1)),
  badge("receive", "Receive data", 0x8db8ff, transfer(1)),
  badge("radio", "Radio beacon", 0xfac25b, [
    ["light", 6.5, ...arc(ORIGIN, 28, -42, 42)],
    ["light", 6.5, ...arc(ORIGIN, 28, 138, 222)],
    ["accent", 6.5, ...arc(ORIGIN, 17, -42, 42)],
    ["accent", 6.5, ...arc(ORIGIN, 17, 138, 222)],
    ["accent", 13, ORIGIN],
  ]),
  badge("temperature", "Temperature sensor", 0xff9065, [
    ["light", 21, [-6, -17], [-6, 13]],
    ["light", 30, [-6, 13]],
    ["face", 10, [-6, -17], [-6, 13]],
    ["accent", 18, [-6, 13]],
    ["accent", 6, [-6, -7], [-6, 13]],
    ["light", 5, [12, -17], [19, -17]],
    ["light", 5, [12, -6], [16, -6]],
    ["light", 5, [12, 5], [19, 5]],
  ]),
  badge("proximity", "Proximity sensor", 0x65e3b2, [
    ["light", 6.5, [-10, -21], [-21, -21], [-21, -10]],
    ["light", 6.5, [10, -21], [21, -21], [21, -10]],
    ["light", 6.5, [-10, 21], [-21, 21], [-21, 10]],
    ["light", 6.5, [10, 21], [21, 21], [21, 10]],
    ["accent", 22, ORIGIN],
    ["face", 8, ORIGIN],
  ]),
  badge("cloud", "Cloud sync", 0x65cefa, [
    ["light", 6.5, ...arc([-16, 3], 12, 90, 267)],
    ["light", 6.5, ...arc([1, -3], 18, 198, 350)],
    ["light", 6.5, ...arc([17, 5], 11, -85, 90)],
    ["light", 6.5, [-16, 15], [-14, 15]],
    ["light", 6.5, [17, 16], [14, 16]],
    ["accent", 6, [0, 24], [0, -5]],
    ["accent", 6, [-9, 4], [0, -5], [9, 4]],
  ]),
  badge("network", "IoT network", 0xb8a6ff, [
    ["light", 6, [-20, 14], [0, -20], [20, 14], [-20, 14]],
    ["accent", 20, [0, -20]],
    ["face", 8, [0, -20]],
    ["accent", 20, [-20, 14]],
    ["face", 8, [-20, 14]],
    ["accent", 20, [20, 14]],
    ["face", 8, [20, 14]],
  ]),
  badge("pulse", "Live telemetry", 0x74e69e, [["accent", 7, [-28, 2], [-16, 2], [-7, -23], [5, 23], [14, 2], [28, 2]]]),
  badge("alert", "Sensor alert", 0xff7977, [
    ["accent", 7, [0, -26], [26, 19], [-26, 19], [0, -26]],
    ["light", 6.5, [0, -8], [0, 1]],
    ["light", 7.5, [0, 10]],
  ]),
]
