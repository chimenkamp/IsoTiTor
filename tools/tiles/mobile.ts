import { beam, box, cylinder, type Material, type Model, type Part, type Vector } from "./model"

const SIDES: number[] = [-1, 1]
const DECK: number = 21
const TIRE: number = 7
const SHELF_LEVELS: number[] = [22, 48, 74]
const BIN_COLORS: Material[] = ["teal", "amber", "green"]
const SHOULDER: Vector = [-23, 0, 47]
const ELBOW: Vector = [-7, 0, 92]
const WRIST: Vector = [21, 0, 78]

/** Bolt a pair of steel hubs into the rubber tyres at each axle. */
function wheels(x: number, halfWidth: number): Part[] {
  return SIDES.flatMap((side) => {
    const y: number = side * halfWidth
    return [
      beam("rubber", [x, y - side * 6, TIRE], [x, y + side, TIRE], TIRE),
      beam("steel", [x, y + side, TIRE], [x, y + side * 2, TIRE], 4),
    ]
  })
}

/** Fit a cylindrical ranging head with a dark observation band. */
function scanner(x: number, y: number, base: number): Part[] {
  return [
    cylinder("charcoal", x, y, base, 6, 3),
    cylinder("glass", x, y, base + 3, 5, 4),
    cylinder("ivory", x, y, base + 7, 6, 2),
  ]
}

/** Assemble a low mobile platform with leading optical sensors and rear marker lights. */
function carrier(center: number, length: number, width: number, paint: Material): Part[] {
  const front: number = center + length / 2
  const rear: number = center - length / 2
  const half: number = width / 2
  const parts: Part[] = [
    box("rubber", center, 0, 4, length, width - 4, 6),
    box(paint, center, 0, 10, length, width, DECK - 10),
    box("charcoal", front, 0, 8, 2, width - 6, 10),
    box("charcoal", rear, 0, 8, 2, width - 6, 10),
    box("glass", front + 1, 0, 11, 2, 18, 5),
  ]
  for (const side of SIDES) {
    parts.push(
      ...wheels(center + side * (length / 2 - 12), half),
      box("green", front + 1, side * (half - 8), 11, 2, 7, 5),
      box("red", rear - 1, side * (half - 8), 11, 2, 8, 5),
      box("charcoal", center, side * half, 12, 14, 2, 4),
    )
  }
  return parts
}

/** Seal one package with a central strip of tape. */
function carton(x: number, y: number, base: number): Part[] {
  return [box("wood", x, y, base, 28, 24, 21), box("ivory", x, y, base + 16, 5, 25, 5.5)]
}

/** Keep the moving base identical in the loaded and unloaded states. */
function empty(): Part[] {
  return [...carrier(0, 86, 62, "teal"), ...scanner(36, 0, DECK)]
}

/** Stack six cartons on a slatted pallet with clearance for the front scanner. */
function pallet(): Part[] {
  const parts: Part[] = [...empty(), box("wood", -6, 0, DECK + 5, 67, 57, 3)]
  for (const y of [-23, 0, 23]) parts.push(box("wood", -6, y, DECK, 67, 8, 5))
  for (const x of [-21, 9]) {
    for (const y of [-13, 13]) parts.push(...carton(x, y, DECK + 8))
    parts.push(...carton(x, 0, DECK + 30))
  }
  return parts
}

/** Give each removable picking bin a reinforced rim and front and rear labels. */
function bin(y: number, level: number, paint: Material): Part[] {
  const parts: Part[] = [
    box(paint, 0, y, level, 31, 19, 15),
    box(paint, 0, y, level + 15, 33, 20, 3),
    box("charcoal", 0, y, level + 18, 26, 14, 0.5),
  ]
  for (const side of SIDES) parts.push(box("ivory", side * 16, y, level + 7, 2, 10, 5))
  return parts
}

/** Raise a portable three-tier rack clear of the floor on a central lifting turntable. */
function shelf(): Part[] {
  const parts: Part[] = [...carrier(0, 70, 50, "amber"), cylinder("steel", 0, 0, DECK, 21, 1)]
  for (const x of [-20, 20]) {
    for (const y of [-35, 35]) parts.push(box("steel", x, y, 4, 5, 5, 94))
  }
  for (const [row, level] of SHELF_LEVELS.entries()) {
    parts.push(box("charcoal", 0, 0, level, 46, 76, 4))
    for (const [column, y] of [-22, 0, 22].entries()) {
      parts.push(...bin(y, level + 4, BIN_COLORS[(row + column) % BIN_COLORS.length]))
    }
  }
  return parts
}

