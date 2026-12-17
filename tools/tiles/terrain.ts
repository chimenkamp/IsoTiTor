import { flower, tuft } from "./foliage"
import { box, taper, type Material, type Model, type Part, type Vector } from "./model"

const CELL: number = 100
const SLAB_DEPTH: number = 2.5
const SURFACE_MARK: number = 0.3
const CHIP_TOP_RADIUS: number = 0.65
const CHIP_HEIGHT: number = 1 / 3
const BLADE_CLUSTERS: Vector[] = [
  [-32, -19, 6],
  [14, -33, 5],
  [-8, 24, 6],
  [35, 18, 5],
  [5, 1, 4],
]
const BLOOMS: [Material, Vector][] = [
  ["ivory", [-35, 12, 8]],
  ["amber", [-28, 17, 7]],
  ["ivory", [-18, -13, 9]],
  ["red", [-20, -25, 7]],
  ["amber", [3, 32, 8]],
  ["ivory", [14, 29, 10]],
  ["red", [28, 1, 8]],
  ["ivory", [24, -10, 7]],
  ["amber", [-4, -35, 7]],
  ["red", [4, 10, 9]],
  ["ivory", [-4, 3, 7]],
  ["amber", [34, -26, 9]],
]
const GRAVEL: Vector[] = [
  [-40, -25, 4],
  [-33, -29, 2],
  [-26, -4, 5],
  [-27, 24, 4],
  [-35, 28, 2],
  [-12, 11, 3],
  [-9, -34, 4],
  [3, -28, 2],
  [-4, 39, 3],
  [3, 32, 4],
  [5, 0, 5],
  [15, -6, 3],
  [20, 17, 4],
  [37, 31, 3],
  [31, -30, 5],
  [33, -19, 2],
  [40, 4, 3],
  [26, 12, 2],
  [-37, 6, 2],
  [14, 40, 2],
]
const EARTH: Vector[] = [
  [-37, 14, 4],
  [-20, -23, 3],
  [1, 3, 4],
  [7, -4, 2],
  [22, 27, 3],
  [37, -22, 3],
]
const RIPPLES: Vector[] = [
  [-34, -15, 17],
  [-24, -10, 10],
  [-12, 31, 20],
  [-1, 36, 8],
  [15, -34, 23],
  [29, -29, 9],
  [0, 6, 14],
  [34, 15, 12],
]
const DUNES: Vector[] = [
  [-30, 13, 19],
  [-20, 18, 9],
  [15, -17, 23],
  [29, -12, 10],
  [21, 33, 12],
]
const GRASS: Part[] = BLADE_CLUSTERS.flatMap(([x, y, height]) => tuft(x, y, height))
const FLOWER_RADIUS: number = 3.5

/**
 * Seat a one-cell surface at the same elevation as the road kit.
 *
 * @param color Surface material.
 * @returns A ground slab with its top at zero.
 */
function ground(color: Material): Part {
  return box(color, 0, 0, -SLAB_DEPTH, CELL, CELL, SLAB_DEPTH)
}

/**
 * Scatter small chips in alternating materials.
 *
 * @param chips Centers and radii of the chips.
 * @param colors Materials used for the scatter.
 * @returns Low pieces of loose stone or soil.
 */
function scatter(chips: Vector[], colors: Material[]): Part[] {
  return chips.map(([x, y, radius], index) =>
    taper(colors[index % colors.length], [x, y, 0], [x, y, radius * CHIP_HEIGHT], radius, radius * CHIP_TOP_RADIUS),
  )
}

/**
 * Break up a level surface with short highlights.
 *
 * @param marks Centers and lengths of the highlights.
 * @param color Highlight material.
 * @returns Narrow surface accents.
 */
function streaks(marks: Vector[], color: Material): Part[] {
  return marks.map(([x, y, length]) => box(color, x, y, 0, length, 2, SURFACE_MARK))
}

export const terrain: Model[] = [
  { id: "terrain-grass", title: "Grass", parts: [ground("grass"), ...GRASS] },
  {
    id: "terrain-meadow",
    title: "Wildflower meadow",
    parts: [ground("grass"), ...GRASS, ...BLOOMS.flatMap(([color, center]) => flower(color, center, FLOWER_RADIUS))],
  },
  { id: "terrain-earth", title: "Bare earth", parts: [ground("earth"), ...scatter(EARTH, ["bark", "wood"])] },
  {
    id: "terrain-gravel",
    title: "Gravel",
    parts: [ground("stone"), ...scatter(GRAVEL, ["steel", "white", "concrete"])],
  },
  { id: "terrain-sand", title: "Sand", parts: [ground("sand"), ...streaks(DUNES, "wood")] },
  { id: "terrain-water", title: "Pond water", parts: [ground("water"), ...streaks(RIPPLES, "foam")] },
]
