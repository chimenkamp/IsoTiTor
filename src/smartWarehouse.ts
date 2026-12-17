import { paint } from "./edit"
import { newLayer } from "./project"
import type { Layer, Point, Project, Tile, TubeColor } from "./types"
import { place, warehouseProject } from "./warehouse"

interface Aisle {
  color: TubeColor
  path: Point[]
}

// Waypoints run from a transfer gate to the cell immediately in front of a rack.
const AISLES: Aisle[] = [
  {
    color: "purple",
    path: [
      { x: 3, y: 5 },
      { x: 3, y: 4 },
      { x: 6, y: 4 },
      { x: 6, y: 2 },
    ],
  },
  {
    color: "blue",
    path: [
      { x: 8, y: 6 },
      { x: 9, y: 6 },
      { x: 9, y: 3 },
      { x: 16, y: 3 },
      { x: 16, y: 2 },
    ],
  },
  {
    color: "orange",
    path: [
      { x: 8, y: 8 },
      { x: 10, y: 8 },
      { x: 10, y: 7 },
      { x: 15, y: 7 },
      { x: 15, y: 6 },
    ],
  },
  {
    color: "teal",
    path: [
      { x: 8, y: 10 },
      { x: 10, y: 10 },
      { x: 10, y: 11 },
      { x: 17, y: 11 },
      { x: 17, y: 10 },
    ],
  },
]
const CELL_WIDTH: number = 128
const DOOR_ROW: number = 12
const LAST_COLUMN: number = 18
const RACK_BANKS: [number, number, number][] = [
  [1, 4, 9],
  [1, 11, 17],
  [5, 12, 17],
  [9, 12, 17],
]
const LANE_ROWS: number[] = [3, 7, 11]
const INFEED: number = 4

/** Order furniture from the rear of the room toward the camera. */
function section(name: string, tiles: Tile[]): Layer {
  return { ...newLayer(name), tiles: tiles.sort((a, b) => a.x + a.y - b.x - b.y) }
}

/** Mark the storage aisles, parcel entrance and approach to the drive-in opening. */
function slab(x: number, y: number): Tile {
  if (x >= 11 && LANE_ROWS.includes(y)) return place("floor-lane", x, y)
  if (y === DOOR_ROW - 1) {
    if (x === INFEED) return place("floor-hazard", x, y)
    if (x === 6) return place("floor-lane", x, y, 90)
  }
  return place("floor-plain", x, y)
}

/** Span the sorting floor and the delivery apron without overlapping their slabs. */
function site(apron: Layer): Layer {
  const tiles: Tile[] = [...apron.tiles]
  for (let y: number = 0; y < DOOR_ROW; y++) {
    for (let x: number = 0; x <= LAST_COLUMN; x++) tiles.push(slab(x, y))
  }
  return section("Floor & apron", tiles)
}

/** Leave the two foreground sides open for a cutaway view of the conveyors and aisles. */
function enclosure(): Layer {
  const tiles: Tile[] = [place("corner-wall", 0, 0)]
  for (let x: number = 1; x <= LAST_COLUMN; x++) tiles.push(place(x % 4 === 0 ? "solid-wall" : "window-wall", x, 0))
  for (let y: number = 1; y < DOOR_ROW; y++)
    tiles.push(place(y === 6 ? "personnel-door" : y % 3 === 0 ? "solid-wall" : "window-wall", 0, y, 270))
  return section("Building", tiles)
}

/** Face the server bays and workstation into the room from the rear corner. */
function controlRoom(): Layer {
  return section("Servers & PC", [
    place("server-rack", 1, 1),
    place("server-rack", 2, 1),
    place("server-rack", 1, 2, 270),
    place("pc-workstation", 2, 2),
    place("iot-gateway", 3, 1),
  ])
}

/** Turn the inbound belt along the inside of the dock wall before weighing and inspecting the cartons. */
function incoming(): Tile[] {
  return [
    place("belt-corner", INFEED, 11, 90),
    place("weighing-station", 3, 11, 180),
    place("conveyor-loaded-belt", 2, 11, 180),
    place("belt-corner", 1, 11, 270),
    place("inspection-station", 1, 10, 270),
    place("conveyor-diverter", 1, 9, 270),
    place("conveyor-photoeye", 1, 8, 270),
    place("belt-corner", 1, 7),
    place("conveyor-loaded-belt", 2, 7),
  ]
}

/** Feed one rear staging position and three side gates from a common bank of diverters. */
function sorting(): Layer {
  return section("Conveyors & sorting", [
    ...incoming(),
    place("conveyor-diverter", 3, 7, 180),
    place("conveyor-stop-gate", 3, 6, 270),
    place("conveyor-powered-roller", 4, 7),
    place("conveyor-diverter", 5, 7, 90),
    place("belt-corner", 5, 6),
    place("conveyor-loaded-belt", 6, 6),
    place("conveyor-stop-gate", 7, 6),
    place("belt-corner", 5, 8, 270),
    place("packaging-machine", 6, 8),
    place("conveyor-stop-gate", 7, 8),
    place("conveyor-loaded-belt", 2, 9),
    place("labeling-machine", 3, 9),
    place("conveyor-powered-roller", 4, 9),
    place("belt-corner", 5, 9, 90),
    place("belt-corner", 5, 10, 270),
    place("conveyor-photoeye", 6, 10),
    place("conveyor-stop-gate", 7, 10),
  ])
}

