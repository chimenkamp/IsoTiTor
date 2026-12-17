import { tuft } from "./foliage"
import { beam, box, cylinder, taper, type Model, type Part, type Vector } from "./model"

const SIDES: number[] = [-1, 1]
const BENCH_BOARDS: number[] = [-8, 0, 8]
const BACKREST: number[] = [29, 38]
const TABLE_BOARDS: number[] = [-16, -8, 0, 8, 16]
const FENCE_POSTS: number[] = [-45, 0, 45]
const FENCE_RAILS: number[] = [12, 27]
const SIGN_FACES: number[] = [3, 7]
const JETS: number = 8
const BASIN_RADIUS: number = 44
const JET_RADIUS: number = 28
const JET_HEIGHT: number = 51

const LANTERN: Part[] = [
  cylinder("stone", 0, 0, 0, 12, 5),
  taper("charcoal", [0, 0, 5], [0, 0, 20], 9, 5),
  cylinder("teal", 0, 0, 20, 3, 68),
  cylinder("amber", 0, 0, 23, 4, 3),
  cylinder("charcoal", 0, 0, 84, 5, 7),
  taper("teal", [0, 0, 91], [0, 0, 97], 5, 13),
  taper("amber", [0, 0, 97], [0, 0, 117], 11, 14),
  taper("sand", [0, 0, 100], [0, 0, 115], 12, 14),
  taper("charcoal", [0, 0, 117], [0, 0, 120], 19, 18),
  taper("teal", [0, 0, 120], [0, 0, 132], 18, 3),
  cylinder("amber", 0, 0, 132, 2, 5),
  ...SIDES.flatMap((x) => SIDES.map((y) => beam("charcoal", [8 * x, 8 * y, 96], [10 * x, 10 * y, 118], 1.5))),
]
const FENCE: Part[] = [
  ...FENCE_POSTS.flatMap((x) => [box("bark", x, 0, 0, 8, 8, 38), box("wood", x, 0, 38, 9, 9, 3)]),
  ...FENCE_RAILS.map((z) => box("wood", 0, 6, z, 100, 4, 7)),
  ...tuft(-31, 4, 9),
  ...tuft(12, -5, 13),
]
const SIGN: Part[] = [
  cylinder("stone", 0, 0, 0, 9, 5),
  box("bark", 0, 0, 5, 6, 6, 76),
  box("wood", 0, 0, 81, 8, 8, 3),
  ...tuft(-10, 0, 14),
  ...tuft(9, 3, 8),
  box("teal", 7, 5, 61, 58, 4, 15),
  box("amber", -7, 5, 41, 58, 4, 15),
  ...SIGN_FACES.flatMap((y) =>
    SIDES.flatMap((side) => [
      beam("ivory", [31, y, 68], [23, y, 68 + side * 5], 1.4),
      beam("ivory", [-31, y, 48], [-23, y, 48 + side * 5], 1.4),
    ]),
  ),
]

/**
 * Bolt timber slats and armrests to two painted metal supports.
 *
 * @returns A bench facing positive Y.
 */
function bench(): Part[] {
  const parts: Part[] = BENCH_BOARDS.map((y) => box("wood", 0, y, 16, 86, 7, 4))
  for (const z of BACKREST) parts.push(box("earth", 0, -12, z, 86, 4, 7))
  for (const side of SIDES) {
    const x: number = side * 33
    parts.push(
      box("charcoal", x, 0, 0, 8, 28, 3),
      box("teal", x, 0, 3, 5, 6, 10),
      box("teal", x, 0, 13, 6, 25, 3),
      box("teal", x, -15, 13, 5, 4, 32),
      box("teal", x, 8, 20, 4, 4, 7),
      box("teal", x, -1, 27, 4, 25, 3),
    )
  }
  return parts
}

/**
 * Fit a plank tabletop and two benches over crossed timber legs.
 *
 * @returns A freestanding picnic table.
 */
function picnic(): Part[] {
  const parts: Part[] = TABLE_BOARDS.map((y) => box("wood", 0, y, 31, 92, 7, 4))
  for (const side of SIDES) {
    const x: number = side * 30
    parts.push(box("bark", x, 0, 14, 6, 82, 5), box("bark", x, 0, 27, 6, 38, 4))
    for (const leg of SIDES) {
      parts.push(
        beam("earth", [x, leg * 29, 3], [x, -leg * 14, 29], 3),
        box("bark", x, leg * 29, 0, 7, 10, 4),
        box("wood", 0, side * 33 + leg * 4, 19, 92, 7, 4),
      )
    }
  }
  return parts
}

/**
 * Return water from a central pedestal to a stone basin along curved jets.
 *
 * @returns A circular fountain with a raised lip and splash rings.
 */
function fountain(): Part[] {
  const parts: Part[] = [
    cylinder("stone", 0, 0, 0, BASIN_RADIUS, 10),
    cylinder("concrete", 0, 0, 10, BASIN_RADIUS + 2, 4),
    cylinder("water", 0, 0, 14, BASIN_RADIUS - 4, 0.5),
    taper("stone", [0, 0, 14], [0, 0, 32], 12, 6),
    taper("concrete", [0, 0, 32], [0, 0, 38], 6, 15),
    cylinder("water", 0, 0, 38, 13, 1),
    cylinder("teal", 0, 0, 39, 4, 10),
    cylinder("amber", 0, 0, 49, 5, 3),
  ]
  for (let i: number = 0; i < JETS; i++) {
    const angle: number = (i * Math.PI * 2) / JETS
    const x: number = Math.cos(angle) * JET_RADIUS
    const y: number = Math.sin(angle) * JET_RADIUS
    const control: Vector = [x, y, JET_HEIGHT + 22]
    parts.push(
      { kind: "beam", color: "foam", start: [0, 0, JET_HEIGHT], control, end: [x, y, 14], radius: 1.4 },
      cylinder("foam", x, y, 14, 5, 1),
      cylinder("water", x, y, 15, 3, 0.5),
    )
  }
  return parts
}

export const park: Model[] = [
  { id: "park-bench", title: "Park bench", parts: bench() },
  { id: "park-picnic", title: "Picnic table", parts: picnic() },
  { id: "park-lantern", title: "Park lantern", parts: LANTERN },
  { id: "park-fence", title: "Rail fence", parts: FENCE },
  { id: "park-sign", title: "Trail sign", parts: SIGN },
  { id: "park-fountain", title: "Fountain", parts: fountain() },
]
