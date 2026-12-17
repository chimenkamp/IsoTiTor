import { beam, box, cylinder, type Material, type Model, type Part } from "./model"

const SIDES: number[] = [-1, 1]
const BIN_COLORS: Material[] = ["teal", "amber", "green"]
const DRINK_COLORS: Material[] = ["red", "amber", "teal", "green", "ivory"]

/** Recess three vented locker doors inside a shared steel carcass. */
function lockers(): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, 0, 0, 86, 32, 5),
    box("white", 0, 0, 5, 90, 36, 90),
    box("steel", 0, 18, 7, 87, 1, 86),
  ]
  for (const x of [-29, 0, 29]) {
    parts.push(
      box("teal", x, 19, 8, 27, 2, 84),
      box("amber", x, 20, 78, 11, 1, 5),
      box("charcoal", x + 8, 21, 43, 3, 3, 11),
    )
    for (const z of [14, 17, 20, 84, 87]) parts.push(box("charcoal", x, 20, z, 15, 1, 1.5))
  }
  return parts
}

/** Add a pedestal chair tucked under the front edge of the desk. */
function deskChair(): Part[] {
  return [
    cylinder("charcoal", -7, 28, 0, 14, 3),
    cylinder("steel", -7, 28, 3, 3, 18),
    box("teal", -7, 28, 21, 31, 28, 6),
    box("steel", -7, 41, 23, 6, 5, 22),
    box("teal", -7, 41, 34, 31, 6, 19),
  ]
}

/** Assemble a planning desk with a chart display, tower, keyboard and mouse. */
function computerDesk(): Part[] {
  const parts: Part[] = [
    ...deskChair(),
    box("wood", 0, -16, 38, 86, 46, 5),
    box("charcoal", 31, -15, 43, 15, 29, 30),
    box("green", 31, 0, 65, 8, 2, 2),
    box("charcoal", -8, -28, 43, 22, 10, 2),
    box("steel", -8, -28, 45, 6, 4, 9),
    box("charcoal", -8, -28, 51, 46, 5, 27),
    box("glass", -8, -25, 53, 42, 2, 23),
    box("charcoal", -8, -6, 43, 31, 10, 2),
    cylinder("white", 15, -6, 43, 4, 2),
  ]
  for (const side of SIDES) parts.push(box("steel", side * 38, -16, 0, 5, 39, 38))
  for (const [index, height] of [9, 16, 6, 12, 18].entries()) {
    parts.push(box("green", index * 7 - 22, -24, 55, 4, 1, height))
  }
  return parts
}

/** Stock three display shelves with staggered rows of drink cans. */
function vendingMachine(): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, 0, 0, 59, 39, 6),
    box("teal", 0, 0, 6, 64, 43, 91),
    box("white", 0, 22, 85, 58, 3, 9),
    box("rubber", -7, 22, 28, 40, 2, 54),
    box("charcoal", 21, 22, 42, 12, 3, 30),
    box("green", 21, 24, 63, 8, 2, 5),
    box("amber", 21, 24, 49, 6, 2, 6),
    box("rubber", -6, 22, 11, 36, 2, 11),
    box("steel", -6, 23, 20, 38, 4, 2),
    box("white", 0, -21, 8, 43, 2, 19),
  ]
  for (const [row, z] of [30, 47, 64].entries()) {
    parts.push(box("steel", -7, 25, z, 38, 6, 2))
    for (const [col, x] of [-21, -14, -7, 0, 7].entries()) {
      const color: Material = DRINK_COLORS[(row + col) % DRINK_COLORS.length]
      parts.push(cylinder(color, x, 25, z + 2, 2.7, 10), cylinder("white", x, 25, z + 12, 2.4, 1))
    }
  }
  for (const z of [11, 15, 19]) parts.push(box("charcoal", 0, -22, z, 38, 1, 2))
  return parts
}

/** Frame an open supply shelf between a marked cabinet and two drawers. */
function firstAid(): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, 0, 0, 54, 30, 4),
    box("white", 0, 0, 4, 59, 35, 27),
    box("teal", 0, 0, 31, 62, 38, 4),
    box("steel", 0, -15, 35, 58, 4, 26),
    box("white", 0, -7, 61, 60, 24, 39),
    box("green", 0, 5, 63, 56, 2, 35),
    box("ivory", 0, 6, 68, 9, 1, 25),
    box("ivory", 0, 6, 76, 25, 1, 9),
    box("white", -9, 3, 35, 26, 14, 13),
    box("charcoal", -9, 3, 48, 13, 3, 3),
    cylinder("glass", 18, 2, 35, 6, 14),
    cylinder("ivory", 18, 2, 49, 4, 3),
  ]
  for (const side of SIDES) {
    parts.push(box("steel", side * 27, -5, 35, 4, 20, 26), box("steel", side * 14, 18, 22, 14, 3, 3))
  }
  return parts
}

