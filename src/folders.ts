import { read, records, transact, INDEX, type ProjectEntry } from "./database"

export interface Folder {
  id: string
  name: string
}

export const ROOT_LABEL: string = "Unfiled"
export const ALL_LABEL: string = "All projects"
const FOLDER: string = "folder/"

/** Check the folder still exists, including moves made from other tabs. */
export async function checkFolder(store: IDBObjectStore, id: string): Promise<void> {
  if (id && !(await read<Folder>(store, FOLDER + id))) throw new Error("Folder no longer exists.")
}

/** Show folders in a consistent order, including empty ones. */
export function listFolders(db: IDBDatabase): Promise<Folder[]> {
  return transact(db, "readonly", async (store) => {
    const values: Folder[] = await records(store, FOLDER)
    return values.sort((a, b) => a.name.localeCompare(b.name))
  })
}

/** Create or rename a folder while rejecting blank, duplicate and outdated names. */
export function saveFolder(db: IDBDatabase, label: string, previous?: Folder): Promise<Folder> {
  return transact(db, "readwrite", async (store) => {
    const name: string = label.trim()
    if (!name) throw new Error("Enter a folder name.")
    if ([ROOT_LABEL, ALL_LABEL].some((label) => label.toLowerCase() === name.toLowerCase()))
      throw new Error("That name is reserved for the project browser.")
    const folders: Folder[] = await records(store, FOLDER)
    if (previous && !folders.some((f) => f.id === previous.id && f.name === previous.name))
      throw new Error("This folder changed in another tab. Reopen Projects.")
    if (folders.some((f) => f.id !== previous?.id && f.name.toLowerCase() === name.toLowerCase()))
      throw new Error("A folder already has that name.")
    const folder: Folder = { name, id: previous?.id ?? crypto.randomUUID() }
    store.put(folder, FOLDER + folder.id)
    return folder
  })
}

/** Move a file without changing the saved scene or invalidating its open editor. */
export function moveProject(db: IDBDatabase, entry: ProjectEntry, folder: string): Promise<void> {
  return transact(db, "readwrite", async (store) => {
    const current: ProjectEntry | undefined = await read(store, INDEX + entry.id)
    if (!current || current.folder !== entry.folder)
      throw new Error("This project moved or was removed. Reopen Projects.")
    await checkFolder(store, folder)
    store.put({ ...current, folder }, INDEX + entry.id)
  })
}

/** Removing a folder returns its contents to the root without deleting any project. */
export function deleteFolder(db: IDBDatabase, folder: Folder): Promise<void> {
  return transact(db, "readwrite", async (store) => {
    const current: Folder | undefined = await read(store, FOLDER + folder.id)
    if (current?.name !== folder.name) throw new Error("This folder changed in another tab. Reopen Projects.")
    const entries: ProjectEntry[] = await records(store, INDEX)
    for (const entry of entries) {
      if (entry.folder === folder.id) store.put({ ...entry, folder: "" }, INDEX + entry.id)
    }
    store.delete(FOLDER + folder.id)
  })
}
