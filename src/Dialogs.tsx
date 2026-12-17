import { useEffect, useRef, useState, type FormEvent, type ReactElement } from "react"
import { Download, X } from "lucide-react"
import { ASSET_ROOT } from "./deployment"
import { IconButton } from "./controls"
import { useEditor, type Editor, type Dialog } from "./editor"
import { exportBounds, exportImage, type ImageFormat } from "./export"
import { MAX_WIDTH, MIN_WIDTH } from "./project"
import { DRAFT_TITLES, ProjectForm, type Draft } from "./ProjectForm"
import { Projects, type ProjectActions } from "./Projects"
import { download } from "./storage"
import type { Rect } from "./types"

const TITLES: Record<NonNullable<Dialog>, string> = {
  importing: "Importing tiles…",
  settings: "Settings",
  export: "Export image",
  shortcuts: "Keyboard shortcuts",
  rename: "Rename project",
  "rename-layer": "Rename layer",
  "delete-layer": "Delete layer?",
  projects: "Projects",
  draft: "New project",
}
const SHORTCUTS: [string, string][] = [
  ["Select / pan", "V / H"],
  ["Place / brush / erase", "T / B / E"],
  ["Draw with selected tile", "Right-click or right-drag"],
  ["Pan temporarily", "⌘ or Space + left-drag"],
  ["Pick in active layer", "⌥ + click"],
  ["Rotate right / left", "R / ⇧ R"],
  ["Move one cell", "Arrow keys"],
  ["Send backward / forward", "⌘ ← / →"],
  ["Send to back / front", "⌘ ⇧ ← / →"],
  ["Duplicate / delete", "⌘ D / Delete"],
  ["Undo / redo", "⌘ Z / ⌘ ⇧ Z"],
  ["Save project file", "⌘ S"],
  ["Show grid", "G"],
  ["Search assets", "/"],
  ["Deselect", "Esc"],
]
const SCALES: number[] = [0.125, 0.25, 0.5, 1, 2, 3, 4]

/** Show supported commands without stealing canvas gestures. */
function Shortcuts(): ReactElement {
  return (
    <div className="shortcuts">
      {SHORTCUTS.map(([action, key]) => (
        <div key={action}>
          {action}
          <kbd>{key}</kbd>
        </div>
      ))}
      <p>Use Ctrl for ⌘ and Alt for ⌥ on Windows and Linux.</p>
    </div>
  )
}

/** Resize all grid steps and imported footprints together. */
function Settings(): ReactElement {
  const { project, layer, selected, commit, setDialog }: Editor = useEditor()
  const [size, setSize] = useState<string>(String(project.tileSize))
  /** Apply a validated integer width. */
  function apply(event: FormEvent): void {
    event.preventDefault()
    if (Number(size) !== project.tileSize) commit({ ...project, tileSize: Number(size) }, layer.id, selected?.id)
    setDialog(null)
  }
  return (
    <form onSubmit={apply}>
      <label>
        Default tile size
        <span className="field">
          <input
            autoFocus
            required
            aria-label="Default tile size"
            type="number"
            step="1"
            min={MIN_WIDTH}
            max={MAX_WIDTH}
            value={size}
            onChange={(event) => setSize(event.target.value)}
          />
          px
        </span>
      </label>
      <p>
        Width of one ground diamond at 100% zoom. Changes scale the whole project. Imported artwork fits one tile wide
        and keeps its proportions.
      </p>
      <a href={ASSET_ROOT + "THIRD_PARTY_NOTICES.txt"} target="_blank" rel="noopener noreferrer">
        Third-party notices
      </a>
      <button className="primary">Apply</button>
    </form>
  )
}

/** Rename the current project or layer without accepting blank labels. */
function Rename(): ReactElement {
  const { project, layer, dialog, selected, commit, updateLayer, setDialog }: Editor = useEditor()
  const projectName: boolean = dialog === "rename"
  const [name, setName] = useState<string>(projectName ? project.name : layer.name)
  /** Commit the edited title. */
  function save(event: FormEvent): void {
    event.preventDefault()
    if (!name.trim()) return
    if (projectName) commit({ ...project, name: name.trim() }, layer.id, selected?.id)
    else updateLayer(layer.id, { name: name.trim() })
    setDialog(null)
  }
  return (
    <form onSubmit={save}>
      <label>
        Name
        <input className="field" autoFocus required value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <button className="primary" disabled={!name.trim()}>
        Rename
      </button>
    </form>
  )
}

