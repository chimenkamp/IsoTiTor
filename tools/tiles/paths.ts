import { box, taper, type Model, type Part, type Vector } from "./model"

type Direction = [dx: number, dy: number]
const EAST: Direction = [1, 0]
const SOUTH: Direction = [0, 1]
const WEST: Direction = [-1, 0]
const NORTH: Direction = [0, -1]
const SIDES: number[] = [-1, 1]
const EDGE: number = 50
const HALF_PATH: number = 20
const ARM_LENGTH: number = EDGE - HALF_PATH
const ARM_ROWS: number = 2
const GROUT: number = 1.2
const BED_HEIGHT: number = 0.6
const STONE_HEIGHT: number = 0.9
const STEPS: Vector[] = [
  [-39, 3, 10],
  [-20, -7, 11],
  [1, 4, 12],
  [21, -6, 10],
  [39, 5, 10],
]
const PLANK_PITCH: number = 10
const BRIDGE_POSTS: number[] = [-45, 0, 45]

/**
 * Set a flagstone on a narrow mortar joint.
 *
 * @param x Stone center along X.
 * @param y Stone center along Y.
 * @param width Width including the joint.
 * @param depth Depth including the joint.
 * @returns One paving slab and its bedding.
 */
function paver(x: number, y: number, width: number, depth: number): Part[] {
  return [
    box("wood", x, y, 0, width, depth, BED_HEIGHT),
    box("sand", x, y, BED_HEIGHT, width - GROUT, depth - GROUT, STONE_HEIGHT),
  ]
}

/**
 * Extend a two-stone-wide path from the center square to one cell boundary.
 *
 * @param direction Unit step to the adjoining tile.
 * @returns Paving along the selected axis.
 */
function arm([dx, dy]: Direction): Part[] {
  const pitch: number = ARM_LENGTH / ARM_ROWS
  const parts: Part[] = []
  for (let row: number = 0; row < ARM_ROWS; row++) {
    const distance: number = HALF_PATH + (row + 0.5) * pitch
    for (const side of SIDES) {
      const offset: number = (side * HALF_PATH) / 2
      parts.push(
        ...(dx ? paver(dx * distance, offset, pitch, HALF_PATH) : paver(offset, dy * distance, HALF_PATH, pitch)),
      )
    }
  }
  return parts
}

/**
 * Join the indicated exits at the same square of four central slabs.
 *
 * @param exits Neighbor directions for the unrotated brush piece.
 * @returns A continuous, transparent-edged path.
 */
function paving(...exits: Direction[]): Part[] {
  const center: Part[] = SIDES.flatMap((x) =>
    SIDES.flatMap((y) => paver((x * HALF_PATH) / 2, (y * HALF_PATH) / 2, HALF_PATH, HALF_PATH)),
  )
  return [...center, ...exits.flatMap(arm)]
}

/**
 * Span a cell with a wooden deck and railings clear of the path width.
 *
 * @returns A footbridge with no fixed ground underneath.
 */
function bridge(): Part[] {
  const parts: Part[] = []
  for (let x: number = -EDGE + PLANK_PITCH / 2; x < EDGE; x += PLANK_PITCH) {
    parts.push(box("wood", x, 0, 3, PLANK_PITCH - 1, 52, 4))
  }
  for (const side of SIDES) {
    const y: number = side * 23
    parts.push(box("bark", 0, y, 0, 100, 5, 4), box("teal", 0, y, 24, 100, 4, 4))
    for (const x of BRIDGE_POSTS) {
      parts.push(box("bark", x, y, 7, 5, 5, 23), box("amber", x, y, 30, 6, 6, 2))
    }
  }
  return parts
}

export const paths: Model[] = [
  { id: "path-straight", title: "Straight path", parts: paving(EAST, WEST) },
  { id: "path-corner", title: "Path bend", parts: paving(EAST, SOUTH) },
  { id: "path-tee", title: "Path junction", parts: paving(EAST, SOUTH, WEST) },
  { id: "path-cross", title: "Path crossing", parts: paving(EAST, SOUTH, WEST, NORTH) },
  {
    id: "path-stones",
    title: "Stepping stones",
    parts: STEPS.map(([x, y, radius]) => taper("stone", [x, y, 0], [x, y, 3], radius, radius - 1)),
  },
  { id: "path-bridge", title: "Footbridge", parts: bridge() },
]
