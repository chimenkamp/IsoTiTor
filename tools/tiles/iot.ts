import { beam, box, cylinder, type Material, type Model, type Part, type Vector } from "./model"

const SIDES: number[] = [-1, 1]
const INDICATORS: Material[] = ["green", "green", "amber", "green"]
const BARS: number[] = [10, 22, 16, 29, 24]
const TREND: number[] = [61, 69, 66, 78, 74, 84]
const SCREEN_FACE: number = 5
const GRAPH_OFFSET: number = 1.5
const RACK_SLOTS: number[] = [10, 24, 38, 52, 66, 80]
const DESKTOP: number = 44

/** Bolt a cabinet or display pedestal to a weighted floor plate. */
function plinth(width: number): Part[] {
  const parts: Part[] = [box("charcoal", 0, 0, 0, width, 34, 4), box("steel", 0, 0, 4, width - 4, 30, 2)]
  for (const side of SIDES) {
    for (const y of [-10, 10]) parts.push(cylinder("white", side * (width / 2 - 7), y, 6, 2, 1))
  }
  return parts
}

/** Fit a swivel mount and two outward-canted radio aerials. */
function antenna(side: number): Part[] {
  const joint: Vector = [side * 22, -7, 76]
  return [
    cylinder("steel", joint[0], joint[1], 70, 5, 6),
    beam("charcoal", joint, [side * 31, -7, 104], 2.5),
    beam("teal", [side * 31, -7, 104], [side * 32, -7, 107], 2.5),
  ]
}

/** Set network sockets and link lights into a contrasting faceplate. */
function ports(): Part[] {
  const parts: Part[] = [box("charcoal", 0, 16, 42, 57, 3, 21)]
  for (const [index, color] of INDICATORS.entries()) {
    const x: number = index * 13 - 19.5
    parts.push(box("steel", x, 18, 45, 10, 2, 8), box("rubber", x, 19, 46, 7, 1, 5), box(color, x, 18, 56, 7, 2, 4))
  }
  return parts
}

/** Build a freestanding industrial gateway with a rear cooling grille. */
function gateway(): Part[] {
  const parts: Part[] = [
    ...plinth(50),
    box("teal", 0, 0, 6, 26, 19, 27),
    box("charcoal", 0, 0, 33, 59, 30, 4),
    box("white", 0, 0, 37, 64, 32, 29),
    box("teal", 0, 0, 66, 66, 34, 5),
    ...ports(),
    ...SIDES.flatMap(antenna),
    box("steel", 0, -16, 41, 46, 2, 21),
  ]
  for (const z of [45, 51, 57]) parts.push(box("charcoal", 0, -17, z, 35, 2, 3))
  for (const x of [-10, -5, 0, 5, 10]) parts.push(box("charcoal", x, 0, 71, 2, 22, 1.5))
  return parts
}

/** Put a throughput histogram and a rising trend line on each outward face. */
function charts(side: number): Part[] {
  const y: number = side * SCREEN_FACE
  const front: number = side * (SCREEN_FACE + GRAPH_OFFSET)
  const parts: Part[] = [
    box("rubber", 0, y, 47, 86, 2, 51),
    box("teal", -28 * side, front, 90, 21, 2, 4),
    box("green", 36 * side, front, 90, 6, 2, 4),
    box("steel", 0, front, 53, 78, 2, 1.5),
  ]
  for (const [index, height] of BARS.entries()) {
    parts.push(box(index === 3 ? "amber" : "teal", (index * 8 - 36) * side, front, 55, 5.5, 2, height))
  }
  const points: Vector[] = TREND.map((z, i) => [(i * 6 + 7) * side, front, z])
  for (let i: number = 1; i < points.length; i++) parts.push(beam("green", points[i - 1], points[i], 1.5))
  return parts
}

/** Support a double-sided warehouse status monitor on two braced uprights. */
function dashboard(): Part[] {
  const parts: Part[] = [
    ...plinth(72),
    box("teal", 0, 0, 28, 48, 5, 5),
    box("charcoal", 0, 0, 43, 94, 10, 59),
    box("steel", 0, 0, 102, 94, 10, 2),
  ]
  for (const side of SIDES) {
    parts.push(box("steel", side * 22, 0, 6, 7, 10, 37), ...charts(side))
  }
  return parts
}

/** Arrange three hot-swap drives and two status lights on a removable server blade. */
function serverBlade(side: number, level: number): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, side * 26, level, 49, 3, 11),
    box("tube", side * 16, side * 28, level + 6, 9, 2, 3),
    box("green", side * 14, side * 28, level + 2, 5, 2, 2),
  ]
  for (const x of [-17, -7, 3]) {
    parts.push(
      box("rubber", x * side, side * 28, level + 2, 8, 2, 7),
      box("steel", x * side, side * 29, level + 3, 5, 1, 5),
    )
  }
  return parts
}

