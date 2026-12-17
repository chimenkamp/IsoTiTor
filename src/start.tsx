import { createRoot, type Root } from "react-dom/client"
import { App } from "./App"
import { IS_PAGES } from "./deployment"
import { Media } from "./media"
import { catalog, exampleProject } from "./project"
import { projectInTab, projectURL, type Workspace } from "./session"
import { smartWarehouseProject } from "./smartWarehouse"
import { installProject, openStorage, restore, type SavedProject } from "./storage"
import "./style.css"
import "./projects.css"

const root: Root = createRoot(document.getElementById("root")!)
const WAREHOUSE_ID: string = "smart-iot-warehouse-v2"

/** Remount the editor so undo history, camera and gestures cannot cross file boundaries. */
function show(document: Omit<Workspace, "switchTo">): void {
  const { entry, db } = document
  if (entry) window.history.replaceState(null, "", projectURL(entry.id))
  const switchTo: Workspace["switchTo"] = (project, media, next) => show({ project, media, db, entry: next })
  root.render(<App key={entry?.id ?? crypto.randomUUID()} workspace={{ ...document, switchTo }} />)
}

/** Restore local work before installing any new examples. */
async function localProject(): Promise<Omit<Workspace, "media" | "switchTo">> {
  const requested: string | undefined = projectInTab()
  let db: IDBDatabase | undefined
  let stored: SavedProject | undefined
  let notice: string | undefined
  try {
    db = await openStorage()
    stored = await restore(db, requested)
  } catch (error) {
    console.error("Could not restore a saved project. Autosaving disabled.", error)
    notice = "Could not restore local data. Use JSON downloads to keep edits."
  }
  // Restore first so a new installation cannot displace an existing or legacy working copy.
  if (db && stored) {
    try {
      await installProject(db, WAREHOUSE_ID, smartWarehouseProject)
      if (requested === WAREHOUSE_ID && stored.entry.id !== requested) stored = await restore(db, requested)
      if (requested && stored.entry.id !== requested) notice = "Project unavailable. Opened another saved project."
    } catch (error) {
      console.error("Could not install the warehouse project.", error)
      notice = "Could not add the warehouse. Check browser storage and reload."
    }
  }
  return { project: stored?.project ?? exampleProject(), db, entry: stored?.entry, notice }
}

/** Start Pages with a fresh example without opening the origin's shared database. */
async function start(): Promise<void> {
  const initial: Omit<Workspace, "media" | "switchTo"> = IS_PAGES ? { project: exampleProject() } : await localProject()
  const media: Media = new Media()
  await media.load(catalog(initial.project.imports))
  show({ ...initial, media })
}

start().catch((error: unknown) => {
  console.error(error)
  root.render(
    <div className="loading" role="alert">
      Could not load the artwork. {String(error)}
    </div>,
  )
})
