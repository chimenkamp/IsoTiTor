import { wall } from "./buildings"
import { beam, box, cylinder, type Model, type Part } from "./model"

const SIDES: number[] = [-1, 1]
const BED_HEIGHT: number = 24
const PORTAL_HEIGHT: number = 84
const TRUCK_OPENING: number = 74
const PARCEL_OPENING: number = 70
const PARCEL_HEIGHT: number = 74
const TRACK_WIDTH: number = 5
const TRACK_Y: number = -46
const SLAT_PITCH: number = 8
const SAFETY_EDGE: number = 4
const OPEN_SILL: number = 76
const PARCEL_SILL: number = 54
const DECK_WIDTH: number = 58
const CORNER_POST: number = 35
const BOLLARD_RADIUS: number = 3.5

/** Project a steel dock leveller from the wall to the rear sill of a truck one cell ahead. */
function platform(): Part[] {
  const parts: Part[] = [
    box("concrete", 0, -27.5, 0, 81, 45, BED_HEIGHT - 4),
    box("charcoal", 0, -23, BED_HEIGHT - 4, 81, 43, 3),
    box("steel", 0, -21, BED_HEIGHT - 3, DECK_WIDTH, 42, 3),
    box("steel", 0, TRACK_Y, BED_HEIGHT - 4, TRUCK_OPENING, 8, 4),
  ]
  for (const x of [-23, -14, -5, 4, 13, 22]) parts.push(box("charcoal", x, -13, BED_HEIGHT, 1, 16, 0.3))
  for (const side of SIDES) {
    parts.push(
      box("rubber", 32 * side, -3, 4, 12, 5, 17),
      box("amber", 32 * side, -0.5, 16, 11, 1, 3),
      box("amber", 31 * side, -22, BED_HEIGHT, 3, 38, 0.5),
    )
  }
  return parts
}

/** Pad the portal with dark side curtains, reflective tabs and a pair of alignment marks. */
function shelter(): Part[] {
  const parts: Part[] = [
    box("rubber", 0, -31, PORTAL_HEIGHT - 4, 80, 27, 9),
    box("teal", 0, -31, PORTAL_HEIGHT + 5, 84, 29, 3),
    box("ivory", 0, -17, PORTAL_HEIGHT - 2, 16, 1, 3),
  ]
  for (const side of SIDES) {
    const x: number = CORNER_POST * side
    parts.push(box("charcoal", x, -32, BED_HEIGHT, 10, 23, 59), box("rubber", x, -20, BED_HEIGHT, 10, 3, 59))
    for (const z of [29, 37, 45]) parts.push(box("ivory", x, -18, z, 3, 1, 5))
  }
  return parts
}

/** Display which door is ready using the signal outside the shelter. */
function trafficLight(open: boolean): Part[] {
  const parts: Part[] = [box("rubber", 44, -40, 42, 10, 6, 23)]
  for (const z of [48, 59]) {
    const lit: boolean = open === (z === 48)
    parts.push(beam(lit ? (open ? "green" : "red") : "charcoal", [44, -38, z], [44, -35, z], 3.7))
  }
  return parts
}

/** Mark sealed cartons with packing tape around their front and top edges. */
function packageBox(x: number, y: number, base: number, width: number, depth: number, height: number): Part[] {
  return [
    box("wood", x, y, base, width, depth, height),
    box("ivory", x, y, base + height - 4, 3, depth + 0.5, 4.4),
    box("white", x - width / 4, y + depth / 2, base + 3, 5, 0.6, 4),
  ]
}

/** Stack parcels on the deck below the raised door. */
function openInterior(): Part[] {
  return [
    ...packageBox(-15, -35, BED_HEIGHT, 25, 18, 19),
    ...packageBox(-17, -34, BED_HEIGHT + 19, 19, 16, 15),
    ...packageBox(7, -36, BED_HEIGHT, 16, 15, 15),
  ]
}

/** Mark the warehouse side of each recessed guide with two amber bands. */
function tracks(width: number, base: number, top: number): Part[] {
  const parts: Part[] = []
  for (const side of SIDES) {
    const x: number = (side * (width - TRACK_WIDTH)) / 2
    parts.push(box("charcoal", x, TRACK_Y, base, TRACK_WIDTH, 6, top - base))
    for (const z of [base + 5, base + 15]) parts.push(box("amber", x, -49.5, z, TRACK_WIDTH, 1, 5))
  }
  return parts
}

