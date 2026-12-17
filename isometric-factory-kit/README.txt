MODULAR ISOMETRIC FACTORY KIT
64 distinct designs / four orientations each / editable SVG + transparent PNG

WHAT IS INCLUDED
- svg/: 256 individual SVG views, grouped into four categories.
- png/: the same 256 views as transparent 512 × 512 pixel PNGs.
- overview.png: labeled overview of the 64 base designs at a common scale.
- examples/factory-layout.svg: editable factory assembled from these parts.
- examples/factory-layout.png: the assembled factory on transparent background.
- examples/factory-preview.png: the same factory on an off-white background.
- examples/factory-layout.json: reusable grid placements for the example.
- examples/connections-checked.json: actual connection checks for its conveyor line.
- manifest.json: canvas size, anchors, projection, and ports for every orientation.

QUICK START
1. Choose either the SVG folder (editable vectors) or PNG folder (ready-made images).
2. Place a floor-plain tile and duplicate it to build the factory floor.
3. Place equipment on top at the same image size and canvas position as its floor tile.
4. Connect conveyors by duplicating their positions along the two floor-grid axes.
5. Use a supplied orientation file to turn equipment. Keep all parts at one scale.

THE SHARED GRID
All individual files use a 512 × 512 canvas. The local ground center is at pixel
(256, 352). One world unit measures 200 projected pixels. Both floor axes have
equal length and a 30-degree angle to the horizontal: true isometric projection.

To place the next one-unit tile at the original image size:
  Along world X: move right 173.205081 px and down 100 px.
  Along world Y: move left  173.205081 px and down 100 px.
Negative X or Y uses the opposite movement. Fractional positions are supported.
If you resize every image to 50%, also halve these offsets.

Keep the original square canvas / SVG viewBox when placing images. Do not crop
or scale each object independently: equipment is intentionally drawn at a common
scale, and taller or larger items occupy more of the canvas. If your editor crops
an SVG to its visible bounds, use the transparent PNGs for easier alignment or use
the ground-anchor coordinates from the manifest when positioning the SVG artwork.

ORIENTATIONS
--r000, --r090, --r180, and --r270 indicate quarter turns around the vertical
world axis. The camera and lighting remain fixed. Use these files instead of
rotating or mirroring the flat image on the page. Symmetric pieces may look alike
in multiple orientations. There are 64 designs, not 256 different equipment types.

CONVEYOR CONNECTIONS
Standard belt width: 0.36 units. Standard belt surface: 0.32 units above ground.
Ports sit at the center of each connected tile edge. Inline inspection, washing,
heating, weighing, labeling, and packaging machines use the same belt standard.
The inclined conveyor connects a 0.32-unit belt to a 0.64-unit elevated belt.
The elevated conveyor and scissor transfer lift use the 0.64-unit level.

To connect parts, match their port positions, surface height, and width, with the
outward port directions pointing toward each other. For every orientation, the
manifest provides these coordinates in world units. The supplied factory example
contains a continuous conveyor line with fourteen verified matching joins.

STYLE & EDITING
Low-poly planar geometry with consistent steel gray, teal, charcoal, and safety
amber materials. Transparent individual backgrounds. SVG artwork contains native
editable polygons with no embedded bitmaps, fonts, scripts, or external resources.
Colors can be changed in a vector editor. PNGs preserve transparent margins.
All designs were created for this request.

SCOPE
This is an illustrative modular factory kit. Dimensions and equipment internals
are stylized, not manufacturer CAD dimensions. The example demonstrates visual
assembly rather than an engineering floor plan. Imports into specific design
applications have not been tested.

DESIGN INDEX


CONVEYORS & TRANSFERS
  belt-straight-x — Straight belt
  roller-straight-x — Roller conveyor
  belt-corner — Corner conveyor
  belt-tee — T transfer junction
  belt-cross — Cross transfer junction
  belt-turntable — Rotary transfer table
  belt-incline-x — Inclined conveyor
  belt-elevated-x — Elevated conveyor
  conveyor-ball-corner — Ball transfer corner
  conveyor-stop-gate — Stop-gate conveyor
  conveyor-photoeye — Photoeye conveyor
  conveyor-powered-roller — Powered rollers
  conveyor-chain — Twin-chain conveyor
  conveyor-diverter — Conveyor diverter
  conveyor-scissor-lift — Scissor transfer lift
  conveyor-loaded-belt — Loaded conveyor

PRODUCTION EQUIPMENT
  cnc-mill — CNC milling center
  cnc-lathe — CNC lathe
  hydraulic-press — Hydraulic press
  injection-molder — Injection molding
  laser-cutter — Laser cutting table
  industrial-oven — Through-feed oven
  washing-tunnel — Parts washing tunnel
  inspection-station — Vision inspection
  weighing-station — Checkweigher
  packaging-machine — Packaging machine
  labeling-machine — Label applicator
  robot-arm — Industrial robot
  robot-cell — Robot workcell
  assembly-workbench — Assembly workbench
  drill-press — Drill press
  3d-printer — 3D printer

MATERIALS & LOGISTICS
  pallet-empty — Empty pallet
  pallet-cartons — Carton pallet
  pallet-crate — Shipping crate
  rack-empty — Storage rack
  rack-loaded — Stocked rack
  parts-shelf — Picking shelves
  forklift — Forklift
  pallet-jack — Pallet jack
  agv-cart — Autonomous cart
  workshop-trolley — Workshop trolley
  parts-bin — Parts bin
  bulk-hopper — Bulk hopper
  steel-coil — Steel coil
  material-cart — Bar-stock cart
  barrel-pallet — Industrial drums
  shipping-container — Storage container

FACTORY INFRASTRUCTURE
  floor-plain — Concrete floor
  floor-lane — Marked aisle
  floor-crossing — Pedestrian crossing
  floor-hazard — Equipment bay
  safety-fence — Safety fence
  safety-gate — Open safety gate
  solid-wall — Wall panel
  window-wall — Observation window
  corner-wall — Wall corner
  electrical-cabinet — Electrical cabinet
  control-console — Operator console
  air-compressor — Air compressor
  storage-tank — Storage tank
  extraction-unit — Dust extraction
  tower-light — Status light
  safety-bollards — Safety bollards
