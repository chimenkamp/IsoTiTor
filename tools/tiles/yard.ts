import { beam, box, cylinder, type Material, type Model, type Part, type Vector } from "./model"

const SIDES: number[] = [-1, 1]
const BOOM: Vector = [42, 0, 96]

/** Fit an axle with black tires and contrasting steel hubs. */
function axle(x: number): Part[] {
  return SIDES.flatMap((side) => [
    beam("rubber", [x, side * 16, 9], [x, side * 25, 9], 9),
    beam("steel", [x, side * 25, 9], [x, side * 26, 9], 5),
    beam("white", [x, side * 26, 9], [x, side * 27, 9], 2),
  ])
}

/** Shared industrial vehicle chassis with headlamps, mirrors and cab glazing. */
function chassis(color: Material): Part[] {
  const parts: Part[] = [
    ...axle(-30),
    ...axle(29),
    box("charcoal", 0, 0, 9, 96, 36, 11),
    box(color, 29, 0, 19, 32, 45, 11),
    box("glass", 26, 0, 30, 26, 43, 17),
    box(color, 26, 0, 47, 30, 46, 3),
    box("rubber", 45, 0, 20, 2, 18, 6),
    box("steel", 46, 0, 14, 7, 48, 5),
    box("white", 49, 0, 14, 1, 11, 4),
  ]
  for (const side of SIDES) {
    parts.push(
      box(color, 15, side * 21, 30, 4, 3, 17),
      box(color, 38, side * 21, 30, 3, 3, 17),
      box("charcoal", 35, side * 25, 33, 3, 10, 4),
      box("steel", 35, side * 29, 33, 3, 3, 8),
      box("ivory", 45, side * 16, 21, 2, 9, 5),
      box("red", -48, side * 14, 13, 2, 7, 4),
      box("charcoal", 20, side * 23, 26, 6, 2, 2),
    )
  }
  return parts
}

/** Enclose the rear bay with double doors and teal side graphics. */
function deliveryVan(): Part[] {
  const parts: Part[] = [
    ...chassis("teal"),
    box("white", -18, 0, 19, 60, 46, 39),
    box("teal", -18, 0, 21, 60, 47, 7),
    box("steel", -48, 0, 20, 1, 43, 36),
  ]
  for (const side of SIDES) {
    parts.push(
      box("white", -49, side * 10.5, 21, 1, 20, 34),
      box("charcoal", -49, side * 3, 30, 2, 2, 7),
      box("teal", -20, side * 23, 33, 22, 2, 12),
      box("amber", -5, side * 23, 33, 5, 2, 12),
    )
  }
  return parts
}

/** Strap a horizontal tank and access hatch behind the cab. */
function tanker(): Part[] {
  const parts: Part[] = [
    ...chassis("amber"),
    beam("white", [-46, 0, 40], [10, 0, 40], 20),
    beam("steel", [-48, 0, 40], [-46, 0, 40], 16),
    cylinder("charcoal", -18, 0, 59, 9, 3),
    cylinder("teal", -18, 0, 62, 11, 3),
  ]
  for (const x of [-39, 0]) parts.push(beam("teal", [x, 0, 40], [x + 5, 0, 40], 21))
  for (const side of SIDES) {
    parts.push(beam("steel", [-40, side * 21, 25], [6, side * 21, 25], 2))
  }
  return parts
}

/** Mount a telescoping boom, counterweight and hanging hook on a wheeled base. */
function crane(): Part[] {
  const parts: Part[] = [
    ...axle(-32),
    ...axle(-12),
    ...axle(29),
    box("rubber", 0, 0, 11, 92, 36, 10),
    box("amber", 0, 0, 20, 96, 47, 5),
    cylinder("steel", -14, 0, 25, 20, 5),
    box("amber", -18, 0, 30, 48, 43, 10),
    box("charcoal", -39, 0, 40, 12, 43, 13),
    box("glass", -10, 13, 40, 27, 17, 20),
    box("amber", -10, 13, 60, 30, 19, 3),
    beam("amber", [-28, 0, 43], [14, 0, 77], 6),
    beam("steel", [12, 0, 75], BOOM, 4),
    beam("charcoal", [42, -5, 96], [42, 5, 96], 6),
    beam("rubber", BOOM, [42, 0, 54], 1.3),
    box("amber", 42, 0, 49, 10, 8, 7),
    beam("charcoal", [42, 0, 49], [42, 0, 42], 2),
    beam("charcoal", [42, 0, 42], [36, 0, 42], 2),
    beam("charcoal", [36, 0, 42], [36, 0, 46], 2),
  ]
  for (const x of [-34, 34]) {
    for (const side of SIDES) {
      parts.push(
        box("steel", x, side * 32, 18, 6, 20, 6),
        cylinder("charcoal", x, side * 41, 0, 6, 3),
        cylinder("amber", x, side * 41, 3, 3, 24),
      )
    }
  }
  return parts
}

