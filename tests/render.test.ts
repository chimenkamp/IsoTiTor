import assert from "node:assert/strict"
import test from "node:test"
import { beam, box, cylinder, type Part } from "../tools/tiles/model"
import { render } from "../tools/tiles/render"

/** Reject impossible geometry before writing out a library asset. */
function validation(): void {
  assert.throws(() => beam("teal", [0, 0, 1], [0, 0, 1], 1), RangeError)
  assert.throws(() => box("teal", 0, 0, 0, -1, 50, 12), RangeError)
  assert.throws(() => cylinder("amber", 0, 0, 0, 10, 0), RangeError)
}

/** Verify depth sorting using a deliberately reversed draw order. */
function occlusion(): void {
  const top: Part = box("amber", 0, 0, 0, 40, 40, 20)
  const base: Part = box("steel", 0, 0, -3, 100, 100, 3)
  const image: Uint8Array = render([top, base], 0)
  assert.deepEqual(image, render([base, top], 0))
  const center: number = (512 * 312 + 256) * 4
  assert.deepEqual(image.slice(center, center + 4), new Uint8Array([255, 208, 116, 255]))
  assert.equal(image[3], 0)
}

/** Rotation moves a narrow pin to the other axis, retaining its original height. */
function rotation(): void {
  const pin: Part = cylinder("amber", 40, 0, 0, 4, 10)
  const offset: number = (512 * 382 + 325) * 4 + 3
  const reversed: number = (512 * 382 + 187) * 4 + 3
  const image: Uint8Array = render([pin], 0)
  const rotated: Uint8Array = render([pin], 90)
  assert.equal(image[offset], 255)
  assert.equal(image[reversed], 0)
  assert.equal(rotated[offset], 0)
  assert.equal(rotated[reversed], 255)
}

test("expansion geometry requires positive dimensions", validation)
test("depth buffer preserves correct top color and alpha", occlusion)
test("turns rotate world axes at the supplied projection", rotation)