/** Reach the inspection line and each of the four dispatch points from adjacent work cells. */
function processing(): Layer {
  return section("Sorting robots", [
    place("robot-palletizer", 2, 10, 180),
    place("robot-cobot", 1, 6, 90),
    place("robot-scara", 3, 8, 270),
    place("robot-gantry", 4, 8),
    place("robot-delta", 4, 10),
    place("robot-delta", 6, 7, 90),
    place("robot-palletizer", 6, 9, 90),
    place("robot-cobot", 7, 9, 270),
    place("tower-light", 7, 7),
    place("iot-dashboard", 0, 8, 270),
  ])
}

/** Mix flat parcels and irregular stacks around receiving and the belt exits, leaving the routes clear. */
function staging(): Layer {
  return section("Loose boxes", [
    place("cartons-loose", 1, 4),
    place("cartons-stack", 2, 4, 90),
    place("cartons-tall", 2, 5, 270),
    place("cartons-loose", 4, 5, 180),
    place("cartons-loose", 7, 5, 90),
    place("cartons-loose", 0, 10),
    place("cartons-loose", 3, 10),
    place("cartons-stack", 5, 11),
    place("cartons-loose", 8, 11, 270),
    place("cartons-loose", 9, 11),
    place("cartons-tall", 8, 4, 90),
    place("cartons-stack", 8, 5),
    place("cartons-loose", 8, 7, 90),
    place("cartons-loose", 8, 9),
    place("cartons-loose", 10, 4, 90),
    place("cartons-tall", 11, 5, 90),
    place("cartons-loose", 10, 5),
    place("cartons-stack", 11, 6),
    place("cartons-loose", 11, 9, 270),
    place("cartons-stack", 11, 10, 90),
  ])
}

/** Reserve one slot per route and keep the remaining distant racks stocked with cartons. */
function storage(): Layer {
  const targets: Point[] = AISLES.map(({ path }) => path[path.length - 1])
  const tiles: Tile[] = []
  for (const [row, start, end] of RACK_BANKS) {
    for (let x: number = start; x <= end; x++) {
      const empty: boolean = targets.some((stop) => stop.x === x && stop.y === row + 1)
      tiles.push(place(empty ? "rack-empty" : "rack-loaded", x, row))
    }
    if (end === LAST_COLUMN - 1) tiles.push(place("iot-gateway", LAST_COLUMN, row))
  }
  return section("Storage racks", tiles)
}

/** Place handling robots beside the staging piles and between the shelf banks. */
function fleet(): Layer {
  return section("Warehouse robots", [
    place("agv-tug", 1, 5, 270),
    place("amr-picker", 4, 3, 270),
    place("agv-forklift", 8, 2, 270),
    place("amr-roller", 8, 3, 180),
    place("amr-picker", 10, 2),
    place("amr-shelf", 15, 10, 180),
    place("agv-forklift", 13, 10, 270),
    place("amr-shelf", 17, 6, 180),
    place("amr-picker", 13, 2, 270),
    place("agv-tug", 18, 3, 180),
    place("amr-roller", 18, 7, 180),
    place("amr-picker", 14, 6, 270),
  ])
}

/** Use the editor's brush to build the route markers and orient the carriers at their starting arrows. */
function transport(): Layer[] {
  const arrows: Tile[] = []
  const robots: Tile[] = []
  for (const { path, color } of AISLES) {
    const route: Tile[] = paint(path, "tube-arrow", 0, color)
    const start: Tile = route[0]
    arrows.push(...route)
    robots.push(place("amr-pallet", start.x, start.y, start.rotation))
  }
  return [section("Robot routes", arrows), section("Pallet AMRs", robots)]
}

/** Keep all wall, vehicle and apron placements aligned when joining the yard to the receiving floor. */
function yardLayers(yard: Project): [Layer, Layer, Layer] {
  for (const layer of yard.layers) for (const tile of layer.tiles) tile.y += DOOR_ROW
  const [apron, wall, handling, trucks]: Layer[] = yard.layers
  const delivery: Layer = { ...wall, name: "Receiving bays", tiles: [...wall.tiles, ...handling.tiles] }
  return [apron, delivery, trucks]
}

/** Keep the revised building, production cells and storage independently editable. */
export function smartWarehouseProject(): Project {
  const yard: Project = warehouseProject(CELL_WIDTH)
  const [apron, delivery, trucks] = yardLayers(yard)
  const [routes, carriers] = transport()
  const layers: Layer[] = [
    site(apron),
    enclosure(),
    controlRoom(),
    sorting(),
    staging(),
    processing(),
    delivery,
    trucks,
    routes,
    storage(),
    fleet(),
    carriers,
  ]
  return { ...yard, name: "Smart IoT Warehouse 2", layers }
}
