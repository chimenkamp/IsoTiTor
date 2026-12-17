import { beam, box, cylinder, type Model, type Part, type Vector } from "./model"

const CELL: number = 100
const ASPHALT_DEPTH: number = 2.5
const SURFACE: Part = box("charcoal", 0, 0, -ASPHALT_DEPTH, CELL, CELL, ASPHALT_DEPTH)
const PAINT: number = 0.5
const SIDES: number[] = [-1, 1]
const LINE_X: number = 40
const LINE_WIDTH: number = 3
const GUIDE_X: number = 36
const RAIL_HEIGHT: number = 6
const RAIL_RADIUS: number = 2.5
const BORDER: number = 42
const STRIPE_WIDTH: number = 5
const SLOPE: number = 0.5
const STRIPE_SPACING: number = 16
const WHEELS: number[] = [-18, 19]

/** Continue the ivory lines down both edges of an open truck lane. */
function lane(): Part[] {
  return [SURFACE, ...SIDES.map((side) => box("ivory", side * LINE_X, 0, 0, LINE_WIDTH, CELL, PAINT))]
}

/** Paint a side-view truck pictogram inside the bay, with cutouts for glass and tires. */
function stand(): Part[] {
  const parts: Part[] = [
    ...lane(),
    box("ivory", 0, -40, 0, LINE_X * 2, 4, PAINT),
    box("amber", -10, -5, 0, 38, 25, PAINT),
    box("amber", 19, -1, 0, 15, 20, PAINT),
    box("amber", 28, 4, 0, 5, 10, PAINT),
    box("amber", 0, 11, 0, 61, 4, PAINT),
    box("charcoal", 20, -4, PAINT, 8, 7, PAINT),
  ]
  for (const x of WHEELS) {
    parts.push(
      cylinder("charcoal", x, 14, PAINT, 8, PAINT),
      cylinder("amber", x, 14, PAINT * 2, 6, PAINT),
      cylinder("charcoal", x, 14, PAINT * 3, 2.5, PAINT),
    )
  }
  return parts
}

/** Support each safety rail on two steel feet outside the truck body. */
function guides(): Part[] {
  const parts: Part[] = lane()
  for (const side of SIDES) {
    const x: number = side * GUIDE_X
    parts.push(beam("amber", [x, -36, RAIL_HEIGHT], [x, 36, RAIL_HEIGHT], RAIL_RADIUS))
    for (const end of SIDES) {
      const y: number = end * 32
      parts.push(
        box("steel", x, y, 0, 8, 12, 1.5),
        cylinder("amber", x, y, 1.5, RAIL_RADIUS, RAIL_HEIGHT - 1.5),
        beam("rubber", [x, end * 23, RAIL_HEIGHT], [x, end * 28, RAIL_HEIGHT], RAIL_RADIUS + 0.2),
      )
    }
  }
  return parts
}

/** Fill a flat rotated stripe using four triangular prisms meeting at its center. */
function stripe(intercept: number): Part[] {
  const left: number = Math.max(-BORDER, (-BORDER - intercept) / SLOPE)
  const right: number = Math.min(BORDER, (BORDER - intercept) / SLOPE)
  const x: number = (left + right) / 2
  const y: number = SLOPE * x + intercept
  const center: Vector = [x, y, 0]
  const diagonal: number = Math.hypot(1, SLOPE)
  const halfLength: number = ((right - left) * diagonal) / 2
  const halfWidth: number = STRIPE_WIDTH / 2
  const parts: Part[] = []
  for (const side of SIDES) {
    const dx: number = (side * halfLength) / diagonal
    const dy: number = (side * halfWidth) / diagonal
    const end: Vector = [x + dx, y + SLOPE * dx, 0]
    const edge: Vector = [x - SLOPE * dy, y + dy, 0]
    parts.push(
      { kind: "arrow", color: "amber", start: end, end: center, radius: halfWidth, height: PAINT },
      { kind: "arrow", color: "amber", start: edge, end: center, radius: halfLength, height: PAINT },
    )
  }
  return parts
}

/** Bound the keep-clear hatching with a continuous amber frame. */
function deliveryZone(): Part[] {
  const parts: Part[] = [SURFACE, ...stripe(0)]
  const span: number = BORDER * 2 + STRIPE_WIDTH
  const limit: number = BORDER * (1 + SLOPE)
  for (const side of SIDES) {
    parts.push(
      box("amber", side * BORDER, 0, 0, STRIPE_WIDTH, span, PAINT),
      box("amber", 0, side * BORDER, 0, span, STRIPE_WIDTH, PAINT),
    )
    for (let offset: number = STRIPE_SPACING; offset < limit; offset += STRIPE_SPACING) {
      parts.push(...stripe(side * offset))
    }
  }
  return parts
}

export const stands: Model[] = [
  { id: "lkw-stand", title: "Truck bay", parts: stand() },
  { id: "lkw-lane", title: "Bay extension", parts: lane() },
  { id: "lkw-guides", title: "Wheel guides", parts: guides() },
  { id: "delivery-zone", title: "Delivery zone", parts: deliveryZone() },
]
