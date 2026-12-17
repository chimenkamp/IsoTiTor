import { newLayer } from "./project"
import type { Layer, Project, Tile } from "./types"

const WALL: string[] = [
  "window-wall",
  "dock-open",
  "dock-closed",
  "solid-wall",
  "delivery-bay",
  "personnel-door",
  "drive-in-bay",
  "dock-open",
  "window-wall",
]
const DOCK_LANES: number[] = [1, 2, 7]
const ROAD_ROW: number = 4

/** Make every placement in the example independently editable. */
export function place(assetId: string, x: number, y: number, rotation: number = 0): Tile {
  return { id: crypto.randomUUID(), assetId, x, y, rotation }
}

/** Run the wheel guides and bay markings out to the road along the dock axis. */
function ground(x: number, y: number): string {
  if (y === ROAD_ROW) return x === 5 ? "road-crossing" : "road-straight"
  if (DOCK_LANES.includes(x)) {
    if (y === 1) return "lkw-guides"
    if (y === 2 && x === 2) return "lkw-stand"
    return "lkw-lane"
  }
  if (x === 4 && y === 1) return "delivery-zone"
  if (x === 6) return "lkw-lane"
  return "road-asphalt"
}

/** Keep the yard surface below the wall, equipment and vehicles. */
function apron(): Layer {
  const layer: Layer = newLayer("Yard")
  for (let y: number = 0; y <= ROAD_ROW; y++) {
    for (let x: number = 0; x < WALL.length; x++) layer.tiles.push(place(ground(x, y), x, y))
  }
  return layer
}

/** Line up both rear sills with the front lip of an open dock one row behind. */
export function warehouseProject(tileSize: number): Project {
  const wall: Layer = newLayer("Warehouse")
  wall.tiles = WALL.map((id, x) => place(id, x, 0))
  const handling: Layer = newLayer("Handling")
  handling.tiles = [
    place("yard-lights", 0, 0),
    place("traffic-cones", 0, 2),
    place("pallet-cartons", 3, 0),
    place("pallet-jack", 3, 1, 90),
    place("amr-pallet", 4, 2, 90),
    place("agv-forklift", 6, 1, 90),
    place("yard-lights", 8, 0),
    place("road-barrier", 8, 2, 90),
  ]
  const trucks: Layer = newLayer("Trucks")
  trucks.tiles = [place("lkw-curtainsider", 1, 1), place("lkw-flatbed", 7, 1), place("lkw-reefer", 3, ROAD_ROW, 270)]
  return { name: "Warehouse yard", tileSize, imports: [], layers: [apron(), wall, handling, trucks] }
}