/** Align transverse rollers between two side-mounted transfer drives. */
function roller(): Part[] {
  const parts: Part[] = [...carrier(0, 86, 62, "white"), box("charcoal", 0, 0, DECK, 80, 57, 4)]
  for (const side of SIDES) {
    parts.push(box("teal", 0, side * 27, DECK, 80, 6, 9), cylinder("red", side * 33, side * 27, DECK + 9, 3, 2))
  }
  for (let x: number = -35; x <= 35; x += 10) parts.push(beam("steel", [x, -24, 28], [x, 24, 28], 4))
  return parts
}

/** Support a twin mast and forward forks on an unmanned counterbalanced truck. */
function forklift(): Part[] {
  const parts: Part[] = [
    ...carrier(-15, 58, 52, "red"),
    box("red", -25, 0, DECK, 36, 46, 17),
    box("charcoal", -25, 0, 38, 34, 43, 4),
    box("amber", 5, 0, 81, 8, 48, 7),
    box("steel", 11, 0, 12, 6, 43, 11),
    ...scanner(5, 0, 88),
  ]
  for (const side of SIDES) {
    parts.push(
      box("charcoal", 5, side * 20, DECK, 8, 7, 60),
      box("steel", 9, side * 20, DECK, 3, 4, 60),
      box("amber", 15, side * 14, 5, 5, 7, 24),
      box("steel", 32, side * 14, 5, 35, 7, 4),
      box("ivory", -25, side * 23, 28, 20, 2, 5),
    )
  }
  return parts
}

/** Project a rear clevis and hitch pin beyond a low, beacon-equipped towing body. */
function tug(): Part[] {
  const parts: Part[] = [
    ...carrier(5, 70, 46, "teal"),
    box("amber", 11, 0, DECK, 44, 39, 13),
    box("charcoal", 12, 0, 34, 38, 34, 3),
    ...scanner(20, 0, 37),
    cylinder("charcoal", 1, 0, 37, 3, 22),
    cylinder("amber", 1, 0, 59, 5, 6),
    cylinder("steel", -42, 0, 6, 3, 17),
    cylinder("red", -42, 0, 23, 5, 3),
  ]
  for (const z of [7, 17]) parts.push(box("charcoal", -39, 0, z, 20, 16, 4))
  for (const x of [-24, -18]) parts.push(box("steel", x, 0, DECK, 3, 33, 2))
  return parts
}

/** Mount a bearing and a contrasting pair of end caps across a pitch joint. */
function joint([x, y, z]: Vector): Part[] {
  return [beam("charcoal", [x, y - 10, z], [x, y + 10, z], 9), beam("white", [x, y - 11, z], [x, y + 11, z], 5)]
}

/** Articulate a two-link arm above the tote with the gripper pointing down. */
function picker(): Part[] {
  const parts: Part[] = [
    ...carrier(0, 86, 58, "white"),
    cylinder("charcoal", -23, 0, DECK, 16, 6),
    cylinder("teal", -23, 0, DECK + 6, 12, 20),
    beam("teal", SHOULDER, ELBOW, 7),
    beam("teal", ELBOW, WRIST, 7),
    ...joint(SHOULDER),
    ...joint(ELBOW),
    ...joint(WRIST),
    cylinder("steel", 21, 0, 60, 5, 18),
    box("charcoal", 21, 0, 56, 23, 10, 6),
    box("amber", 21, 0, DECK, 37, 45, 20),
    box("amber", 21, 0, DECK + 20, 40, 48, 4),
    box("charcoal", 21, 0, DECK + 24, 33, 41, 1),
  ]
  for (const side of SIDES) parts.push(box("steel", 21 + side * 9, 0, 49, 4, 8, 8))
  return parts
}

export const mobile: Model[] = [
  { id: "amr-pallet", title: "Pallet AMR", parts: pallet() },
  { id: "amr-empty", title: "Empty AMR", parts: empty() },
  { id: "amr-shelf", title: "Shelf AMR", parts: shelf() },
  { id: "amr-roller", title: "Roller AMR", parts: roller() },
  { id: "agv-forklift", title: "AGV forklift", parts: forklift() },
  { id: "agv-tug", title: "Tow AGV", parts: tug() },
  { id: "amr-picker", title: "Picking AMR", parts: picker() },
]
