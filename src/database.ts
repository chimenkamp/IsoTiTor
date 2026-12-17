import { IS_PAGES } from "./deployment"

// Keep existing local projects accessible across the application rename.
const DATABASE: string = "isoforge"
const STORE: string = "projects"
export const INDEX: string = "index/"
const changes: BroadcastChannel | undefined =
  !IS_PAGES && typeof window !== "undefined" && window.BroadcastChannel ? new BroadcastChannel(DATABASE) : undefined

export interface ProjectEntry {
  id: string
  name: string
  folder: string
  revision: number
  updated: number
  tiles: number
  layers: number
}

/** Refresh open project browsers on other tabs' commits or when returning to the window. */
export function watchProjects(refresh: () => void): () => void {
  changes?.addEventListener("message", refresh)
  window.addEventListener("focus", refresh)
  return () => {
    changes?.removeEventListener("message", refresh)
    window.removeEventListener("focus", refresh)
  }
}

/** Reuse the original store so existing working copies remain accessible. */
export function openStorage(): Promise<IDBDatabase> {
  const request: IDBOpenDBRequest = indexedDB.open(DATABASE)
  request.onupgradeneeded = () => request.result.createObjectStore(STORE)
  return result(request)
}

/** Resolve one request within the current transaction. */
function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/** Read one typed record, returning undefined for a missing key. */
export function read<T>(store: IDBObjectStore, key: string): Promise<T | undefined> {
  return result(store.get(key))
}

/** Read only one family of keys, without loading every project's embedded artwork. */
export function records<T>(store: IDBObjectStore, prefix: string): Promise<T[]> {
  return result(store.getAll(IDBKeyRange.bound(prefix, prefix + "\uffff")))
}

/** Run only IndexedDB operations here, keeping validation and writes in the same commit. */
export async function transact<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const tx: IDBTransaction = db.transaction(STORE, mode)
  const committed = new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error("Local storage transaction aborted."))
  })
  const operation: Promise<T> = action(tx.objectStore(STORE)).catch((reason: unknown) => {
    if (!tx.error) tx.abort()
    throw reason
  })
  const [value] = await Promise.all([operation, committed])
  if (mode === "readwrite") changes?.postMessage(STORE)
  return value
}
