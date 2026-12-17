import { beam, box, cylinder, type Model, type Part } from "./model"

const SIDES: number[] = [-1, 1]
const WALL_HEIGHT: number = 94
const WALL_Y: number = -46.5
const DECK_HEIGHT: number = 64
const DECK_WIDTH: number = 56
const RAIL_OFFSET: number = 26
const RAIL_LEVELS: number[] = [15, 30]
const RAIL_RADIUS: number = 1.6
const STEPS: number = 10
const STEP_RUN: number = 100 / STEPS
const STEP_RISE: number = DECK_HEIGHT / STEPS
const BLADE_COUNT: number = 6

/** Match the kit's back edge, teal kick plate and coping around a central opening. */
export function wall(opening: number, lintel: number): Part[] {
  const jamb: number = (100 - opening) / 2
  const parts: Part[] = [box("ivory", 0, -46, 93.5, 100, 8, 2.5)]
  if (opening) parts.push(box("white", 0, WALL_Y, lintel, opening, 7, WALL_HEIGHT - lintel))
  for (const side of SIDES) {
    const x: number = side * (50 - jamb / 2)
    parts.push(box("white", x, WALL_Y, 0, jamb, 7, WALL_HEIGHT), box("teal", x, -42.5, 0, jamb, 1, 19))
  }
  return parts
}

/** Model a ribbed garage shutter with three panes, a motor housing and wheel guards. */
function shutter(): Part[] {
  const parts: Part[] = [
    ...wall(80, 78),
    box("charcoal", 0, -46, 0, 80, 4, 78),
    box("teal", 0, -42, 75, 84, 12, 10),
    box("amber", 0, -45, 1, 71, 9, 4),
  ]
  for (let z: number = 5; z < 75; z += 7) parts.push(box("steel", 0, -46, z, 71, 7, 6))
  for (const x of [-23, 0, 23]) {
    parts.push(box("charcoal", x, -45, 40, 20, 9, 12), box("glass", x, -45, 42, 16, 10, 8))
  }
  for (const side of SIDES) {
    const x: number = side * 38
    parts.push(
      box("charcoal", x, -45, 0, 5, 9, 76),
      cylinder("amber", x, -29, 0, 3.8, 25),
      cylinder("rubber", x, -29, 16, 4, 4),
    )
  }
  return parts
}

/** Give both sides of the personnel door a window and a distinct handle. */
function personnelDoor(): Part[] {
  const parts: Part[] = [
    ...wall(44, 80),
    box("charcoal", 0, -46, 0, 44, 6, 80),
    box("teal", 0, -46, 0, 38, 7, 77),
    box("charcoal", 0, -45, 40, 26, 9.5, 29),
    box("glass", 0, -44.7, 43, 21, 10.6, 23),
    box("steel", 0, -45, 2, 34, 10, 9),
    box("ivory", 0, -41, 83, 23, 5, 9),
    box("green", 0, -38, 84, 20, 2, 7),
    box("charcoal", 30, -41, 30, 7, 4, 12),
    box("amber", 30, -38.5, 37, 4, 1, 2),
  ]
  for (const y of [-49, -42]) parts.push(box("ivory", 11, y, 31, 9, 2, 2))
  return parts
}

/** Fit six radial fan blades and a louvered exterior to an extraction panel. */
function exhaustWall(): Part[] {
  const hub: number = 53
  const parts: Part[] = [
    ...wall(70, 87),
    box("white", 0, WALL_Y, 0, 70, 7, 20),
    box("teal", 0, -42.5, 0, 70, 1, 19),
    box("steel", 0, -46, 20, 70, 3, 67),
    beam("charcoal", [0, -47, hub], [0, -40, hub], 31),
    beam("rubber", [0, -40, hub], [0, -39, hub], 28),
    beam("teal", [0, -41, hub], [0, -30, hub], 9),
    beam("ivory", [0, -30, hub], [0, -29, hub], 4),
  ]
  for (let i: number = 0; i < BLADE_COUNT; i++) {
    const angle: number = (2 * Math.PI * i) / BLADE_COUNT
    parts.push(beam("steel", [0, -36, hub], [24 * Math.cos(angle), -36, hub + 24 * Math.sin(angle)], 4.5))
  }
  for (let z: number = 26; z < 85; z += 7) parts.push(box("charcoal", 0, -48.5, z, 63, 3, 4))
  return parts
}

/** Mount an amber access ladder with a wraparound guard above the first four rungs. */
function ladder(): Part[] {
  const parts: Part[] = wall(0, 0)
  for (const side of SIDES) {
    const x: number = side * 16
    for (const z of [8, 76]) parts.push(box("steel", x, -36, z, 4, 14, 4))
    parts.push(cylinder("amber", x, -29, 0, 2, 108), beam("amber", [x, -29, 106], [x, -46, 106], 2))
    parts.push(cylinder("steel", side * 24, -28, 43, 1.5, 55))
  }
  for (let z: number = 8; z <= 92; z += 10) parts.push(beam("steel", [-16, -29, z], [16, -29, z], 1.7))
  for (const z of [43, 70, 97]) {
    for (const side of SIDES) {
      parts.push(beam("amber", [side * 16, -29, z], [side * 24, -28, z], 1.6))
      parts.push(beam("amber", [side * 24, -28, z], [side * 14, -8, z], 1.6))
    }
    parts.push(beam("amber", [-14, -8, z], [14, -8, z], 1.6))
  }
  for (const x of [-14, 14]) parts.push(cylinder("steel", x, -8, 43, 1.4, 55))
  return parts
}