/** Compute pixel dimensions or display the reason export is unavailable. */
function dimensions(editor: Editor, scale: number): string {
  if (!editor.project.layers.some((layer) => layer.visible && layer.opacity && layer.tiles.length)) return ""
  const { width, height }: Rect = exportBounds(editor.project, editor.media, scale)
  return width + " × " + height + " px"
}

/** Download only the visible composition at the requested resolution. */
function ExportForm(): ReactElement {
  const editor: Editor = useEditor()
  const [format, setFormat] = useState<ImageFormat>("png")
  const [scale, setScale] = useState<number>(1)
  const [transparent, setTransparent] = useState<boolean>(true)
  const [busy, setBusy] = useState<boolean>(false)
  const [error, setError] = useState<string>("")
  const size: string = dimensions(editor, scale)

  /** Report browser encoder and canvas limit failures in the open form. */
  async function save(event: FormEvent): Promise<void> {
    event.preventDefault()
    setBusy(true)
    try {
      const file: Blob = await exportImage(editor.project, editor.media, format, scale, transparent)
      download(file, editor.project.name + "." + format)
      editor.setDialog(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Export failed.")
      setBusy(false)
    }
  }

  return (
    <form onSubmit={save}>
      <label>
        Format
        <select value={format} onChange={(event) => setFormat(event.target.value as ImageFormat)}>
          <option value="png">PNG</option>
          <option value="jpeg">JPEG</option>
          <option value="webp">WebP</option>
        </select>
      </label>
      <label>
        Scale
        <select value={scale} onChange={(event) => setScale(Number(event.target.value))}>
          {SCALES.map((value) => (
            <option key={value} value={value}>
              {value}×
            </option>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={format !== "jpeg" && transparent}
          disabled={format === "jpeg"}
          onChange={(event) => setTransparent(event.target.checked)}
        />
        Transparent background
      </label>
      <p>{size ? "Visible layers · " + size : "Add a visible tile to export an image."}</p>
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={!size || busy}>
        <Download />
        {busy ? "Exporting…" : "Export image"}
      </button>
    </form>
  )
}

/** Confirm the removal of one layer from the open project. */
function DeleteLayer(): ReactElement {
  const { layer, removeLayer, setDialog }: Editor = useEditor()
  return (
    <>
      <p>
        Remove “{layer.name}” and its {layer.tiles.length} tiles?
      </p>
      <div className="confirm">
        <button className="outlined" onClick={() => setDialog(null)}>
          Cancel
        </button>
        <button
          className="primary"
          onClick={() => {
            removeLayer()
            setDialog(null)
          }}
        >
          Delete layer
        </button>
      </div>
    </>
  )
}

/** Use the native focus trap and Escape behavior for all modal interactions. */
export function Dialogs({ draft, ...actions }: ProjectActions & { draft?: Draft }): ReactElement | null {
  const { dialog, setDialog }: Editor = useEditor()
  const element = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (dialog && !element.current?.open) element.current?.showModal()
  }, [dialog])
  if (!dialog) return null
  if (dialog === "importing")
    return (
      <dialog ref={element} onCancel={(event) => event.preventDefault()} aria-busy="true">
        <h2>{TITLES[dialog]}</h2>
      </dialog>
    )
  return (
    <dialog
      ref={element}
      className={dialog === "projects" ? "project-browser" : ""}
      onCancel={() => setDialog(null)}
      aria-labelledby="modal-heading"
    >
      <div className="heading">
        <h2 id="modal-heading">{draft ? DRAFT_TITLES[draft.kind] : TITLES[dialog]}</h2>
        <IconButton className="push" label="Close" icon={X} action={() => setDialog(null)} />
      </div>
      {dialog === "projects" ? (
        <Projects {...actions} />
      ) : draft ? (
        <ProjectForm draft={draft} />
      ) : dialog === "shortcuts" ? (
        <Shortcuts />
      ) : dialog === "export" ? (
        <ExportForm />
      ) : dialog === "settings" ? (
        <Settings />
      ) : dialog === "rename" || dialog === "rename-layer" ? (
        <Rename />
      ) : (
        <DeleteLayer />
      )}
    </dialog>
  )
}
