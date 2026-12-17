import { beam, box, cylinder, type Material, type Model, type Part, type Vector } from "./model"

const SIDES: number[] = [-1, 1]
const DELTA_ARMS: number = 3
const DELTA_ANGLE: number = Math.PI / 6
const CARTON_X: number = 25
const CARTON_TOP: number = 36
const PICKER_Y: number = -6

/** Bolt an articulated arm's turntable onto a square steel foot. */
function base(x: number, y: number, color: Material): Part[] {
  const parts: Part[] = [
    box("steel", x, y, 0, 42, 42, 4),
    cylinder("charcoal", x, y, 4, 18, 6),
    cylinder(color, x, y, 10, 15, 12),
    cylinder("rubber", x, y, 22, 14, 3),
    cylinder(color, x, y, 25, 13, 9),
  ]
  for (const dx of SIDES) {
    for (const dy of SIDES) parts.push(cylinder("ivory", x + dx * 17, y + dy * 17, 4, 2, 1.5))
  }
  return parts
}

/** Fit a cylindrical pivot with contrasting bearing caps on both sides. */
function pivot([x, y, z]: Vector, radius: number, color: Material): Part[] {
  const parts: Part[] = [beam(color, [x, y - radius, z], [x, y + radius, z], radius)]
  for (const side of SIDES) {
    const cap: number = y + side * radius
    parts.push(
      beam("charcoal", [x, cap, z], [x, cap + side * 1.5, z], radius * 0.76),
      beam("steel", [x, cap + side * 1.5, z], [x, cap + side * 2, z], radius * 0.38),
    )
  }
  return parts
}

/** Give the two opposing fingers inward-facing dark rubber pads. */
function gripper(x: number, y: number, z: number): Part[] {
  const parts: Part[] = [box("steel", x, y, z, 20, 11, 6)]
  for (const side of SIDES)
    parts.push(box("charcoal", x + side * 8, y, z - 12, 4, 8, 12), box("rubber", x + side * 5, y, z - 12, 3, 7, 5))
  return parts
}

/** Pose a lightweight white collaborative arm with teal joints and a small hand. */
function cobot(): Part[] {
  const shoulder: Vector = [-14, 4, 34]
  const elbow: Vector = [-34, 4, 86]
  const wrist: Vector = [22, 4, 99]
  const tool: Vector = [32, 4, 80]
  return [
    ...base(-14, 4, "white"),
    beam("ivory", shoulder, elbow, 7),
    beam("ivory", elbow, wrist, 6.5),
    beam("white", wrist, tool, 5.5),
    ...pivot(shoulder, 11, "teal"),
    ...pivot(elbow, 10, "teal"),
    ...pivot(wrist, 8, "teal"),
    ...pivot(tool, 7, "teal"),
    cylinder("white", 32, 4, 68, 6, 12),
    cylinder("charcoal", 32, 4, 67, 7, 4),
    ...gripper(32, 4, 61),
  ]
}

/** Couple two horizontal rotary stages to a narrow vertical pick spindle. */
function scara(): Part[] {
  return [
    box("charcoal", -22, 18, 0, 37, 38, 5),
    box("white", -22, 18, 5, 28, 30, 44),
    box("teal", -22, 18, 5, 29, 31, 9),
    box("charcoal", -22, 33, 26, 17, 2, 12),
    box("green", -22, 34, 32, 12, 2, 3),
    cylinder("steel", -22, 18, 49, 13, 5),
    cylinder("teal", -22, 18, 54, 13, 14),
    box("teal", -22, -1, 54, 26, 38, 14),
    cylinder("teal", -22, -20, 54, 13, 14),
    cylinder("charcoal", -22, -20, 68, 10, 3),
    cylinder("white", -22, -20, 71, 12, 17),
    box("white", 3, -20, 71, 50, 24, 17),
    cylinder("white", 28, -20, 71, 12, 17),
    cylinder("teal", -22, -20, 88, 9, 3),
    cylinder("charcoal", 28, -20, 87, 9, 6),
    cylinder("steel", 28, -20, 26, 4, 83),
    cylinder("amber", 28, -20, 22, 7, 8),
    cylinder("rubber", 28, -20, 16, 3, 6),
    cylinder("charcoal", -22, 18, 68, 4.5, 4),
    { kind: "beam", color: "charcoal", start: [-22, 18, 66], control: [-22, 5, 131], end: [-22, -20, 88], radius: 2.5 },
  ]
}

