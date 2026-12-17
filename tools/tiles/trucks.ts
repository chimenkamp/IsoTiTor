import { beam, box, cylinder, type Material, type Model, type Part } from "./model"

const SIDES: number[] = [-1, 1]
const DOCK_EDGE: number = -100
const BED: number = 24
const TIRE_RADIUS: number = 9.5
const CAB_LENGTH: number = 39
const ARTICULATED_FRONT: number = 100
const TRAILER_FRONT: number = 54
const RIGID_FRONT: number = 75
const RIGID_BED_END: number = 32
const SEMI_AXLES: number[] = [-76, -55, -34, 33]
const RIGID_AXLES: number[] = [-69, -47]

/** Mount two tires with recessed rims and raised hubs, all pointing along the X axis. */
function axle(y: number): Part[] {
  const z: number = TIRE_RADIUS
  return SIDES.flatMap((side) => [
    beam("rubber", [side * 15, y, z], [side * 25, y, z], TIRE_RADIUS),
    beam("steel", [side * 25, y, z], [side * 26, y, z], 5.8),
    beam("charcoal", [side * 26, y, z], [side * 26.5, y, z], 3.8),
    beam("white", [side * 26.5, y, z], [side * 27, y, z], 2.4),
  ])
}

/** Provide a continuous loading surface with rear lamps and an underride bar. */
function deck(end: number): Part[] {
  const center: number = (DOCK_EDGE + end) / 2
  const length: number = end - DOCK_EDGE
  const parts: Part[] = [
    box("charcoal", 0, center, 10, 32, length - 4, 10),
    box("steel", 0, center, 20, 54, length, BED - 20),
    box("steel", 0, -97, 5, 50, 4, 4),
    box("charcoal", 0, -96, 9, 49, 5, 10),
    box("white", 0, -99, 12, 12, 2, 4),
  ]
  for (const side of SIDES) {
    parts.push(box("red", side * 16, -99, 12, 10, 2, 5), box("amber", side * 22, -99, 12, 3, 2, 5))
    for (let y: number = -88; y < end; y += 33) parts.push(box("amber", side * 27, y, 21, 1, 5, 2))
  }
  return parts
}

/** Fit a flat cab front with visor, wide windscreen, grille, lamps and plate. */
function fascia(front: number, paint: Material): Part[] {
  const parts: Part[] = [
    box("glass", 0, front, 38, 44, 2, 17),
    box("charcoal", 0, front, 55, 47, 5, 3),
    box("rubber", 0, front, 19, 30, 2, 15),
    box(paint, 0, front, 10, 49, 4, 9),
    box("rubber", 0, front, 7, 48, 4, 3),
    box("ivory", 0, front + 2, 11, 12, 2, 4),
  ]
  for (const z of [21, 26, 31]) parts.push(box("steel", 0, front + 1, z, 28, 2, 2))
  for (const side of SIDES) {
    parts.push(
      box("ivory", side * 19, front + 2, 15, 8, 2, 5),
      box("amber", side * 23, front + 2, 20, 3, 2, 3),
      box("ivory", side * 19, front, 60, 5, 2, 2),
    )
  }
  return parts
}

/** Repeat the door glazing, step, handle and mirror on both sides. */
function doors(front: number): Part[] {
  return SIDES.flatMap((side) => [
    box("glass", side * 24, front - 13, 38, 2, 20, 17),
    box("charcoal", side * 24, front - 22, 32, 2, 6, 2),
    box("steel", side * 23, front - 31, 12, 5, 13, 7),
    box("charcoal", side * 27, front - 5, 46, 9, 3, 3),
    box("rubber", side * 31, front - 5, 40, 4, 5, 12),
    box("steel", side * 31, front - 8, 41, 3, 2, 9),
  ])
}

/** Place the steering axle under a European cab with a raised roof fairing. */
function cab(front: number, paint: Material): Part[] {
  const center: number = front - CAB_LENGTH / 2
  return [
    ...axle(front - 14),
    box("charcoal", 0, center, 10, 32, CAB_LENGTH + 4, 10),
    box(paint, 0, center, 19, 48, CAB_LENGTH, 45),
    box(paint, 0, center - 3, 64, 44, 30, 4),
    box("charcoal", 0, center - 7, 68, 21, 12, 1),
    box("glass", 0, center - 7, 69, 17, 8, 1),
    ...fascia(front, paint),
    ...doors(front),
  ]
}

/** Link the articulated tractor and three-axle trailer, including folded landing legs. */
function semi(paint: Material): Part[] {
  const parts: Part[] = [
    ...deck(TRAILER_FRONT),
    ...SEMI_AXLES.flatMap(axle),
    ...cab(ARTICULATED_FRONT, paint),
    box("charcoal", 0, 40, 9, 30, 47, 7),
    cylinder("rubber", 0, 31, 16, 15, 4),
  ]
  for (const side of SIDES) {
    parts.push(
      box("steel", side * 20, 51, 7, 10, 16, 12),
      box("charcoal", side * 21, 9, 9, 4, 5, 12),
      box("steel", side * 21, 9, 7, 7, 7, 2),
      box("steel", side * 24, -10, 9, 3, 26, 4),
    )
  }
  return parts
}

