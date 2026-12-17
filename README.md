# Isometric Tiles

Isometric Tiles is a browser editor for drawing factories, warehouses and outdoor scenes on a grid. Place tiles on layers, rotate them in quarter turns, and save the layout as editable JSON or export it as a PNG, JPEG or WebP image.

![The editor showing Factory Floor with the tile library and layer controls](docs/editor.png)

## Using the editor

Open the project menu by clicking the name at the top left. Choose **New project** to start with an empty layer, or **Open project** to load a JSON file. Select a tile in the library and click the canvas to place it. Press **R** to rotate, **B** to brush and **V** to select. See the [editing guide](docs/editing.md) for layers, routes, image imports and keyboard shortcuts.

| | GitHub Pages | Local installation |
| --- | --- | --- |
| Starting point | A fresh copy of Factory Floor on each visit | The last project opened in this browser |
| Save work | **Download JSON** before switching projects, reloading or closing the tab | Automatic saves in the browser's IndexedDB, plus JSON downloads |
| Project library | One open project per tab | [Projects](docs/projects.png) with folders, previews and copies |

**Download JSON** includes hidden layers and imported images. Use it to move a project between the two versions or back it up before clearing browser data. **Export** saves a picture of the visible layers.

### Examples

On GitHub Pages, click the project name and choose either example. Locally, open **Projects** to find both on first use.

- **Factory Floor** has 113 placements on four layers. Select the equipment layer to move a machine or follow the conveyor line.
- **Smart IoT Warehouse 2** has 470 placements on twelve layers. Press **Play routes** to follow four robots from the receiving bays to the racks. [Layout](docs/smart-iot-warehouse-v2.png) · [Video](docs/smart-iot-warehouse-v2.mp4) · [Project JSON](docs/smart-iot-warehouse-v2.json)

You can also open the [Meadow Park](docs/meadow-park.json) and [Warehouse signals](docs/warehouse-overlays.json) files with **Open project**.

## Local installation

Install Node.js 22 with npm and Python 3.9 or newer. Clone the repository or extract the source archive, then open a terminal in the folder containing `main.py`. Keep `isometric-factory-kit/` in that folder.

On macOS or Linux, run

```sh
./start.sh
```

The launcher installs dependencies when needed, builds the editor and starts a local file server. The first install needs internet access unless the packages are cached.

For a manual installation, run

```sh
npm ci --include=dev
npm run build
python3 main.py
```

On Windows, use `py -3 main.py` for the last command if you use the Python launcher. Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) and press Ctrl+C in the terminal to stop the server. Return with the same browser profile and address to see saved projects. Python serves files locally. The browser stores the project library.

## Hosting on GitHub Pages

In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**. Push to the default branch, or run **Build and deploy Isometric Tiles** from the **Actions** tab on that branch. The deployment job shows the site URL.

The [workflow](.github/workflows/pages.yml) tests pushes and pull requests. Only a successful build of the default branch can deploy. The site uses relative paths and includes the factory images, so it works under a repository path without a Python server.

To preview the Pages version locally after installing dependencies, run

