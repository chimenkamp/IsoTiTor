export type Vector = [number, number, number]
export type Material =
  | "steel"
  | "white"
  | "charcoal"
  | "teal"
  | "amber"
  | "glass"
  | "wood"
  | "red"
  | "green"
  | "ivory"
  | "rubber"
  | "concrete"
  | "tube"
  | "grass"
  | "leaf"
  | "lime"
  | "pine"
  | "bark"
  | "blossom"
  | "maple"
  | "water"
  | "foam"
  | "sand"
  | "earth"
  | "stone"
export type Part =
  | { kind: "box"; color: Material; center: Vector; size: Vector }
  | { kind: "taper"; color: Material; start: Vector; end: Vector; radius: number; topRadius: number }
  | { kind: "arrow"; color: Material; start: Vector; end: Vector; radius: number; height: number }
  | { kind: "beam"; color: Material; start: Vector; end: Vector; radius: number; control?: Vector; open?: boolean }
export interface Model {
  id: string
  title: string
  parts: Part[]
}

/**
 * Join two horizontal polygonal sections, optionally ending in a point.
 *
 * @param color Surface material.
 * @param start Center of the lower section.
 * @param end Center of the upper section.
 * @param radius Lower radius.
 * @param topRadius Upper radius, zero for a pointed tip.
 * @returns A solid with flat facets between the sections.
 */
export function taper(color: Material, start: Vector, end: Vector, radius: number, topRadius: number): Part {
  const dimensions: number[] = [...start, ...end, radius, topRadius]
  if (!dimensions.every(Number.isFinite) || end[2] <= start[2] || radius <= 0 || topRadius < 0) {
    throw new RangeError("A taper needs increasing height, a positive base radius and a nonnegative top radius.")
  }
  return { kind: "taper", color, start, end, radius, topRadius }
}

/** Build a prism about a horizontal center and the elevation of its lower face. */
export function box(
  color: Material,
  x: number,
  y: number,
  z: number,
  width: number,
  depth: number,
  height: number,
): Part {
  const size: Vector = [width, depth, height]
  if (!size.every((value) => Number.isFinite(value) && value > 0)) throw new RangeError("Invalid box dimensions.")
  return { kind: "box", color, center: [x, y, z + height / 2], size }
}

/** Join two points with a flat-ended cylindrical member. */
export function beam(color: Material, start: Vector, end: Vector, radius: number): Part {
  if (!Number.isFinite(radius) || radius <= 0 || start.every((value, i) => value === end[i])) {
    throw new RangeError("A beam needs distinct endpoints and a positive radius.")
  }
  return { kind: "beam", color, start, end, radius }
}

/** Stand a vertical cylinder on a flat base. */
export function cylinder(color: Material, x: number, y: number, z: number, radius: number, height: number): Part {
  if (!Number.isFinite(height) || height <= 0) throw new RangeError("Invalid cylinder height.")
  return beam(color, [x, y, z], [x, y, z + height], radius)
}
