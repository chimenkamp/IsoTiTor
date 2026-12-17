import { mkdirSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { encode } from "fast-png"
import manifest from "../../isometric-factory-kit/manifest.json"
import { buildings } from "./buildings"
import { cartons } from "./cartons"
import { docks } from "./docks"
import { garden } from "./garden"
import { iot } from "./iot"
import { mobile } from "./mobile"
import type { Model } from "./model"
import { overlays } from "./overlays"
import { park } from "./park"
import { paths } from "./paths"
import { render } from "./render"
import { roads } from "./roads"
import { robots } from "./robots"
import { stands } from "./stands"
import { terrain } from "./terrain"
import { trees } from "./trees"
import { trucks } from "./trucks"
import { tubes } from "./tubes"
import { utilities } from "./utilities"
import { workshop } from "./workshop"
import { yard } from "./yard"

type Design = Model | (typeof overlays)[number]
type Listing = Pick<Design, "id" | "title"> & { category: string }
const GROUPS: Record<string, Design[]> = {
  buildings,
  utilities,
  workshop,
  yard,
  roads,
  tubes,
  freight: [...trucks, ...docks, ...stands],
  robots,
  mobile,
  iot,
  cartons,
  terrain,
  trees,
  garden,
  paths,
  park,
  overlays,
}
const ROOT: string = resolve(import.meta.dirname, "../..")
const OUTPUT: string = resolve(ROOT, "public/tiles")
const [WIDTH, HEIGHT]: number[] = manifest.canvas_px
const ANGLES: number[] = manifest.assets[0].orientations.map((view) => view.degrees)

/**
 * Store the native orientations of a 3D model or a screen-facing overlay.
 *
 * @param model Tile design to render.
 * @returns Nothing.
 */
function writeModel(model: Design): void {
  for (const degrees of ANGLES) {
    const data: Uint8Array = "parts" in model ? render(model.parts, degrees) : model.render(degrees)
    const png: Uint8Array = encode({ width: WIDTH, height: HEIGHT, channels: 4, data })
    const rotation: string = String(degrees).padStart(3, "0")
    writeFileSync(resolve(OUTPUT, model.id + "--r" + rotation + ".png"), png)
  }
}

/** Publish a small catalog so the browser never needs the modeling code. */
function generate(): void {
  mkdirSync(OUTPUT, { recursive: true })
  const entries: Listing[] = []
  for (const [category, models] of Object.entries(GROUPS)) {
    for (const model of models) {
      writeModel(model)
      entries.push({ id: model.id, title: model.title, category })
    }
  }
  writeFileSync(resolve(ROOT, "src/expansion.json"), JSON.stringify(entries, null, 2) + "\n")
  console.log(`Rendered ${entries.length} designs, ${entries.length * ANGLES.length} PNG files.`)
}

generate()
