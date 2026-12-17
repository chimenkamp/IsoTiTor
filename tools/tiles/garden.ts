import { flower, mound, tuft } from "./foliage"
import { box, cylinder, taper, type Material, type Model, type Part, type Vector } from "./model"

const SHRUBS: Part[] = [
  ...mound("pine", [-17, -8, 0], 24, 37),
  ...mound("leaf", [16, -2, 0], 25, 29),
  ...mound("lime", [-5, 19, 0], 19, 24),
  ...tuft(23, 20, 12),
  ...tuft(-31, 15, 9),
]
const ROCKS: Part[] = [
  ...mound("stone", [-13, -10, 0], 30, 39),
  ...mound("steel", [19, 0, 0], 20, 25),
  ...mound("stone", [-4, 23, 0], 16, 15),
  ...mound("steel", [21, 22, 0], 8, 9),
  ...tuft(-26, 19, 17),
  ...tuft(27, -16, 14),
]
const HEDGE_TOP: Vector[] = [
  [-33, 1, 21],
  [-17, -2, 24],
  [0, 1, 20],
  [15, 0, 25],
  [34, 2, 22],
]
const HEDGE: Part[] = [
  box("pine", 0, 0, 0, 100, 24, 6),
  box("leaf", 0, 0, 6, 100, 29, 26),
  ...HEDGE_TOP.flatMap(([x, y, height]) => mound("leaf", [x, y, 21], 16, height)),
  ...mound("leaf", [-25, 12, 12], 8, 17),
  ...mound("leaf", [24, -12, 9], 10, 23),
  ...tuft(12, 15, 11),
]
const BED_ROWS: number[] = [-10, 10]
const BED_COLUMNS: number[] = [-33, -17, 0, 17, 33]
const FLOWERS: Material[] = ["red", "ivory", "blossom", "amber"]
const BLOOM_HEIGHTS: number[] = [21, 25]
const BED_SOIL: number = 10
const REED_LEAF_HEIGHT: number = 0.75
const REEDS: Vector[] = [
  [-20, -5, 38],
  [-9, 6, 29],
  [2, -8, 44],
  [11, 5, 34],
  [22, -9, 25],
]
const PAD_CLUSTERS: Vector[] = [
  [-18, -12, 18],
  [16, -18, 12],
  [12, 13, 16],
  [-18, 20, 9],
  [34, 3, 6],
]
const LEAF_HEIGHT: number = 1.5
const SEED_HEAD: number = 11

/**
 * Fill a raised timber bed with two staggered rows of flowers.
 *
 * @returns Edging, soil, foliage and blooms.
 */
function flowerBed(): Part[] {
  const parts: Part[] = [box("bark", 0, 0, 0, 94, 48, 9), box("earth", 0, 0, 9, 88, 42, 1)]
  for (const [row, y] of BED_ROWS.entries()) {
    for (const [column, x] of BED_COLUMNS.entries()) {
      const color: Material = FLOWERS[(column + row) % FLOWERS.length]
      const tip: number = BLOOM_HEIGHTS[(column + row) % BLOOM_HEIGHTS.length]
      parts.push(...mound("leaf", [x, y, BED_SOIL], 10, 9), ...flower(color, [x, y, tip], 7))
    }
  }
  return parts
}

/**
 * Grow a cattail above its fanned leaves.
 *
 * @param reed Stem position and height.
 * @returns A reed with a brown seed head.
 */
function cattail([x, y, height]: Vector): Part[] {
  return [
    ...tuft(x, y, height * REED_LEAF_HEIGHT),
    cylinder("leaf", x, y, 0, 1, height),
    cylinder("bark", x, y, height, 2.6, SEED_HEAD),
    cylinder("sand", x, y, height + SEED_HEAD, 0.75, 3),
  ]
}

/**
 * Float two blossoms on broad leaves.
 *
 * @returns Water lilies with transparent space between pads.
 */
function lilies(): Part[] {
  const parts: Part[] = PAD_CLUSTERS.map(([x, y, radius]) =>
    taper("leaf", [x, y, 0], [x, y, LEAF_HEIGHT], radius, radius),
  )
  return [...parts, ...flower("blossom", [-18, -12, 4], 10), ...flower("ivory", [12, 13, 4], 8)]
}

export const garden: Model[] = [
  { id: "garden-shrubs", title: "Shrubs", parts: SHRUBS },
  { id: "garden-hedge", title: "Hedge", parts: HEDGE },
  { id: "garden-flowers", title: "Flower bed", parts: flowerBed() },
  { id: "garden-rocks", title: "Boulders", parts: ROCKS },
  { id: "garden-reeds", title: "Cattails", parts: REEDS.flatMap(cattail) },
  { id: "garden-lilies", title: "Water lilies", parts: lilies() },
]