/** Place the safety edge and individual double-sided slats only above the door opening. */
function shutter(width: number, sill: number, top: number): Part[] {
  const span: number = width - 2 * TRACK_WIDTH
  const parts: Part[] = [
    box("charcoal", 0, TRACK_Y, sill, span, 4, top - sill),
    box("amber", 0, TRACK_Y, sill, span, 8, SAFETY_EDGE),
  ]
  for (let z: number = sill + SAFETY_EDGE + 1; z < top; z += SLAT_PITCH) {
    parts.push(box("steel", 0, TRACK_Y, z, span, 6, Math.min(SLAT_PITCH - 1, top - z)))
  }
  return parts
}

/** Run each recessed inspection window through the shutter and its exterior frame. */
function windows(): Part[] {
  return [-15, 15].flatMap((x) => [box("rubber", x, -45, 47, 21, 9, 12), box("glass", x, -44, 49, 17, 12, 8)])
}

/** Build a raised LKW position in a standard wall panel. */
function truckDock(open: boolean): Part[] {
  return [
    ...wall(TRUCK_OPENING, PORTAL_HEIGHT),
    ...tracks(TRUCK_OPENING, BED_HEIGHT, PORTAL_HEIGHT),
    ...shutter(TRUCK_OPENING, open ? OPEN_SILL : BED_HEIGHT, PORTAL_HEIGHT),
    ...platform(),
    ...shelter(),
    ...trafficLight(open),
    ...(open ? openInterior() : windows()),
  ]
}

/** Keep the van and truck approach clear between striped collision posts. */
function guards(x: number, y: number): Part[] {
  return SIDES.flatMap((side) => [
    cylinder("charcoal", x * side, y, 0, BOLLARD_RADIUS + 1, 3),
    cylinder("amber", x * side, y, 3, BOLLARD_RADIUS, 24),
    cylinder("rubber", x * side, y, 16, BOLLARD_RADIUS + 0.3, 5),
  ])
}

/** A recessed parcel bay with a teal canopy and loaded wooden pallet at street level. */
function deliveryBay(): Part[] {
  const parts: Part[] = [
    ...wall(PARCEL_OPENING, PARCEL_HEIGHT),
    ...tracks(PARCEL_OPENING, 0, PARCEL_HEIGHT),
    ...shutter(PARCEL_OPENING, PARCEL_SILL, PARCEL_HEIGHT),
    ...guards(39, -7),
    box("teal", 0, -25, 76, 88, 41, 6),
    box("ivory", 0, -5, 77, 87, 2, 2),
    box("wood", -4, -20, 4, 52, 36, 3),
    ...packageBox(-16, -19, 7, 23, 30, 20),
    ...packageBox(9, -20, 7, 23, 31, 16),
    ...packageBox(-14, -18, 27, 18, 22, 17),
    ...packageBox(10, -17, 23, 17, 21, 13),
  ]
  for (const x of [-26, -4, 18]) parts.push(box("wood", x, -20, 0, 7, 36, 4))
  for (const side of SIDES)
    parts.push(box("teal", 35 * side, -41, 0, 5, 5, 77), beam("steel", [40 * side, -42, 55], [40 * side, -10, 76], 1.7))
  return parts
}

/** Leave an actual opening through the warehouse wall behind the rolled-up door. */
function driveIn(): Part[] {
  const parts: Part[] = [
    ...wall(82, PORTAL_HEIGHT),
    ...tracks(82, 0, PORTAL_HEIGHT),
    ...guards(41, -18),
    box("charcoal", 0, -40, 82, 89, 13, 10),
    beam("steel", [-39, -34, 87], [39, -34, 87], 5),
    box("amber", 0, -33, 82, 76, 5, 2),
  ]
  for (const side of SIDES) {
    parts.push(box("charcoal", side * 40, -41, 0, 6, 7, 83))
    for (let z: number = 4; z <= 75; z += 12) parts.push(box("amber", side * 40, -37, z, 6, 2, 6))
  }
  return parts
}

export const docks: Model[] = [
  { id: "dock-open", title: "Open dock", parts: truckDock(true) },
  { id: "dock-closed", title: "Closed dock", parts: truckDock(false) },
  { id: "delivery-bay", title: "Delivery bay", parts: deliveryBay() },
  { id: "drive-in-bay", title: "Drive-in bay", parts: driveIn() },
]
