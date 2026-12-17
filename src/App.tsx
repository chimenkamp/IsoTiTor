import type { ReactElement } from "react"
import {
  Box,
  Boxes,
  CircleCheck,
  CircleAlert,
  LoaderCircle,
  Download,
  FileJson,
  Keyboard,
  Layers,
  Redo2,
  Settings,
  Undo2,
} from "lucide-react"
import { Board } from "./Board"
import { APP_NAME, ASSET_ROOT, IS_PAGES } from "./deployment"
import { usePlayback, type Playback } from "./Playback"
import { IconButton } from "./controls"
import { ProjectMenu } from "./ProjectMenu"
import { Context, useWorkspace, useEditor, type Editor } from "./editor"
import { Inspector } from "./Inspector"
import { Library } from "./Library"
import type { Workspace } from "./session"
import { useShortcuts } from "./shortcuts"

/** Show how this build keeps the current project. */
function SaveIndicator(): ReactElement {
  const { status, downloadJSON, unsaved }: Editor = useEditor()
  if (IS_PAGES) {
    return (
      <>
        <span className="status">{unsaved ? "Unsaved changes" : "No autosave"}</span>
        <button className="outlined save-json" onClick={downloadJSON} aria-label="Download JSON" title="Download JSON">
          <FileJson />
          <span>Download JSON</span>
        </button>
      </>
    )
  }
  const failed: boolean = status !== "Saved" && status !== "Saving"
  return (
    <span className={"status" + (failed ? " warning" : "")} title={failed ? status : "Saved in this browser"}>
      {failed ? <CircleAlert /> : status === "Saving" ? <LoaderCircle /> : <CircleCheck />}
      {status === "Saved" ? "Saved locally" : status}
    </span>
  )
}

/** Place global file operations and history above the editing surface. */
function Header(): ReactElement {
  const { setDialog, step, canUndo, canRedo }: Editor = useEditor()
  return (
    <header>
      <div className="brand">
        <img src={ASSET_ROOT + "mark.svg"} alt="" />
        <span>{APP_NAME}</span>
      </div>
      <span className="separator" />
      <ProjectMenu />
      <SaveIndicator />
      <IconButton
        label="Undo"
        className="push"
        disabled={!canUndo}
        icon={Undo2}
        action={() => step("undo")}
        shortcut="⌘ Z"
      />
      <IconButton label="Redo" disabled={!canRedo} icon={Redo2} action={() => step("redo")} shortcut="⌘ ⇧ Z" />
      <span className="separator history-end" />
      <IconButton label="Settings" icon={Settings} action={() => setDialog("settings")} />
      <button className="primary export" aria-label="Export" onClick={() => setDialog("export")}>
        <Download />
        <span>Export</span>
      </button>
    </header>
  )
}

/** Keep project counts, the fast drawing gesture and keyboard reference in view. */
function Footer(): ReactElement {
  const { project, panel, setPanel, setDialog }: Editor = useEditor()
  const count: number = project.layers.reduce((n, layer) => n + layer.tiles.length, 0)
  return (
    <footer>
      <div className="stats">
        <Box />
        {count} {count === 1 ? "tile" : "tiles"}
        <span className="separator" />
        <Layers />
        {project.layers.length} {project.layers.length === 1 ? "layer" : "layers"}
      </div>
      <button className="mobile" onClick={() => setPanel(panel === "library" ? null : "library")}>
        <Boxes />
        Library
      </button>
      <div className="tip">
        <kbd>⌘</kbd> + left-drag to pan <span className="separator" /> Right-drag to draw
      </div>
      <button className="shortcuts-link" onClick={() => setDialog("shortcuts")}>
        <Keyboard />
        Shortcuts
      </button>
      <button className="mobile" onClick={() => setPanel(panel === "inspector" ? null : "inspector")}>
        <Layers />
        Layers
      </button>
    </footer>
  )
}

/** Provide one editor workspace to the canvas, side panels and file dialogs. */
export function App({ workspace }: { workspace: Workspace }): ReactElement {
  const editor: Editor = useWorkspace(workspace)
  const player: Playback = usePlayback(editor)
  useShortcuts(editor)
  return (
    <Context.Provider value={editor}>
      <Header />
      <div className="workspace">
        {editor.panel && (
          <button className="mobile scrim" aria-label="Dismiss panel" onClick={() => editor.setPanel(null)} />
        )}
        <Library />
        <Board player={player} />
        <Inspector player={player} />
      </div>
      <Footer />
    </Context.Provider>
  )
}
