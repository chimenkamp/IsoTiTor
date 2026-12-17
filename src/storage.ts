import { read, records, transact, INDEX, type ProjectEntry } from "./database"
import { checkFolder } from "./folders"
import { exampleProject, readProject } from "./project"
import type { Project } from "./types"
export { openStorage, watchProjects, type ProjectEntry } from "./database"
export { deleteFolder, listFolders, moveProject, saveFolder, type Folder } from "./folders"

const LEGACY: string = "working-copy"
const LAST: string = "last-opened"
const DOCUMENT: string = "document/"
const INSTALLED: string = "installed/"
const URL_LIFETIME: number = 30_000

export interface SavedProject {
  project: Project
  entry: ProjectEntry
}

export class SaveConflict extends Error {}

/** Collect the small records needed to browse the library, newest first. */
async function entries(store: IDBObjectStore): Promise<ProjectEntry[]> {
  const values: ProjectEntry[] = await records(store, INDEX)
  return values.sort((a, b) => b.updated - a.updated)
}

/** List projects independently of the size of their scene data. */
export function listProjects(db: IDBDatabase): Promise<ProjectEntry[]> {
  return transact(db, "readonly", entries)
}

/** Store project content separately from its local identity and folder. */
function write(
  store: IDBObjectStore,
  project: Project,
  folder: string,
  id: string = crypto.randomUUID(),
  previousRevision: number = 0,
): ProjectEntry {
  const entry: ProjectEntry = {
    id,
    revision: previousRevision + 1,
    name: project.name,
    updated: Date.now(),
    folder,
    tiles: project.layers.reduce((count, layer) => count + layer.tiles.length, 0),
    layers: project.layers.length,
  }
  store.put(project, DOCUMENT + entry.id)
  store.put(entry, INDEX + entry.id)
  return entry
}

/** Install a bundled project once, keeping the marker even after the user deletes the file. */
export function installProject(db: IDBDatabase, id: string, build: () => Project): Promise<void> {
  return transact(db, "readwrite", async (store) => {
    if (await read<boolean>(store, INSTALLED + id)) return
    if (!(await read<ProjectEntry>(store, INDEX + id))) write(store, readProject(build()), "", id)
    store.put(true, INSTALLED + id)
  })
}

/** Start a new independent project, even when its name matches another file. */
export function createProject(db: IDBDatabase, project: Project, folder: string = ""): Promise<SavedProject> {
  return transact(db, "readwrite", async (store) => {
    await checkFolder(store, folder)
    const entry: ProjectEntry = write(store, readProject(project), folder)
    store.put(entry.id, LAST)
    return { entry, project }
  })
}

/** Reject conflicting edits, including attempts to resurrect a deleted file. */
async function checkRevision(store: IDBObjectStore, expected: ProjectEntry): Promise<ProjectEntry> {
  const current: ProjectEntry | undefined = await read(store, INDEX + expected.id)
  if (current?.revision !== expected.revision)
    throw new SaveConflict("This project changed or was deleted in another tab.")
  return current
}

/** Compare and write in one transaction so concurrent tabs cannot silently overwrite edits. */
export function persist(db: IDBDatabase, entry: ProjectEntry, project: Project): Promise<ProjectEntry> {
  return transact(db, "readwrite", async (store) => {
    const current: ProjectEntry = await checkRevision(store, entry)
    return write(store, project, current.folder, current.id, current.revision)
  })
}

/** Remove only the confirmed version of the requested project. */
export function deleteProject(db: IDBDatabase, entry: ProjectEntry): Promise<void> {
  return transact(db, "readwrite", async (store) => {
    await checkRevision(store, entry)
    store.delete(INDEX + entry.id)
    store.delete(DOCUMENT + entry.id)
  })
}

/** Load metadata and content from one consistent snapshot. */
async function documentFor(store: IDBObjectStore, entry: ProjectEntry): Promise<SavedProject> {
  const project: Project = readProject(await read(store, DOCUMENT + entry.id))
  return { entry, project }
}

/** Reading for a thumbnail or download must not change the default project. */
export function loadProject(db: IDBDatabase, id: string, activate: boolean = false): Promise<SavedProject> {
  return transact(db, activate ? "readwrite" : "readonly", async (store) => {
    const entry: ProjectEntry | undefined = await read(store, INDEX + id)
    if (!entry) throw new Error("Project no longer exists. Reopen Projects.")
    const saved: SavedProject = await documentFor(store, entry)
    if (activate) store.put(id, LAST)
    return saved
  })
}

/** Migrate the original working copy once and pin reloads to the project in this tab. */
export function restore(db: IDBDatabase, requested?: string): Promise<SavedProject> {
  return transact(db, "readwrite", async (store) => {
    const last: string | undefined = await read(store, LAST)
    const target: string | undefined = requested || last
    const chosen: ProjectEntry | undefined = target ? await read(store, INDEX + target) : undefined
    const entry: ProjectEntry | undefined = chosen ?? (await entries(store))[0]
    if (entry) {
      const file: SavedProject = await documentFor(store, entry)
      store.put(entry.id, LAST)
      return file
    }
    const legacy: unknown = last ? undefined : await read(store, LEGACY)
    const project: Project = legacy === undefined ? exampleProject() : readProject(legacy)
    const first: ProjectEntry = write(store, project, "")
    store.put(first.id, LAST)
    return { entry: first, project }
  })
}

/** Give browsers time to begin fetching the download before releasing the blob. */
export function download(blob: Blob, name: string): void {
  const link: HTMLAnchorElement = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), URL_LIFETIME)
}

/** Include imported images and hidden layers in the editable project file. */
export function downloadProject(project: Project): void {
  download(new Blob([JSON.stringify(project)], { type: "application/json" }), project.name + ".json")
}