/** Place a lunch tray and cup on a shared table with twin benches. */
function canteenTable(): Part[] {
  const parts: Part[] = [
    box("wood", 0, 0, 37, 87, 39, 5),
    box("teal", 15, 0, 42, 28, 22, 1.5),
    cylinder("ivory", 15, 0, 43.5, 8, 1.5),
    cylinder("amber", -8, 5, 42, 4, 8),
  ]
  for (const side of SIDES) {
    parts.push(
      box("teal", 0, side * 36, 20, 87, 17, 5),
      box("steel", side * 32, 0, 0, 5, 82, 4),
      box("steel", side * 32, 0, 4, 5, 26, 33),
    )
    for (const y of [-36, 36]) parts.push(box("steel", side * 32, y, 4, 5, 5, 16))
  }
  return parts
}

/** Mount a stack of pull-out drawers on four casters with a side rail and hammer. */
function toolChest(): Part[] {
  const parts: Part[] = [
    box("red", 0, 0, 10, 66, 34, 43),
    box("charcoal", 0, 17, 12, 61, 1, 39),
    box("rubber", 0, 0, 53, 68, 36, 4),
    box("wood", -5, 1, 57, 26, 4, 3),
    box("steel", 10, 1, 57, 7, 16, 6),
    beam("steel", [41, -11, 48], [41, 11, 48], 2),
  ]
  for (const z of [13, 23, 33, 43]) {
    parts.push(box("red", 0, 18, z, 59, 2, 8), box("white", 0, 20, z + 5, 45, 3, 2))
  }
  for (const side of SIDES) {
    parts.push(beam("steel", [33, side * 11, 48], [41, side * 11, 48], 2))
    for (const y of [-12, 12]) {
      parts.push(beam("rubber", [side * 26 - 3, y, 5], [side * 26 + 3, y, 5], 5))
    }
  }
  return parts
}

/** Separate three recycling streams with contrasting lids and drop slots. */
function sortingBins(): Part[] {
  const parts: Part[] = [box("charcoal", 0, 0, 0, 95, 36, 3)]
  for (const [index, color] of BIN_COLORS.entries()) {
    const x: number = (index - 1) * 32
    parts.push(
      box("white", x, 0, 3, 27, 28, 41),
      box(color, x, 0, 44, 30, 32, 6),
      box("rubber", x, 0, 50, 21, 12, 1),
      box(color, x, 14, 27, 15, 1, 10),
      box("steel", x, 15, 5, 11, 5, 3),
    )
  }
  return parts
}

/** Build the dispenser around a blue water bottle, two taps and a drip tray. */
function waterCooler(): Part[] {
  return [
    box("steel", 0, 0, 0, 34, 34, 4),
    box("white", 0, 0, 4, 36, 36, 57),
    box("teal", 0, 0, 61, 38, 38, 7),
    box("charcoal", 0, 18, 32, 27, 2, 25),
    box("red", -6, 21, 51, 5, 8, 5),
    box("glass", 6, 21, 51, 5, 8, 5),
    box("steel", 0, 22, 30, 30, 11, 3),
    cylinder("steel", 0, 0, 68, 8, 4),
    cylinder("glass", 0, 0, 72, 12, 4),
    cylinder("glass", 0, 0, 76, 15, 27),
    cylinder("glass", 0, 0, 103, 13, 3),
    cylinder("ivory", 21, 0, 33, 4, 23),
    cylinder("steel", 21, 0, 55, 4.5, 4),
  ]
}

export const workshop: Model[] = [
  { id: "ppe-lockers", title: "PPE lockers", parts: lockers() },
  { id: "computer-desk", title: "Computer desk", parts: computerDesk() },
  { id: "vending-machine", title: "Vending machine", parts: vendingMachine() },
  { id: "first-aid", title: "First aid station", parts: firstAid() },
  { id: "canteen-table", title: "Canteen table", parts: canteenTable() },
  { id: "tool-chest", title: "Tool chest", parts: toolChest() },
  { id: "sorting-bins", title: "Sorting bins", parts: sortingBins() },
  { id: "water-cooler", title: "Water cooler", parts: waterCooler() },
]
