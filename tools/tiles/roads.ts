import { box, type Model, type Part } from "./model"

const SIDES: number[] = [-1, 1]
const SURFACE: Part = box("charcoal", 0, 0, -2.5, 100, 100, 2.5)
const DASHES: number[] = [-37.5, -12.5, 12.5, 37.5]

/** Lay raised concrete verges with a painted amber edge aligned along X. */
function verges(): Part[] {
  return SIDES.flatMap((side) => [
    box("concrete", 0, side * 45, 0, 100, 10, 3),
    box("amber", 0, side * 37, 0, 100, 2, 0.5),
  ])
}

/** Mark either a centerline or a pedestrian crossing. */
function straight(crossing: boolean): Part[] {
  const parts: Part[] = [SURFACE, ...verges()]
  if (crossing) {
    for (let y: number = -30; y <= 30; y += 10) parts.push(box("ivory", 0, y, 0, 38, 6, 0.5))
    for (const side of SIDES) parts.push(box("ivory", side * 28, 0, 0, 3, 67, 0.5))
  } else {
    for (const x of DASHES) parts.push(box("ivory", x, 0, 0, 14, 2.5, 0.5))
  }
  return parts
}

/** Provide a matching curb and edge stripe at the intersection of two open sides. */
function corner(x: number, y: number): Part[] {
  return [
    box("concrete", 45 * x, 45 * y, 0, 10, 10, 3),
    box("amber", 37 * x, 43 * y, 0, 2, 14, 0.5),
    box("amber", 43 * x, 37 * y, 0, 14, 2, 0.5),
  ]
}

/** Join the +X and +Y roads with a marked right-angle bend. */
function bend(): Part[] {
  const parts: Part[] = [
    SURFACE,
    ...corner(1, 1),
    box("concrete", 0, -45, 0, 100, 10, 3),
    box("concrete", -45, 5, 0, 10, 90, 3),
    box("amber", 6, -37, 0, 88, 2, 0.5),
    box("amber", -37, 6, 0, 2, 88, 0.5),
  ]
  for (const d of [12.5, 37.5]) parts.push(box("ivory", d, 0, 0, 14, 2.5, 0.5), box("ivory", 0, d, 0, 2.5, 14, 0.5))
  return parts
}

/** Leave the center of the junction open, with stop lines on each branch. */
function junction(fourWay: boolean): Part[] {
  const parts: Part[] = [SURFACE, ...corner(1, 1), ...corner(-1, 1)]
  if (fourWay) parts.push(...corner(1, -1), ...corner(-1, -1))
  else parts.push(box("concrete", 0, -45, 0, 100, 10, 3), box("amber", 0, -37, 0, 100, 2, 0.5))
  for (const side of SIDES) {
    parts.push(box("ivory", side * 37.5, 0, 0, 14, 2.5, 0.5))
    if (side === 1 || fourWay) {
      parts.push(box("ivory", 0, side * 37.5, 0, 2.5, 14, 0.5), box("ivory", side * 17, side * 30, 0, 32, 3, 0.5))
    }
  }
  return parts
}

/** Paint a parking space with wheel stops at the back. */
function parking(): Part[] {
  const parts: Part[] = [SURFACE, box("ivory", -44, 0, 0, 3, 84, 0.5)]
  for (const side of SIDES) {
    parts.push(box("ivory", 0, 42 * side, 0, 91, 3, 0.5), box("amber", -32, side * 20, 0, 7, 22, 5))
  }
  return parts
}

/** Set a drain grate into a concrete pad with a safety rim. */
function drain(): Part[] {
  const parts: Part[] = [
    box("concrete", 0, 0, -2.5, 100, 100, 2.5),
    box("steel", 0, 0, 0, 50, 45, 0.4),
    box("rubber", 0, 0, 0.4, 44, 39, 0.4),
  ]
  for (let x: number = -20; x <= 20; x += 5) parts.push(box("steel", x, 0, 0.8, 2, 39, 0.4))
  return parts
}

export const roads: Model[] = [
  { id: "road-straight", title: "Straight road", parts: straight(false) },
  { id: "road-corner", title: "Road bend", parts: bend() },
  { id: "road-tee", title: "T-junction", parts: junction(false) },
  { id: "road-cross", title: "Crossroads", parts: junction(true) },
  { id: "road-crossing", title: "Zebra crossing", parts: straight(true) },
  { id: "road-parking", title: "Parking bay", parts: parking() },
  { id: "road-asphalt", title: "Asphalt", parts: [SURFACE] },
  { id: "storm-drain", title: "Storm drain", parts: drain() },
]
