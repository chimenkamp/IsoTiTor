import { box, type Material, type Model, type Part, type Vector } from "./model"

type Tape = "ivory" | "amber"
type Side = -1 | 1
const TAPE_WIDTH: number = 5
const TAPE_DROP: number = 5
const TAPE_THICKNESS: number = 0.3
const LABEL_WIDTH: number = 11
const LABEL_HEIGHT: number = 7
const LABEL_THICKNESS: number = 0.4
const LABEL_MARGIN: number = 4
const MIN_LABEL_HEIGHT: number = LABEL_HEIGHT + 2 * LABEL_MARGIN

/** Place a shipping label with a printed address and bar code on the long side. */
function shippingLabel([x, y, z]: Vector, alongX: boolean, side: Side): Part[] {
  /** Orient the label and ink together around the corner of the parcel. */
  function print(color: Material, offset: number, base: number, width: number, height: number): Part {
    const relief: number = color === "white" ? LABEL_THICKNESS : 2 * LABEL_THICKNESS
    return alongX
      ? box(color, x + offset, y, z + base, width, relief, height)
      : box(color, x, y + offset, z + base, relief, width, height)
  }

  const parts: Part[] = [print("white", 0, 0, LABEL_WIDTH, LABEL_HEIGHT), print("steel", -side, 5, 6, 1)]
  for (const offset of [-3.5, -1.5, 0, 2, 3.5]) parts.push(print("charcoal", offset, 1, 0.8, 2.5))
  return parts
}

/** Seal both flaps and fold the tape down over the ends of the carton. */
function carton([x, y, z]: Vector, [width, depth, height]: Vector, tape: Tape, side: Side = 1): Part[] {
  const alongX: boolean = width > depth
  const span: number = Math.max(width, depth) + 2 * TAPE_THICKNESS
  const top: number = z + height
  const parts: Part[] = [
    box("wood", x, y, z, width, depth, height),
    box(
      tape,
      x,
      y,
      top - TAPE_DROP,
      alongX ? span : TAPE_WIDTH,
      alongX ? TAPE_WIDTH : span,
      TAPE_DROP + TAPE_THICKNESS,
    ),
  ]
  if (height >= MIN_LABEL_HEIGHT) {
    const inset: number = LABEL_MARGIN + LABEL_WIDTH / 2
    const labelX: number = x + side * (alongX ? inset - width / 2 : width / 2)
    const labelY: number = y + side * (alongX ? depth / 2 : depth / 2 - inset)
    parts.push(...shippingLabel([labelX, labelY, top - LABEL_HEIGHT - LABEL_MARGIN], alongX, side))
  }
  return parts
}

/** A low, loosely spaced group with a flat parcel in front. */
function loose(): Part[] {
  return [
    ...carton([-18, -19, 0], [40, 40, 29], "ivory", -1),
    ...carton([29, -9, 0], [27, 31, 21], "amber"),
    ...carton([-7, 30, 0], [44, 24, 16], "ivory"),
  ]
}

/** Offset a short stack and a pair of shallow packages beside a narrow upright box. */
function stack(): Part[] {
  return [
    ...carton([-8, -17, 0], [46, 39, 30], "ivory", -1),
    ...carton([-12, -16, 30], [30, 31, 24], "amber"),
    ...carton([-9, -18, 54], [20, 22, 12], "ivory"),
    ...carton([28, -11, 0], [20, 29, 32], "ivory"),
    ...carton([-6, 18, 0], [49, 26, 20], "amber"),
    ...carton([-13, 18, 20], [29, 22, 13], "ivory"),
  ]
}

/** Step down from a four-tier tower to two shorter piles of mixed sizes. */
function tall(): Part[] {
  return [
    ...carton([-5, -17, 0], [49, 40, 33], "amber", -1),
    ...carton([-2, -16, 33], [39, 35, 30], "ivory"),
    ...carton([-5, -16, 63], [28, 31, 23], "ivory", -1),
    ...carton([-3, -17, 86], [21, 24, 14], "amber"),
    ...carton([-23, 25, 0], [32, 28, 27], "ivory"),
    ...carton([-20, 24, 27], [25, 24, 16], "amber", -1),
    ...carton([26, 23, 0], [33, 30, 34], "ivory", -1),
    ...carton([25, 22, 34], [26, 27, 22], "amber"),
    ...carton([26, 23, 56], [22, 20, 13], "ivory"),
  ]
}

export const cartons: Model[] = [
  { id: "cartons-loose", title: "Loose boxes", parts: loose() },
  { id: "cartons-stack", title: "Stacked boxes", parts: stack() },
  { id: "cartons-tall", title: "Tall stack of boxes", parts: tall() },
]
