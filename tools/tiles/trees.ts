import { mound, tuft } from "./foliage"
import { beam, cylinder, taper, type Material, type Model, type Part, type Vector } from "./model"

type Crown = [leaves: Material, base: Vector, radius: number, height: number]
const OAK: Crown[] = [
  ["pine", [-18, -12, 51], 28, 54],
  ["leaf", [18, -10, 52], 30, 62],
  ["leaf", [-17, 18, 54], 30, 62],
  ["leaf", [18, 15, 58], 24, 48],
  ["lime", [-2, 0, 83], 35, 54],
]
const CHERRY: Crown[] = [
  ["blossom", [-24, -10, 47], 24, 35],
  ["blossom", [21, -19, 51], 27, 38],
  ["blossom", [-10, 20, 46], 29, 42],
  ["blossom", [24, 15, 49], 21, 33],
  ["blossom", [0, -4, 66], 31, 39],
]
const MAPLE: Crown[] = [
  ["red", [-20, 0, 45], 24, 43],
  ["maple", [13, -17, 50], 25, 58],
  ["maple", [10, 17, 49], 26, 52],
  ["maple", [-7, 2, 78], 26, 56],
  ["amber", [-4, 0, 106], 17, 36],
]
const BIRCH: Crown[] = [
  ["leaf", [-14, 5, 65], 21, 49],
  ["grass", [15, 5, 74], 20, 44],
  ["lime", [2, -11, 80], 22, 53],
  ["lime", [-4, 0, 107], 16, 42],
]
const BARK_BANDS: number[] = [10, 18, 33, 38, 51, 63]
const FALLEN_PETALS: [number, number][] = [
  [-18, 12],
  [-23, 8],
  [12, 16],
  [19, 19],
  [6, -23],
  [12, -20],
]
const PINE_TRUNK: number = 43
const PINE_TIERS: Crown[] = [
  ["pine", [0, 0, PINE_TRUNK], 42, 65],
  ["green", [0, 0, 73], 34, 59],
  ["leaf", [0, 0, 103], 23, 53],
]
const BRANCH_FORK: number = 0.6
const BRANCH_RADIUS: number = 0.48
const ROOT_FLARE: number = 1.65
const ROOT_HEIGHT: number = 15
const BIRCH_RADIUS: number = 4
const CYPRESS_RADIUS: number = 0.15
const CYPRESS_SHOULDER: number = 0.35
const CYPRESS_PEAK: number = 0.72
const CYPRESS_PEAK_RADIUS: number = 0.75

/**
 * Fork a trunk into individually shaded clusters of foliage.
 *
 * @param crowns Positions, sizes and materials of leaf clusters.
 * @param radius Trunk radius above the roots.
 * @param bark Trunk material.
 * @returns A tree with exposed branches and a flared base.
 */
function broadleaf(crowns: Crown[], radius: number, bark: Material = "bark"): Part[] {
  const top: number = Math.max(...crowns.map(([, base]) => base[2]))
  const parts: Part[] = [
    taper(bark, [0, 0, 0], [0, 0, ROOT_HEIGHT], radius * ROOT_FLARE, radius),
    cylinder(bark, 0, 0, ROOT_HEIGHT, radius, top - ROOT_HEIGHT),
    ...tuft(-radius, radius, 12),
    ...tuft(radius * 2, -radius, 8),
  ]
  for (const [leaves, base, width, height] of crowns) {
    const [x, y, z]: Vector = base
    parts.push(beam(bark, [0, 0, z * BRANCH_FORK], [x, y, z + radius], radius * BRANCH_RADIUS))
    parts.push(...mound(leaves, base, width, height))
  }
  return parts
}

/**
 * Draw the silver birch's horizontal bark markings.
 *
 * @returns A slender white tree.
 */
function birch(): Part[] {
  const bands: Part[] = BARK_BANDS.map((z) => cylinder("stone", 0, 0, z, BIRCH_RADIUS + 0.3, 1.5))
  return [...broadleaf(BIRCH, BIRCH_RADIUS, "ivory"), ...bands]
}

/**
 * Stack successively narrower tiers of evergreen branches.
 *
 * @returns A single tall conifer.
 */
function pine(): Part[] {
  const parts: Part[] = [cylinder("bark", 0, 0, 0, 6, PINE_TRUNK), ...tuft(9, 0, 10), ...tuft(4, 11, 7)]
  for (const [color, base, radius, height] of PINE_TIERS) {
    parts.push(taper(color, base, [0, 0, base[2] + height], radius, 0))
  }
  return parts
}

/**
 * Give a narrow evergreen a tall, tapered tip.
 *
 * @param x Trunk position.
 * @param height Height of the tip.
 * @param color Foliage material.
 * @returns A columnar cypress.
 */
function cypress(x: number, height: number, color: Material): Part[] {
  const radius: number = height * CYPRESS_RADIUS
  const peakRadius: number = radius * CYPRESS_PEAK_RADIUS
  const shoulder: Vector = [x, 0, height * CYPRESS_SHOULDER]
  const peak: Vector = [x, 0, height * CYPRESS_PEAK]
  return [
    cylinder("bark", x, 0, 0, 4, 24),
    taper(color, [x, 0, 18], shoulder, radius / 2, radius),
    taper(color, shoulder, peak, radius, peakRadius),
    taper(color, peak, [x, 0, height], peakRadius, 0),
  ]
}

export const trees: Model[] = [
  { id: "tree-oak", title: "Oak tree", parts: broadleaf(OAK, 8) },
  { id: "tree-pine", title: "Pine tree", parts: pine() },
  { id: "tree-birch", title: "Silver birch", parts: birch() },
  {
    id: "tree-cherry",
    title: "Cherry blossom",
    parts: [...broadleaf(CHERRY, 6), ...FALLEN_PETALS.map(([x, y]) => cylinder("blossom", x, y, 0, 2, 0.6))],
  },
  { id: "tree-maple", title: "Autumn maple", parts: broadleaf(MAPLE, 6) },
  { id: "tree-cypress", title: "Cypress pair", parts: [...cypress(-18, 136, "pine"), ...cypress(21, 98, "green")] },
]
