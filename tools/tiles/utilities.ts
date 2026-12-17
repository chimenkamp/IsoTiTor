import { beam, box, cylinder, type Model, type Part, type Vector } from "./model"

const PIPE_HEIGHT: number = 24
const PIPE_RADIUS: number = 8
const SIDE: number = 50
const EAST: Vector = [1, 0, 0]
const SOUTH: Vector = [0, 1, 0]
const WEST: Vector = [-1, 0, 0]
const NORTH: Vector = [0, -1, 0]
const RING_SIDES: number = 12

/** Each arm ends flush with the neighboring cell and includes its own mounting saddle. */
function arm([dx, dy]: Vector, from: number = 0): Part[] {
  /** Locate a fitting on the radial pipe centerline. */
  function point(offset: number): Vector {
    return [dx * offset, dy * offset, PIPE_HEIGHT]
  }
  return [
    beam("teal", point(from), point(SIDE), PIPE_RADIUS),
    beam("steel", point(42), point(47), 11),
    beam("amber", point(39), point(42), 9),
    box("charcoal", dx * 33, dy * 33, 0, dx ? 11 : 26, dy ? 11 : 26, 4),
    box("steel", dx * 33, dy * 33, 4, dx ? 7 : 13, dy ? 7 : 13, 14),
    beam("charcoal", point(30), point(36), 9),
  ]
}

/** Fit straight and branching pipe runs with a low central coupling. */
function manifold(directions: Vector[]): Part[] {
  return [
    ...directions.flatMap((direction) => arm(direction)),
    cylinder("teal", 0, 0, PIPE_HEIGHT - 9, 11, 18),
    cylinder("steel", 0, 0, PIPE_HEIGHT + 9, 11, 2),
    cylinder("amber", 0, 0, PIPE_HEIGHT + 11, 6, 1.5),
  ]
}

/** Build the red handwheel and brass spindle of an isolation valve. */
function valve(): Part[] {
  const parts: Part[] = [
    ...arm(EAST),
    ...arm(WEST),
    cylinder("steel", 0, 0, 11, 14, 24),
    cylinder("amber", 0, 0, 35, 11, 5),
    cylinder("charcoal", 0, 0, 40, 3, 14),
    cylinder("red", 0, 0, 51, 5, 5),
  ]
  /** Place a vertex on the circular rim. */
  function rim(i: number): Vector {
    const angle: number = (2 * Math.PI * i) / RING_SIDES
    return [18 * Math.cos(angle), 18 * Math.sin(angle), 53]
  }
  for (let i: number = 0; i < RING_SIDES; i++) {
    parts.push(beam("red", rim(i), rim(i + 1), 2.5))
    if (i % 3 === 0) parts.push(beam("red", [0, 0, 53], rim(i), 2))
  }
  return parts
}

/** Terminate a line at an upright exhaust stack with a suspended rain hood. */
function riser(): Part[] {
  return [
    ...arm(EAST),
    box("white", 0, 0, 0, 38, 38, 6),
    cylinder("charcoal", 0, 0, 6, 16, 6),
    cylinder("teal", 0, 0, 12, 12, 67),
    cylinder("amber", 0, 0, 37, 13, 6),
    cylinder("steel", 0, 0, 75, 14, 8),
    cylinder("rubber", 0, 0, 83, 10, 9),
    cylinder("steel", 0, 0, 92, 18, 4),
    cylinder("white", 0, 0, 96, 12, 2),
  ]
}

/** Seat a flanged motor and a small control box on a common pump skid. */
function pump(): Part[] {
  const parts: Part[] = [
    ...arm(EAST, 25),
    ...arm(WEST, 25),
    box("steel", 0, 2, 0, 63, 51, 6),
    box("teal", 0, 0, 6, 44, 23, 11),
    beam("teal", [-26, 0, 24], [25, 0, 24], 16),
    beam("amber", [-24, 0, 24], [-17, 0, 24], 19),
    beam("charcoal", [20, 0, 24], [26, 0, 24], 17),
    box("white", 0, 21, 6, 25, 11, 31),
    box("charcoal", 0, 27, 19, 18, 2, 14),
    box("green", -4, 28, 25, 5, 2, 4),
    box("red", 4, 28, 25, 5, 2, 4),
  ]
  for (const x of [-11, -5, 1, 7, 13]) parts.push(beam("steel", [x, 0, 24], [x + 2, 0, 24], 18))
  return parts
}

/** Cover each recessed fan with five raised grille bars. */
function fans(x: number): Part[] {
  const parts: Part[] = [
    cylinder("steel", x, 0, 49, 20, 3),
    cylinder("rubber", x, 0, 52, 17, 1),
    cylinder("white", x, 0, 53, 5, 2),
  ]
  for (const y of [-12, -6, 0, 6, 12]) {
    const half: number = Math.sqrt(18 * 18 - y * y)
    parts.push(beam("steel", [x - half, y, 54], [x + half, y, 54], 1))
  }
  return parts
}

/** Build a ventilated double-fan unit with a separate electrical panel. */
function chiller(): Part[] {
  const parts: Part[] = [
    box("charcoal", 0, 0, 0, 82, 41, 6),
    box("white", 0, 0, 6, 90, 51, 43),
    box("teal", 0, 0, 6, 91, 52, 8),
    box("charcoal", -10, 26, 17, 60, 2, 28),
    box("steel", 33, 26, 18, 16, 3, 25),
    box("amber", 33, 28, 35, 9, 1, 4),
    ...fans(-22),
    ...fans(22),
  ]
  for (let z: number = 20; z < 44; z += 4) parts.push(box("steel", -10, 27, z, 58, 2, 1.5))
  return parts
}

export const utilities: Model[] = [
  { id: "pipe-straight", title: "Straight pipe", parts: [...arm(EAST), ...arm(WEST)] },
  { id: "pipe-corner", title: "Pipe elbow", parts: manifold([EAST, SOUTH]) },
  { id: "pipe-tee", title: "Pipe tee", parts: manifold([EAST, WEST, SOUTH]) },
  { id: "pipe-cross", title: "Pipe cross", parts: manifold([EAST, WEST, NORTH, SOUTH]) },
  { id: "pipe-valve", title: "Handwheel valve", parts: valve() },
  { id: "pipe-riser", title: "Vent stack", parts: riser() },
  { id: "pipe-pump", title: "Inline pump", parts: pump() },
  { id: "fan-chiller", title: "Air chiller", parts: chiller() },
]