/** Stripe a portable barricade above two heavy feet. */
function barrier(): Part[] {
  const parts: Part[] = [box("ivory", 0, 0, 22, 92, 6, 15)]
  for (const side of SIDES) {
    parts.push(
      box("rubber", side * 34, 0, 0, 11, 35, 5),
      box("steel", side * 34, 0, 5, 6, 5, 38),
      cylinder("amber", side * 34, 0, 43, 4, 6),
    )
  }
  for (const x of [-39, -19, 1, 21]) {
    for (let i: number = 0; i < 5; i++) parts.push(box("red", x + i * 2, 0, 22 + 3 * i, 10, 7, 3))
  }
  return parts
}

/** Cluster tapered cones with reflective bands along the edge of a lane. */
function cones(): Part[] {
  const parts: Part[] = []
  for (const x of [-32, 0, 32]) {
    parts.push(box("rubber", x, 0, 0, 24, 24, 3))
    for (let i: number = 0; i < 7; i++)
      parts.push(cylinder(i === 2 || i === 5 ? "ivory" : "amber", x, 0, 3 + 4 * i, 10 - i * 1.25, 4))
  }
  return parts
}

/** Illuminate a loading area with opposing rectangular light heads. */
function lights(): Part[] {
  const parts: Part[] = [
    box("concrete", 0, 0, 0, 28, 28, 6),
    cylinder("steel", 0, 0, 6, 10, 5),
    cylinder("charcoal", 0, 0, 11, 4, 100),
    cylinder("amber", 0, 0, 15, 5, 14),
    box("steel", 0, 0, 110, 66, 5, 5),
  ]
  for (const side of SIDES)
    parts.push(box("ivory", side * 31, 0, 105, 14, 24, 5), box("teal", side * 31, 0, 110, 17, 27, 7))
  return parts
}

/** Leave an open skip with a dark inner liner, lifting lugs and steel ribs. */
function skip(): Part[] {
  const parts: Part[] = [box("steel", 0, 0, 0, 81, 44, 5), box("charcoal", 0, 0, 5, 82, 46, 10)]
  for (const side of SIDES) {
    parts.push(
      box("teal", side * 42, 0, 5, 5, 53, 36),
      box("teal", 0, side * 24, 5, 80, 5, 36),
      box("steel", side * 43, 0, 41, 6, 55, 4),
      box("steel", 0, side * 25, 41, 80, 6, 4),
      box("amber", side * 45, 0, 31, 5, 16, 6),
    )
    for (const x of [-31, -10, 10, 31]) parts.push(box("teal", x, side * 27, 7, 4, 5, 33))
  }
  return parts
}

/** Frame three clipped shrubs in a raised concrete trough. */
function planter(): Part[] {
  const parts: Part[] = [
    box("steel", 0, 0, 0, 83, 29, 5),
    box("concrete", 0, 0, 5, 92, 36, 18),
    box("wood", 0, 0, 23, 87, 31, 1),
  ]
  for (const x of [-28, 0, 28]) {
    const height: number = x === 0 ? 36 : 20
    parts.push(
      cylinder("wood", x, 0, 24, 4, height),
      box("green", x, 0, 20 + height, 26, 27, 23),
      box("green", x, 0, 43 + height, 19, 20, 8),
    )
  }
  return parts
}

export const yard: Model[] = [
  { id: "delivery-van", title: "Delivery van", parts: deliveryVan() },
  { id: "tanker-truck", title: "Tanker truck", parts: tanker() },
  { id: "mobile-crane", title: "Mobile crane", parts: crane() },
  { id: "road-barrier", title: "Road barrier", parts: barrier() },
  { id: "traffic-cones", title: "Traffic cones", parts: cones() },
  { id: "yard-lights", title: "Yard lights", parts: lights() },
  { id: "waste-skip", title: "Waste skip", parts: skip() },
  { id: "yard-planter", title: "Planter", parts: planter() },
]