/** Link one shoulder drive to the moving triangular head with two parallel rods. */
function deltaArm(angle: number): Part[] {
  const dx: number = Math.cos(angle)
  const dy: number = Math.sin(angle)
  /** Use radial and tangential coordinates around the spindle axis. */
  function point(r: number, tangent: number, z: number): Vector {
    return [dx * r - dy * tangent, dy * r + dx * tangent, z]
  }
  const parts: Part[] = [
    beam("teal", point(0, 0, 94), point(18, 0, 94), 6),
    beam("charcoal", point(18, -7, 91), point(18, 7, 91), 7),
    beam("amber", point(18, 0, 91), point(39, 0, 70), 5),
    beam("charcoal", point(39, -7, 70), point(39, 7, 70), 4),
  ]
  for (const side of SIDES) {
    parts.push(beam("steel", point(39, side * 5, 70), point(7, side * 5, 27), 1.6))
  }
  return parts
}

/** Suspend three articulated pick arms from an elevated open-sided frame. */
function delta(): Part[] {
  const parts: Part[] = [
    box("white", 0, 0, 98, 74, 13, 10),
    cylinder("teal", 0, 0, 88, 15, 13),
    cylinder("teal", 0, 0, 108, 11, 4),
    cylinder("teal", 0, 0, 23, 11, 7),
    cylinder("steel", 0, 0, 13, 4, 10),
    cylinder("rubber", 0, 0, 10, 7, 3),
  ]
  for (const side of SIDES) {
    const x: number = side * 43
    parts.push(
      box("charcoal", x, 0, 0, 14, 28, 5),
      box("steel", x, 0, 5, 9, 11, 94),
      box("teal", x, 0, 5, 11, 13, 17),
      box("teal", x, 0, 92, 12, 15, 16),
    )
  }
  for (let i: number = 0; i < DELTA_ARMS; i++) parts.push(...deltaArm(DELTA_ANGLE + (2 * Math.PI * i) / DELTA_ARMS))
  return parts
}

/** Seat a vacuum lifting frame on a taped shipping carton. */
function carton(): Part[] {
  const parts: Part[] = [
    box("wood", CARTON_X, PICKER_Y, 10, 42, 35, CARTON_TOP - 10),
    box("amber", CARTON_X, PICKER_Y, 10, 6, 36, CARTON_TOP - 10 + 0.5),
    box("ivory", CARTON_X + 11, PICKER_Y + 17.5, 23, 11, 1, 7),
    box("steel", CARTON_X, PICKER_Y, 44, 35, 27, 4),
    cylinder("charcoal", CARTON_X, PICKER_Y, 48, 8, 16),
  ]
  for (const i of SIDES) {
    for (const j of SIDES) {
      const x: number = CARTON_X + i * 12
      const y: number = PICKER_Y + j * 9
      parts.push(cylinder("rubber", x, y, CARTON_TOP, 5, 3), cylinder("steel", x, y, CARTON_TOP + 3, 2, 5))
    }
  }
  return parts
}

