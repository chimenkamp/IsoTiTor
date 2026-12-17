import { useState, type CSSProperties, type ReactElement } from "react"
import {
  ArrowDown,
  ArrowUp,
  Box,
  BrickWall,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  GripVertical,
  Layers2,
  LockKeyhole,
  LockKeyholeOpen,
  Pencil,
  Plus,
  Trash2,
  Grid2X2,
  Waypoints,
  X,
  type LucideIcon,
} from "lucide-react"
import { IconButton, Menu } from "./controls"
import { useEditor, type Editor } from "./editor"
import type { Layer } from "./types"

const SYMBOLS: Map<string, LucideIcon> = new Map([
  ["Equipment", Box],
  ["Conveyors", Waypoints],
  ["Walls", BrickWall],
  ["Floor", Grid2X2],
])
const DRAG_TYPE: string = "application/x-isometric-tiles-layer"

/** Offer keyboard-accessible alternatives to layer dragging. */
function LayerOptions(): ReactElement {
  const { project, layer, setDialog, moveLayer, addLayer }: Editor = useEditor()
  return (
    <Menu label="Layer options" trigger={<Ellipsis />}>
      <button onClick={() => setDialog("rename-layer")}>
        <Pencil />
        Rename layer
      </button>
      <button onClick={() => addLayer(true)}>
        <Copy />
        Duplicate layer
      </button>
      <button disabled={project.layers.at(-1) === layer} onClick={() => moveLayer(layer.id, "forward")}>
        <ArrowUp />
        Move layer up
      </button>
      <button disabled={project.layers[0] === layer} onClick={() => moveLayer(layer.id, "backward")}>
        <ArrowDown />
        Move layer down
      </button>
      <hr />
      <button className="danger" disabled={project.layers.length === 1} onClick={() => setDialog("delete-layer")}>
        <Trash2 />
        Delete layer
      </button>
    </Menu>
  )
}

/** Keep visibility and locking independent of the selected layer. */
function LayerRow({ item }: { item: Layer }): ReactElement {
  const { layer, select, moveLayer, project, updateLayer, setDialog }: Editor = useEditor()
  const [over, setOver] = useState<boolean>(false)
  const Symbol: LucideIcon = SYMBOLS.get(item.name) ?? Layers2
  return (
    <div
      className={"layer" + (layer === item ? " active" : "") + (over ? " over" : "") + (!item.visible ? " muted" : "")}
      draggable
      onDragStart={(event) => event.dataTransfer.setData(DRAG_TYPE, item.id)}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        moveLayer(event.dataTransfer.getData(DRAG_TYPE), project.layers.indexOf(item))
      }}
    >
      <GripVertical className="handle" />
      <button
        className="layer-name"
        title={item.name}
        aria-pressed={layer === item}
        onClick={() => select(item.id)}
        onDoubleClick={() => setDialog("rename-layer")}
      >
        <Symbol />
        <span>{item.name}</span>
        <small>{item.tiles.length}</small>
      </button>
      <IconButton
        label={(item.locked ? "Unlock " : "Lock ") + item.name}
        icon={item.locked ? LockKeyhole : LockKeyholeOpen}
        action={() => updateLayer(item.id, { locked: !item.locked })}
      />
      <IconButton
        label={(item.visible ? "Hide " : "Show ") + item.name}
        icon={item.visible ? Eye : EyeOff}
        action={() => updateLayer(item.id, { visible: !item.visible })}
      />
    </div>
  )
}

/** Commit one opacity change per slider gesture while previewing every value. */
function Opacity(): ReactElement {
  const { layer, updateLayer, draftOpacity, setDraftOpacity }: Editor = useEditor()
  const value: number = Math.round((draftOpacity ?? layer.opacity) * 100)
  /** Keep pointer events transient and commit keyboard changes immediately. */
  function apply(opacity: number): void {
    setDraftOpacity(null)
    if (opacity !== layer.opacity) updateLayer(layer.id, { opacity })
  }

  const style: CSSProperties = {
    background: "linear-gradient(to right,var(--accent) " + value + "%,var(--line-bright) " + value + "%)",
  }
  return (
    <label className="opacity">
      Opacity
      <input
        type="range"
        min="0"
        max="100"
        step="1"
        value={value}
        aria-label="Opacity"
        style={style}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          setDraftOpacity(layer.opacity)
        }}
        onPointerUp={(event) => apply(Number(event.currentTarget.value) / 100)}
        onPointerCancel={() => setDraftOpacity(null)}
        onChange={(event) => {
          const opacity: number = Number(event.target.value) / 100
          if (draftOpacity === null) apply(opacity)
          else setDraftOpacity(opacity)
        }}
      />
      <span>{value}%</span>
    </label>
  )
}

/** Display topmost layers first while preserving bottom-to-top model order. */
export function Layers(): ReactElement {
  const { project, addLayer, setPanel }: Editor = useEditor()
  return (
    <section className="layers">
      <div className="heading">
        <h2>Layers</h2>
        <IconButton className="push" label="Add layer" icon={Plus} action={() => addLayer()} />
        <LayerOptions />
        <IconButton className="mobile" label="Close inspector" icon={X} action={() => setPanel(null)} />
      </div>
      <div className="layer-list">
        {[...project.layers].reverse().map((item) => (
          <LayerRow key={item.id} item={item} />
        ))}
      </div>
      <Opacity />
    </section>
  )
}