/** Shorter rigid chassis with a tandem rear bogie and paired storage lockers. */
function rigid(paint: Material): Part[] {
  return [
    ...deck(RIGID_BED_END),
    ...RIGID_AXLES.flatMap(axle),
    ...cab(RIGID_FRONT, paint),
    box("charcoal", 0, 32, 10, 30, 16, 10),
    ...SIDES.flatMap((side) => [box("steel", side * 20, 4, 6, 10, 48, 13), box("charcoal", side * 25, 4, 9, 1, 41, 3)]),
  ]
}

/** Give each rear door a locking rod, latch and outboard hinges. */
function rearDoors(paint: Material): Part[] {
  const parts: Part[] = [box("charcoal", 0, -96, BED, 54, 2, 51)]
  for (const side of SIDES) {
    parts.push(
      box(paint, side * 13, -97, BED + 1, 24, 2, 48),
      cylinder("steel", side * 7, -99, BED + 1, 1, 48),
      box("charcoal", side * 10, -99, 39, 9, 2, 3),
    )
    for (const z of [30, 63]) parts.push(box("steel", side * 23, -98, z, 6, 3, 4))
  }
  return parts
}

/** Stretch a teal side curtain between white end posts and secure its lower buckles. */
function curtainsider(): Part[] {
  const parts: Part[] = [
    ...semi("red"),
    ...rearDoors("white"),
    box("teal", 0, -21, BED, 52, 148, 51),
    box("ivory", 0, -22, 75, 55, 152, 3),
  ]
  for (const side of SIDES) {
    for (const y of [-94, 51]) parts.push(box("white", side * 26, y, BED, 3, 5, 51))
    for (let y: number = -83; y <= 43; y += 18) {
      parts.push(box("charcoal", side * 26, y, BED, 2, 3, 12), box("steel", side * 27, y, 29, 1, 4, 4))
    }
    parts.push(box("ivory", side * 26, -21, 41, 2, 142, 4))
  }
  return parts
}

/** Mount a two-fan condenser above an insulated body with teal rub rails. */
function reefer(): Part[] {
  const parts: Part[] = [
    ...rigid("teal"),
    ...rearDoors("white"),
    box("white", 0, -32, BED, 54, 126, 51),
    box("ivory", 0, -33, 75, 55, 130, 2),
    box("steel", 0, 16, 77, 42, 27, 3),
  ]
  for (const side of SIDES) {
    parts.push(
      box("teal", side * 27, -32, 29, 2, 126, 6),
      cylinder("charcoal", side * 10, 16, 80, 8.5, 0.5),
      cylinder("steel", side * 10, 16, 80.5, 2.5, 0.5),
    )
    for (const y of [12, 20]) parts.push(box("white", side * 10, y, 80.5, 16, 1, 0.5))
  }
  return parts
}

/** Lash a wooden case to a slatted pallet with twin straps and a packing label. */
function pallet(y: number, height: number): Part[] {
  const parts: Part[] = [box("wood", 0, y, BED + 4, 46, 38, height), box("white", 0, y, BED + 4 + height, 12, 9, 1)]
  for (const x of [-19, 0, 19]) parts.push(box("wood", x, y, BED, 7, 38, 4))
  for (const side of SIDES) {
    const strap: number = y + side * 12
    parts.push(box("teal", 0, strap, BED + 4, 48, 3, height + 1))
    for (const offset of [-17, 17]) parts.push(box("wood", side * 23, y + offset, BED + 4, 3, 4, height))
  }
  return parts
}

/** Load three independently strapped cases behind a protective headboard. */
function flatbed(): Part[] {
  return [
    ...rigid("amber"),
    box("charcoal", 0, 30, BED, 53, 3, 36),
    ...pallet(-77, 29),
    ...pallet(-35, 18),
    ...pallet(7, 35),
  ]
}

/** Corrugate a red shipping container between four contrasting corner castings. */
function container(): Part[] {
  const parts: Part[] = [...semi("white"), ...rearDoors("red"), box("red", 0, -21, BED, 51, 148, 51)]
  for (let y: number = -88; y < 50; y += 10) parts.push(box("red", 0, y, BED + 2, 55, 5, 50))
  for (const side of SIDES) {
    for (const y of [-94, 51]) parts.push(box("charcoal", side * 26, y, BED, 4, 5, 53))
    parts.push(box("white", side * 27, -77, 58, 2, 18, 10))
  }
  return parts
}

export const trucks: Model[] = [
  { id: "lkw-curtainsider", title: "Curtainsider", parts: curtainsider() },
  { id: "lkw-reefer", title: "Reefer truck", parts: reefer() },
  { id: "lkw-flatbed", title: "Flatbed truck", parts: flatbed() },
  { id: "lkw-container", title: "Container truck", parts: container() },
]