/** Carry the carton with a heavy parallel-link palletizing arm. */
function palletizer(): Part[] {
  const shoulder: Vector = [-25, PICKER_Y, 37]
  const elbow: Vector = [-33, PICKER_Y, 95]
  const wrist: Vector = [CARTON_X, PICKER_Y, 64]
  const parts: Part[] = [
    ...base(-25, PICKER_Y, "amber"),
    ...carton(),
    beam("amber", shoulder, elbow, 11),
    beam("amber", elbow, wrist, 9),
    ...pivot(shoulder, 14, "charcoal"),
    ...pivot(elbow, 12, "amber"),
    ...pivot(wrist, 9, "amber"),
  ]
  for (const side of SIDES) {
    const y: number = PICKER_Y + side * 11
    parts.push(beam("steel", [-25, y, 37], [-33, y, 95], 2.5), beam("charcoal", [-33, y, 95], [CARTON_X, y, 64], 2.5))
  }
  return parts
}

/** Support a linear bearing rail on two square legs with contrasting base shoes. */
function track(x: number): Part[] {
  const parts: Part[] = [
    box("steel", x, 0, 59, 12, 96, 10),
    box("charcoal", x, 0, 69, 6, 96, 4),
    box("teal", x, 8, 71, 16, 23, 10),
  ]
  for (const side of SIDES) {
    const y: number = side * 39
    parts.push(
      box("charcoal", x, y, 0, 16, 16, 5),
      box("steel", x, y, 5, 10, 10, 54),
      box("amber", x, y, 5, 11, 11, 11),
      box("amber", x, side * 45, 69, 12, 6, 6),
    )
  }
  return parts
}

/** Bridge twin rails with a traversing carriage and vertical gripper slide. */
function gantry(): Part[] {
  return [
    ...track(-39),
    ...track(39),
    box("teal", 0, 8, 81, 94, 15, 12),
    box("white", 0, 8, 93, 91, 5, 3),
    box("charcoal", 12, 13, 76, 23, 23, 21),
    box("amber", 12, 22, 74, 19, 14, 25),
    box("steel", 12, 22, 32, 10, 9, 78),
    box("teal", 12, 22, 108, 14, 12, 5),
    ...gripper(12, 22, 26),
  ]
}

/** Route the torch cable over the shoulder and along the raised forearm. */
function hose(): Part[] {
  const loop: Vector = [-32, 16, 99]
  return [
    { kind: "beam", color: "rubber", start: [-20, 14, 29], control: [-49, 17, 90], end: loop, radius: 2.2 },
    { kind: "beam", color: "rubber", start: loop, control: [-6, 16, 119], end: [19, 16, 69], radius: 2.2 },
    beam("rubber", [19, 16, 69], [25, 4, 54], 2.2),
  ]
}

/** Lean the articulated torch toward the seam in a narrow work fixture. */
function welder(): Part[] {
  const shoulder: Vector = [-22, 2, 36]
  const elbow: Vector = [-31, 2, 87]
  const wrist: Vector = [19, 2, 69]
  return [
    ...base(-22, 2, "red"),
    beam("red", shoulder, elbow, 10),
    beam("red", elbow, wrist, 8),
    ...pivot(shoulder, 13, "red"),
    ...pivot(elbow, 11, "red"),
    ...pivot(wrist, 8, "charcoal"),
    ...hose(),
    beam("red", wrist, [31, 2, 50], 6),
    beam("charcoal", [31, 2, 50], [34, 2, 39], 5),
    beam("amber", [34, 2, 39], [25, 2, 25], 2.5),
    box("charcoal", 25, 2, 0, 34, 60, 10),
    box("steel", 25, 2, 10, 38, 63, 6),
    box("white", 17, 2, 16, 13, 45, 5),
    box("white", 33, 2, 16, 13, 45, 5),
    cylinder("tube", 25, 2, 21, 6, 2),
    cylinder("ivory", 25, 2, 23, 3, 3),
  ]
}

export const robots: Model[] = [
  { id: "robot-cobot", title: "Cobot", parts: cobot() },
  { id: "robot-scara", title: "SCARA robot", parts: scara() },
  { id: "robot-delta", title: "Delta picker", parts: delta() },
  { id: "robot-palletizer", title: "Palletizer", parts: palletizer() },
  { id: "robot-gantry", title: "Gantry robot", parts: gantry() },
  { id: "robot-welder", title: "Welding robot", parts: welder() },
]
