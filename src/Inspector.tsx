import { useState, type ReactElement } from "react"
import {
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Copy,
  MousePointer2,
  RotateCcw,
  RotateCw,
  Trash2,
} from "lucide-react"
import { IconButton, Preview } from "./controls"
import { useEditor, type Editor } from "./editor"
import { Layers } from "./Layers"
import { RouteMonitor, type Playback } from "./Playback"
import { CATEGORIES } from "./project"
import { DEFAULT_TUBE_COLOR, TUBE_COLORS } from "./tubes"
import type { Asset, Tile, TubeColor } from "./types"
import "./tubes.css"

const SWATCHES: TubeColor[] = Object.keys(TUBE_COLORS) as TubeColor[]
const LORRIES: Set<string> = new Set(["lkw-reefer", "lkw-curtainsider", "lkw-container", "lkw-flatbed"])

/** Explain the offset between a truck's placement point and the edge of its bed. */
function placementHint(asset: Asset): string {
  if (asset.category === "overlays")
    return "On a layer above the equipment, click its grid cell. Press R to shift the marker around the same point."
  if (asset.id === "amr-pallet" || asset.id === "tube-arrow")
    return "Draw tube arrows from a Pallet AMR to the cell facing an empty rack to enable route playback."
  if (LORRIES.has(asset.id))
    return "To unload, match the dock rotation and place this truck one cell in front of the dock. Allow two cells for its length."
  if (asset.id === "dock-open" || asset.id === "dock-closed")
    return "Use this dock in place of a wall panel. Place a truck one cell ahead at the same rotation."
  if (asset.id === "delivery-bay" || asset.id === "drive-in-bay")
    return "Place this ground-level opening in a warehouse wall. Press R to rotate it."
  return "Click to place one tile. Drag with the right mouse button to draw a path."
}

/** Recolor a selected placement or set the brush for future strokes. */
function TubePalette({ tile, color }: { tile?: Tile; color: TubeColor }): ReactElement {
  const { setTubeColor, updateTile }: Editor = useEditor()

  /** Skip unchanged swatches so undo always returns to a different color. */
  function choose(next: TubeColor): void {
    if (next === color) return
    if (tile) updateTile({ tubeColor: next })
    else setTubeColor(next)
  }

  return (
    <div className="tube-palette" role="group" aria-label="Tube color">
      <div>
        Tube color <span>{color}</span>
      </div>
      {SWATCHES.map((name) => {
        const label: string = name[0].toUpperCase() + name.slice(1) + " tube"
        return (
          <button
            type="button"
            key={name}
            title={label}
            aria-label={label}
            aria-pressed={name === color}
            style={{ backgroundColor: "rgb(" + TUBE_COLORS[name].join(",") + ")" }}
            onClick={() => choose(name)}
          >
            {name === color && <Check />}
          </button>
        )
      })}
    </div>
  )
}

/** Allow signed grid coordinates and commit validated edits on blur. */
function Coordinate({ axis, tile }: { axis: "x" | "y"; tile: Tile }): ReactElement {
  const { updateTile }: Editor = useEditor()
  const [draft, setDraft] = useState<string | null>(null)

  /** Preserve the previous value for incomplete or invalid input. */
  function commit(): void {
    const value: number = Number(draft)
    if (draft && Number.isSafeInteger(value) && tile[axis] !== value) updateTile({ [axis]: value })
    setDraft(null)
  }

  return (
    <label className="field">
      {axis.toUpperCase()}
      <input
        aria-label={"Grid " + axis.toUpperCase()}
        type="number"
        step="1"
        value={draft ?? tile[axis]}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur()
          if (event.key === "Escape") setDraft(null)
        }}
      />
    </label>
  )
}

