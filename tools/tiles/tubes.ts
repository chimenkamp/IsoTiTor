import { cylinder, type Model, type Part, type Vector } from "./model"

const RADIUS: number = 8
const HALF_CELL: number = 50
// Overlap adjacent sleeves slightly to avoid antialiasing seams at the grid edge.
const EDGE: number = HALF_CELL + 1
const BEND: number = 36
const ORIGIN: Vector = [0, 0, RADIUS]
const EAST: Vector = [EDGE, 0, RADIUS]
const WEST: Vector = [-EDGE, 0, RADIUS]
const NORTH: Vector = [0, -EDGE, RADIUS]
const SOUTH: Vector = [0, EDGE, RADIUS]

/** Omit end caps at connecting ports so reversed strokes stay continuous. */
function sleeve(start: Vector, end: Vector, control?: Vector): Part {
  return { kind: "beam", color: "tube", start, end, radius: RADIUS, open: true, control }
}

/** Match the +X, +Y bend ports of the pipe and road brushes. */
function bend(): Part[] {
  const x: Vector = [BEND, 0, RADIUS]
  const y: Vector = [0, BEND, RADIUS]
  return [sleeve(EAST, x), sleeve(x, y, ORIGIN), sleeve(y, SOUTH)]
}

/** Mark travel toward +X while retaining the two standard straight ports. */
function arrow(): Part[] {
  return [
    sleeve(WEST, EAST),
    { kind: "arrow", color: "tube", start: [-10, 0, 0], end: [28, 0, 0], radius: 25, height: RADIUS * 2 + 1 },
  ]
}

export const tubes: Model[] = [
  { id: "tube-straight", title: "Straight tube", parts: [sleeve(WEST, EAST)] },
  { id: "tube-corner", title: "Tube bend", parts: bend() },
  { id: "tube-tee", title: "Tube tee", parts: [sleeve(WEST, EAST), sleeve(ORIGIN, SOUTH)] },
  { id: "tube-cross", title: "Tube cross", parts: [sleeve(WEST, EAST), sleeve(NORTH, SOUTH)] },
  { id: "tube-arrow", title: "Tube arrow", parts: arrow() },
  { id: "tube-end", title: "Tube end", parts: [sleeve(WEST, ORIGIN), cylinder("tube", 0, 0, 0, 16, RADIUS * 2)] },
]