```sh
npm run build:pages
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist-pages
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). The static files in `dist-pages/` are separate from the local build in `dist/`.

## Isometric projection

The two ground axes run at 30° to the horizontal in opposite directions. Vertical edges stay vertical, and parallel lines stay parallel. A tile at the back of the scene has the same scale as one at the front. A square on the ground appears as a diamond with a width-to-height ratio of √3 to 1. This is why a straight row of floor tiles runs diagonally across the screen.

## Tile library

The editor includes 182 tiles, each with four orientations. Expand a group to see its overview and the names you can search for in the asset library.

<details>
<summary>Factory equipment and infrastructure (64)</summary>

![Conveyors, production machines, logistics equipment, floors and walls](isometric-factory-kit/overview.png)

| Category | Tiles |
| --- | --- |
| Conveyors | Straight belt, Roller conveyor, Corner conveyor, T transfer junction, Cross transfer junction, Rotary transfer table, Inclined conveyor, Elevated conveyor, Ball transfer corner, Stop-gate conveyor, Photoeye conveyor, Powered rollers, Twin-chain conveyor, Conveyor diverter, Scissor transfer lift, Loaded conveyor |
| Machines | CNC milling center, CNC lathe, Hydraulic press, Injection molding, Laser cutting table, Through-feed oven, Parts washing tunnel, Vision inspection, Checkweigher, Packaging machine, Label applicator, Industrial robot, Robot workcell, Assembly workbench, Drill press, 3D printer |
| Logistics | Empty pallet, Carton pallet, Shipping crate, Storage rack, Stocked rack, Picking shelves, Forklift, Pallet jack, Autonomous cart, Workshop trolley, Parts bin, Bulk hopper, Steel coil, Bar-stock cart, Industrial drums, Storage container |
| Infrastructure | Concrete floor, Marked aisle, Pedestrian crossing, Equipment bay, Safety fence, Open safety gate, Wall panel, Observation window, Wall corner, Electrical cabinet, Operator console, Air compressor, Storage tank, Dust extraction, Status light, Safety bollards |

</details>

<details>
<summary>Buildings, utilities, workshops and roads (40)</summary>

![Building sections, pipes, workshop equipment, yard vehicles and road tiles](docs/factory-expansion.png)

| Category | Tiles |
| --- | --- |
| Buildings | Loading shutter, Personnel door, Exhaust fan, Steel stairs, Catwalk, Steel column, Guard booth, Service ladder |
| Utilities | Straight pipe, Pipe elbow, Pipe tee, Pipe cross, Handwheel valve, Vent stack, Inline pump, Air chiller |
| Workshop | PPE lockers, Computer desk, Vending machine, First aid station, Canteen table, Tool chest, Sorting bins, Water cooler |
| Yard | Delivery van, Tanker truck, Mobile crane, Road barrier, Traffic cones, Yard lights, Waste skip, Planter |
| Roads | Straight road, Road bend, T-junction, Crossroads, Zebra crossing, Parking bay, Asphalt, Storm drain |

</details>

<details>
<summary>Warehouse and robotics (32)</summary>

![Trucks, loading bays, industrial arms, mobile robots and warehouse electronics](docs/warehouse-tiles.png)

| Category | Tiles |
| --- | --- |
| Trucks & bays | Curtainsider, Reefer truck, Flatbed truck, Container truck, Open dock, Closed dock, Delivery bay, Drive-in bay, Truck bay, Bay extension, Wheel guides, Delivery zone |
| Industrial robots | Cobot, SCARA robot, Delta picker, Palletizer, Gantry robot, Welding robot |
| Logistics robots | Pallet AMR, Empty AMR, Shelf AMR, Roller AMR, AGV forklift, Tow AGV, Picking AMR |
| Warehouse IoT | Edge gateway, IoT dashboard, Server rack, PC workstation |
| Boxes & cartons | Loose boxes, Stacked boxes, Tall stack of boxes |

</details>

<details>
<summary>Flow tubes (6)</summary>

![Six pieces for drawing routes, shown in different colors and orientations](docs/flow-tubes.png)

| Category | Tiles |
| --- | --- |
| Flow tubes | Straight tube, Tube bend, Tube tee, Tube cross, Tube arrow, Tube end |

</details>

<details>
<summary>Outdoor tiles (30)</summary>

![Ground surfaces, trees, garden features, paths and park furniture](docs/outdoor-tiles.png)

| Category | Tiles |
| --- | --- |
| Terrain | Grass, Wildflower meadow, Bare earth, Gravel, Sand, Pond water |
| Trees | Oak tree, Pine tree, Silver birch, Cherry blossom, Autumn maple, Cypress pair |
| Garden | Shrubs, Hedge, Flower bed, Boulders, Cattails, Water lilies |
| Paths | Straight path, Path bend, Path junction, Path crossing, Stepping stones, Footbridge |
| Park | Park bench, Picnic table, Park lantern, Rail fence, Trail sign, Fountain |

</details>

<details>
<summary>IoT overlays (10)</summary>

![Ten signal and sensor markers for annotating equipment](docs/iot-overlays.png)

| Category | Tiles |
| --- | --- |
| IoT overlays | Wi-Fi signal, Send data, Receive data, Radio beacon, Temperature sensor, Proximity sensor, Cloud sync, IoT network, Live telemetry, Sensor alert |

</details>

The original 64 designs are available as [SVG](isometric-factory-kit/svg/) and [PNG](isometric-factory-kit/png/). The other 118 are rendered from [tile models](tools/tiles/) into [PNG files](public/tiles/). Run `npm run generate:tiles` to regenerate the 472 expansion views and `src/expansion.json`.

## Verification

Run the following commands from the repository root. Browser checks use Google Chrome through Playwright. Keep the local server running at the default address for the last three commands. The other browser checks start their own servers.

```sh
sh -n start.sh
npm run typecheck
npm test
npm run build
python3 -m unittest discover -s tests -p 'test_*.py'
npm run build:pages
npm run test:pages
npm run test:media
npm run test:editor
npm run test:projects
npm run test:warehouse
```

## AI disclosure and license

OpenAI Codex generated the project-specific code, tile artwork, examples and documentation under human direction.

The [MIT license](LICENSE) covers the project code, artwork, examples and documentation to the extent the contributors hold rights in them. Third-party libraries, icons and fonts retain their [own licenses](public/THIRD_PARTY_NOTICES.txt).