/** Recess a pair of roof fans behind parallel steel guards. */
function fan(x: number): Part[] {
  const parts: Part[] = [cylinder("rubber", x, 0, 103, 12, 1), cylinder("steel", x, 0, 104, 4, 1)]
  for (const y of [-6, 0, 6]) parts.push(box("charcoal", x, y, 105, 23, 2, 1))
  return parts
}

/** Enclose a double-access server stack within steel uprights and vented side panels. */
function serverRack(): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, 0, 0, 60, 53, 6),
    box("rubber", 0, 0, 6, 56, 51, 92),
    box("steel", 0, 0, 98, 62, 58, 5),
  ]
  for (const side of SIDES) {
    parts.push(
      ...fan(15 * side),
      box("charcoal", 29 * side, 0, 6, 3, 48, 92),
      box("teal", 0, side * 27, 93, 49, 4, 5),
      box("ivory", -16 * side, side * 29, 94, 12, 1, 3),
    )
    for (const y of [-26, 26]) parts.push(box("steel", 28 * side, y, 6, 5, 6, 92))
    for (const z of [16, 22, 28, 76, 82, 88]) parts.push(box("rubber", 31 * side, 0, z, 1, 31, 3))
    for (const level of RACK_SLOTS) parts.push(...serverBlade(side, level))
  }
  return parts
}

/** Display a compact process overview with a sidebar, a window header and a queue. */
function monitor(): Part[] {
  const parts: Part[] = [
    box("charcoal", -12, -13, DESKTOP, 29, 14, 3),
    box("steel", -12, -16, DESKTOP + 3, 9, 5, 16),
    box("charcoal", -12, -12, 55, 59, 6, 38),
    box("glass", -12, -9, 59, 53, 2, 31),
    box("tube", -12, -8, 85, 53, 1, 5),
    box("ivory", -25, -8, 62, 21, 1, 20),
    box("teal", -28, -7, 65, 10, 1, 9),
    box("teal", -21, -7, 73, 8, 1, 6),
    box("steel", -12, -16, 65, 19, 3, 14),
  ]
  for (const [index, color] of INDICATORS.entries()) {
    const level: number = 62 + index * 5
    parts.push(box(color, -8, -8, level, 4, 1, 3), box("ivory", 3, -8, level, 12, 1, 2))
  }
  return parts
}

/** Fit a compact tower with a blue power button, front mesh and rear connectors. */
function tower(): Part[] {
  const parts: Part[] = [
    box("charcoal", 33, -5, DESKTOP, 19, 35, 38),
    box("rubber", 33, 13, DESKTOP + 2, 16, 2, 34),
    box("tube", 33, 14, 72, 10, 2, 4),
    box("green", 37, 14, 66, 3, 2, 3),
    box("steel", 33, -23, 49, 13, 2, 27),
    beam("rubber", [33, -24, 67], [33, -25, 67], 5),
    box("charcoal", 33, -24, 53, 9, 2, 5),
  ]
  for (const z of [50, 55, 60]) parts.push(box("steel", 33, 14, z, 11, 1, 2))
  return parts
}

/** Place a light keyboard and matching optical mouse on dark backing pads. */
function peripherals(): Part[] {
  const parts: Part[] = [
    box("charcoal", -12, 15, DESKTOP, 42, 15, 2),
    box("charcoal", 18, 16, DESKTOP, 14, 16, 1),
    cylinder("white", 18, 16, DESKTOP + 1, 5, 3),
    box("ivory", 18, 16, DESKTOP + 4, 6, 9, 1),
  ]
  for (const y of [10, 14, 18]) {
    for (let x: number = -30; x <= 6; x += 4) parts.push(box("ivory", x, y, DESKTOP + 2, 3, 3, 1))
  }
  parts.push(box("white", -12, 21, DESKTOP + 2, 18, 2, 1))
  return parts
}

/** Build a freestanding industrial computer console with a braced metal desk. */
function workstation(): Part[] {
  const parts: Part[] = [
    box("steel", 0, 0, DESKTOP - 5, 94, 58, 5),
    box("teal", 0, -21, 18, 81, 5, 16),
    ...monitor(),
    ...tower(),
    ...peripherals(),
  ]
  for (const side of SIDES) {
    parts.push(box("charcoal", 40 * side, 0, 0, 11, 51, 4), box("teal", 40 * side, 0, 4, 8, 47, DESKTOP - 9))
  }
  return parts
}

export const iot: Model[] = [
  { id: "iot-gateway", title: "Edge gateway", parts: gateway() },
  { id: "iot-dashboard", title: "IoT dashboard", parts: dashboard() },
  { id: "server-rack", title: "Server rack", parts: serverRack() },
  { id: "pc-workstation", title: "PC workstation", parts: workstation() },
]
