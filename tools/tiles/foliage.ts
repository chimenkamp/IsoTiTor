import { beam, cylinder, taper, type Material, type Part, type Vector } from "./model"

const LOWER_SHOULDER: number = 0.28
const UPPER_SHOULDER: number = 0.7
const BASE_RADIUS: number = 0.55
const CROWN_RADIUS: number = 0.87
const CAP_RADIUS: number = 0.34
const CROWN_LEAN: number = 0.15
const PETALS: number = 5
const PETAL_RADIUS: number = 0.52
const PETAL_OFFSET: number = 0.57
const POLLEN_RADIUS: number = 0.42
const STEM_RADIUS: number = 0.18
const BLADE_RADIUS: number = 0.17
const BLADE_SPREAD: number = 3
const LONG_BLADE: number = 0.72
const SHORT_BLADE: number = 0.56

/**
 * Shape an uneven, faceted mass of leaves or stone around a broad lower shoulder.
 *
 * @param color Surface material.
 * @param base Center of the bottom face.
 * @param radius Widest radius.
 * @param height Height above the base.
 * @returns Three joined sections with a small sunlit cap.
 */
export function mound(color: Material, base: Vector, radius: number, height: number): Part[] {
  const [x, y, z]: Vector = base
  const lean: number = radius * CROWN_LEAN
  const lower: Vector = [x, y, z + height * LOWER_SHOULDER]
  const upper: Vector = [x - lean, y, z + height * UPPER_SHOULDER]
  const cap: Vector = [x, y + lean, z + height]
  return [
    taper(color, base, lower, radius * BASE_RADIUS, radius),
    taper(color, lower, upper, radius, radius * CROWN_RADIUS),
    taper(color, upper, cap, radius * CROWN_RADIUS, radius * CAP_RADIUS),
  ]
}

/**
 * Fan three blades out from a common root.
 *
 * @param x Root position along X.
 * @param y Root position along Y.
 * @param height Length of the tallest blade.
 * @returns A freestanding clump of grass.
 */
export function tuft(x: number, y: number, height: number): Part[] {
  const root: Vector = [x, y, 0]
  const radius: number = BLADE_RADIUS * height
  const spread: number = radius * BLADE_SPREAD
  return [
    taper("leaf", root, [x - spread, y, height * LONG_BLADE], radius, 0),
    taper("lime", root, [x + radius, y - radius, height], radius, 0),
    taper("grass", root, [x, y + spread, height * SHORT_BLADE], radius, 0),
  ]
}

/**
 * Grow a flower with a leafy stem and a ring of petals.
 *
 * @param color Petal material.
 * @param center Center of the bloom above the ground.
 * @param radius Radius of the flower head.
 * @returns Stem, leaf, petals and pollen disk.
 */
export function flower(color: Material, center: Vector, radius: number): Part[] {
  const [x, y, z]: Vector = center
  const stem: number = radius * STEM_RADIUS
  const parts: Part[] = [
    cylinder("pine", x, y, 0, stem, z),
    cylinder("amber", x, y, z, radius * POLLEN_RADIUS, stem * 3),
  ]
  if (z > radius) parts.push(beam("leaf", [x, y, z / 2], [x + radius, y, z - stem], stem * 2))
  for (let i: number = 0; i < PETALS; i++) {
    const angle: number = (i * Math.PI * 2) / PETALS
    const px: number = x + radius * PETAL_OFFSET * Math.cos(angle)
    const py: number = y + radius * PETAL_OFFSET * Math.sin(angle)
    parts.push(taper(color, [px, py, z - stem], [px, py, z + stem * 2], stem, radius * PETAL_RADIUS))
  }
  return parts
}