/** Build the corridor's flat deck, support legs and continuous two-level side rails. */
function catwalk(): Part[] {
  const parts: Part[] = [box("steel", 0, 0, DECK_HEIGHT - 5, 100, DECK_WIDTH, 5)]
  for (let x: number = -45; x <= 45; x += 10) parts.push(box("charcoal", x, 0, DECK_HEIGHT, 1, 43, 0.5))
  for (const side of SIDES) {
    const y: number = RAIL_OFFSET * side
    parts.push(box("charcoal", 0, y, 52, 100, 5, 10))
    for (const level of RAIL_LEVELS) {
      const z: number = DECK_HEIGHT + level
      parts.push(beam("amber", [-50, y, z], [50, y, z], RAIL_RADIUS))
    }
    for (const x of [-40, 40]) {
      parts.push(box("teal", x, y, 0, 6, 6, 53), box("charcoal", x, y, 0, 11, 11, 4))
      parts.push(cylinder("amber", x, y, DECK_HEIGHT, RAIL_RADIUS, 30))
    }
  }
  return parts
}

/** Terminate the sloped guardrails in a horizontal connection to the next catwalk. */
function stairRails(y: number): Part[] {
  const parts: Part[] = [beam("charcoal", [-45, y, 58], [45, y, 3.2], 3.5)]
  for (const level of RAIL_LEVELS) {
    const z: number = DECK_HEIGHT + level
    parts.push(beam("amber", [-50, y, z], [-45, y, z], RAIL_RADIUS))
    parts.push(beam("amber", [-45, y, z], [45, y, STEP_RISE + level], RAIL_RADIUS))
  }
  for (const x of [-45, -5, 45]) {
    const z: number = DECK_HEIGHT - ((x + 45) * STEP_RISE) / STEP_RUN
    parts.push(cylinder("amber", x, y, z, RAIL_RADIUS, 30))
  }
  return parts
}

/** Form open metal treads with amber nosing and two high-end supports. */
function stairs(): Part[] {
  const parts: Part[] = []
  for (let i: number = 0; i < STEPS; i++) {
    const x: number = (i + 0.5) * STEP_RUN - 50
    const z: number = DECK_HEIGHT - i * STEP_RISE
    parts.push(box("steel", x, 0, z - 3, STEP_RUN, DECK_WIDTH, 3))
    parts.push(box("amber", x + 4, 0, z - 1, 2, DECK_WIDTH, 1.5))
  }
  for (const side of SIDES) {
    const y: number = side * RAIL_OFFSET
    parts.push(...stairRails(y), box("teal", -45, y, 0, 6, 6, 61), box("charcoal", -45, y, 0, 10, 10, 4))
    parts.push(box("charcoal", 45, y, 0, 9, 9, 4))
  }
  return parts
}

/** Assemble an I-section column with bolted plates and a striped impact protector. */
function column(): Part[] {
  const parts: Part[] = [
    box("concrete", 0, 0, 0, 46, 46, 7),
    box("charcoal", 0, 0, 7, 38, 38, 3),
    box("steel", 0, 0, 10, 4, 24, 90),
    box("charcoal", 0, 0, 100, 38, 38, 4),
    box("amber", 0, 0, 10, 32, 32, 20),
    box("charcoal", 0, 0, 17, 33, 33, 6),
  ]
  for (const side of SIDES) {
    parts.push(box("teal", 0, side * 11, 10, 27, 4, 90))
    for (const x of [-16, 16]) parts.push(cylinder("ivory", x, side * 16, 10, 2, 2))
  }
  return parts
}

/** Build a glazed gatehouse with a service counter, side entry and roof beacon. */
function booth(): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, 0, 0, 81, 69, 6),
    box("white", 0, 0, 6, 76, 62, 32),
    box("teal", 0, 0, 6, 77, 63, 9),
    box("glass", 0, 0, 38, 75, 61, 36),
    box("teal", 0, 0, 74, 89, 78, 8),
    box("ivory", 0, 0, 82, 81, 70, 2),
    box("steel", 0, 36, 35, 63, 15, 4),
    box("charcoal", 38, 0, 6, 4, 38, 67),
    box("teal", 40, 0, 6, 2, 32, 65),
    box("glass", 41, 0, 40, 1, 25, 26),
    box("ivory", 42, 11, 29, 2, 3, 9),
    cylinder("charcoal", -28, -20, 84, 7, 3),
    cylinder("amber", -28, -20, 87, 5, 7),
  ]
  for (const x of [-36, 0, 36]) {
    for (const side of SIDES) parts.push(box("ivory", x, side * 29, 37, 4, 5, 37))
  }
  return parts
}

export const buildings: Model[] = [
  { id: "loading-shutter", title: "Loading shutter", parts: shutter() },
  { id: "personnel-door", title: "Personnel door", parts: personnelDoor() },
  { id: "exhaust-wall", title: "Exhaust fan", parts: exhaustWall() },
  { id: "steel-stairs", title: "Steel stairs", parts: stairs() },
  { id: "catwalk", title: "Catwalk", parts: catwalk() },
  { id: "beam-column", title: "Steel column", parts: column() },
  { id: "guard-booth", title: "Guard booth", parts: booth() },
  { id: "service-ladder", title: "Service ladder", parts: ladder() },
]
