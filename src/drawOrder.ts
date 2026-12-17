import { catalog } from "./project"
import type { Asset, Tile } from "./types"

const GROUND_IDS: Set<string> = new Set([
  ...catalog([])
    .filter(
      (asset: Asset): boolean =>
        asset.id.startsWith("floor-") || asset.category === "terrain" || asset.category === "roads",
    )
    .map((asset: Asset): string => asset.id),
  "lkw-lane",
  "lkw-stand",
  "lkw-guides",
  "delivery-zone",
])

/**
 * Draw farther slabs first, breaking depth ties from left to right.
 *
 * @param a First ground placement.
 * @param b Second ground placement.
 * @returns Projected order, keeping the manual stack at a shared cell.
 */
function compareGround(a: Tile, b: Tile): number {
  return a.x + a.y - (b.x + b.y) || a.x - b.x
}

/**
 * Bring rear slabs ahead of nearer ones without lifting floors over existing props.
 *
 * @param tiles Stored back-to-front stack of one layer.
 * @returns Paint order shared by the compositor and hit testing.
 */
export function drawOrder(tiles: Tile[]): Tile[] {
  const ground: Tile[] = tiles.filter((tile: Tile): boolean => GROUND_IDS.has(tile.assetId))
  if (ground.length < 2) return tiles
  ground.sort(compareGround)
  if (ground.length === tiles.length) return ground

  const ordered: Tile[] = []
  let next: number = 0
  for (const tile of tiles) {
    if (!GROUND_IDS.has(tile.assetId)) {
      ordered.push(tile)
      continue
    }
    // Emit only the slabs that must precede this one, leaving other sprites in stack order.
    while (next < ground.length && compareGround(ground[next], tile) < 0) ordered.push(ground[next++])
    if (ground[next] === tile) ordered.push(ground[next++])
  }
  return ordered
}
