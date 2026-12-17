# Editing a scene

[Back to Isometric Tiles](../README.md)

## Projects and layers

Click the project name to create, open, rename or download a project. On GitHub Pages, download a JSON file before leaving the project. On a local installation, **Projects** opens the [project library](projects.png).

- In the local library, search by name, open a project in a new tab or move it into a folder. Removing a folder returns its projects to **Unfiled**. To delete a project, first switch to a different one.
- When two tabs edit the same saved project, the first save wins. Use **Save as copy** to keep conflicting edits in a separate project.
- Add a layer with **+**. The first layer in the list appears in front. Drag a row or use **Layer options** to reorder it. The eye hides a layer and the lock prevents picking or painting on it.
- Select a design in the library or pick a placed tile. Right-click to stamp a copy, or right-drag to draw a continuous path. Undo removes the whole stroke.
- Each layer can hold one copy of a particular design, rotation and color in a cell. Different designs or variants can share a cell. The editor draws ground tiles from back to front. Put props on a higher layer to keep them above the ground.
- To draw a connected path, start with **Straight belt**, **Straight road**, **Straight path**, **Straight pipe**, **Straight tube** or **Tube arrow**. The brush chooses connecting pieces as you turn or cross the path.

## Keyboard and mouse

Use Ctrl for ⌘ and Alt for ⌥ on Windows and Linux.

| Shortcut | Action |
| --- | --- |
| V / H | Select / pan |
| T / B / E | Stamp / brush / erase |
| ⌥ + click in Select | Pick within the active layer |
| Arrow keys | Move along the ground axes |
| R / ⇧ R | Rotate clockwise / counterclockwise |
| ⌘ ← / ⌘ → | Move backward / forward by one place |
| ⌘ ⇧ ← / ⌘ ⇧ → | Send to back / bring to front within the current layer |
| ⌘ D / Delete | Duplicate / delete the selected tile |
| ⌘ Z / ⌘ ⇧ Z | Undo / redo |
| ⌘ S | Download an editable project, including imported images |
| G / Escape | Toggle grid / clear selection and return to Select |
| / or ? | Focus asset search or open shortcut help |

Scroll to zoom around the pointer. Pan with Space and a left drag, or drag with the middle button. **Fit to view** frames the visible scene.

## Loading docks

In the local project menu, **Load warehouse example** opens a separate [65-tile delivery yard](warehouse-yard.png). Match a truck's rotation to a dock and place the truck one cell ahead. At 0°, 90°, 180° and 270°, use +Y, −X, −Y and +X respectively. Each truck spans about two cells. Keep the nearer object on the higher layer.

## Robot routes

In **Smart IoT Warehouse 2**, open **Robot routes**. Choose **Tube arrow** and a color. Draw a continuous route of at least two cells starting under a **Pallet AMR**. End one cell before a **Storage rack** and point the last arrow at the rack. Use one color per route. A gap, branch, reversed arrow or hidden route, robot or rack layer breaks the preview.

Press **Play routes**, **Pause routes** or **Reset routes** below the canvas. The robots unload and return empty. Editing ends the preview. Saved files and exported images use the starting positions. Trucks, conveyors and fixed robot arms stay still. The [IoT overlays](warehouse-overlays.png) are static illustrations.

## Images and scale

**Settings** controls the full width of a ground diamond at 100% zoom, initially 128 px. The allowed range is 16–2,048 px. Changing it rescales all placements together. New projects inherit the current width.

**Import tiles** accepts PNG, JPEG, WebP and SVG files up to 4,096 pixels on each side. Each import is stored as a single PNG view. The editor scales its visible width to one ground diamond, preserves aspect ratio and aligns the bottom center to the front of the cell. Transparent margins are excluded. Opaque white areas remain part of the artwork.

**Export** crops to the visible artwork across the whole project, including off-screen tiles. PNG and WebP support transparency. JPEG uses a white background. Grid lines and selection controls stay out of the image. Choose a smaller export scale if the output exceeds 16,384 pixels per side or 64 million pixels total.