/** Show the rotation supported by the selected design. */
function Rotation({ asset, rotation }: { asset: Asset; rotation: number }): ReactElement {
  const { rotate }: Editor = useEditor()
  const single: boolean = asset.orientations.length === 1
  return (
    <div className="property">
      <span>Rotation</span>
      <div className="segments">
        <IconButton label="Rotate left" shortcut="⇧ R" disabled={single} icon={RotateCcw} action={() => rotate(-1)} />
        <output>{rotation}°</output>
        <IconButton label="Rotate right" shortcut="R" disabled={single} icon={RotateCw} action={() => rotate(1)} />
      </div>
    </div>
  )
}

/** Expose all four stack operations with the corresponding keyboard shortcuts. */
function Order({ tile }: { tile: Tile }): ReactElement {
  const { layer, moveTile }: Editor = useEditor()
  const front: boolean = layer.tiles.at(-1) === tile
  const back: boolean = layer.tiles[0] === tile
  return (
    <div className="property">
      <span>Order</span>
      <div className="segments">
        <IconButton
          icon={ArrowDownToLine}
          label="Send to back"
          shortcut="⌘ ⇧ ←"
          disabled={back}
          action={() => moveTile("back")}
        />
        <IconButton
          icon={ArrowDown}
          label="Send backward"
          shortcut="⌘ ←"
          disabled={back}
          action={() => moveTile("backward")}
        />
        <IconButton
          icon={ArrowUp}
          label="Bring forward"
          shortcut="⌘ →"
          disabled={front}
          action={() => moveTile("forward")}
        />
        <IconButton
          icon={ArrowUpToLine}
          label="Bring to front"
          shortcut="⌘ ⇧ →"
          disabled={front}
          action={() => moveTile("front")}
        />
      </div>
    </div>
  )
}

/** Inspect the active stamp or edit an existing placement. */
function Properties(): ReactElement {
  const editor: Editor = useEditor()
  const tile: Tile | undefined = editor.placing ? undefined : editor.selected
  const asset: Asset = tile ? editor.subject : editor.brush
  const rotation: number = tile?.rotation ?? editor.angle
  const color: TubeColor = tile ? (tile.tubeColor ?? DEFAULT_TUBE_COLOR) : editor.tubeColor
  return (
    <section className="properties">
      <div className="heading">
        <h2>{editor.placing ? "Brush settings" : "Tile properties"}</h2>
      </div>
      {!tile && !editor.placing ? (
        <div className="empty">
          <MousePointer2 />
          Select a tile on the canvas
        </div>
      ) : (
        <>
          <div className="identity">
            <div>
              <Preview id={asset.id} rotation={rotation} tubeColor={asset.category === "tubes" ? color : undefined} />
            </div>
            <div>
              <strong>{asset.title}</strong>
              <span>{CATEGORIES[asset.category]}</span>
            </div>
          </div>
          {asset.category === "tubes" && <TubePalette tile={tile} color={color} />}
          {tile && (
            <div className="property">
              <span>Position</span>
              <div className="coords-edit">
                <Coordinate axis="x" tile={tile} />
                <Coordinate axis="y" tile={tile} />
              </div>
            </div>
          )}
          <Rotation asset={asset} rotation={rotation} />
          {tile && (
            <>
              <Order tile={tile} />
              <div className="tile-actions">
                <button className="outlined" onClick={editor.duplicate} title="Duplicate  ·  ⌘ D">
                  <Copy />
                  Duplicate
                </button>
                <IconButton label="Delete tile" icon={Trash2} className="delete" action={editor.removeTile} />
              </div>
            </>
          )}
          {editor.placing && <p>{placementHint(asset)}</p>}
        </>
      )}
    </section>
  )
}

/** Keep layer controls and the tile inspector together on narrow screens. */
export function Inspector({ player }: { player: Playback }): ReactElement {
  const { panel, selected, placing }: Editor = useEditor()
  return (
    <aside className={"inspector sidebar" + (panel === "inspector" ? " open" : "")} aria-label="Inspector">
      <Layers />
      {player.trips.length > 0 && !selected && !placing ? <RouteMonitor player={player} /> : <Properties />}
    </aside>
  )
}
