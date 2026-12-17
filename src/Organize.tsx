import { useState, type FormEvent, type ReactElement } from "react"
import { FolderSelect } from "./ProjectForm"
import { deleteFolder, deleteProject, moveProject, saveFolder, type Folder, type ProjectEntry } from "./storage"

export type Task =
  | { kind: "create" }
  | { kind: "rename" | "remove"; folder: Folder }
  | { kind: "move" | "delete"; entry: ProjectEntry }

const BUTTONS: Record<Task["kind"], string> = {
  create: "Create folder",
  rename: "Rename folder",
  remove: "Delete folder",
  move: "Move project",
  delete: "Delete project",
}

interface Props {
  task: Task
  db: IDBDatabase
  folders: Folder[]
  finish: (folderId?: string) => void
  cancel: () => void
}

/** Apply exactly the confirmed action and return a folder to select, if any. */
async function organize(db: IDBDatabase, task: Task, value: string): Promise<string | undefined> {
  switch (task.kind) {
    case "create":
    case "rename":
      return (await saveFolder(db, value, task.kind === "rename" ? task.folder : undefined)).id
    case "remove":
      await deleteFolder(db, task.folder)
      return ""
    case "delete":
      await deleteProject(db, task.entry)
      break
    case "move":
      await moveProject(db, task.entry, value)
      break
  }
}

/** Present explicit confirmations for removal and keep recoverable errors in the form. */
export function Organize({ task, db, folders, finish, cancel }: Props): ReactElement {
  const initial: string = task.kind === "rename" ? task.folder.name : task.kind === "move" ? task.entry.folder : ""
  const [value, setValue] = useState<string>(initial)
  const [error, setError] = useState<string>("")
  const [busy, setBusy] = useState<boolean>(false)
  const naming: boolean = task.kind === "rename" || task.kind === "create"
  const removing: boolean = task.kind === "remove" || task.kind === "delete"
  /** Resolve the write before refreshing the browser. */
  async function apply(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      finish(await organize(db, task, value))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update projects.")
      setBusy(false)
    }
  }
  return (
    <form className="organize" onSubmit={apply}>
      <h2>{BUTTONS[task.kind]}</h2>
      {naming && (
        <label>
          Name
          <input
            className="field"
            autoFocus
            required
            value={value}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
      )}
      {task.kind === "move" && (
        <>
          <p>Move “{task.entry.name}” to a folder.</p>
          <FolderSelect folders={folders} value={value} onChange={setValue} />
        </>
      )}
      {task.kind === "delete" && (
        <p>
          Delete “{task.entry.name}” from this browser? This cannot be undone. Download a JSON copy first to keep it.
        </p>
      )}
      {task.kind === "remove" && <p>Delete “{task.folder.name}”? Its projects will stay available under Unfiled.</p>}
      {error && <div role="alert">{error}</div>}
      <div className="confirm">
        <button type="button" className="outlined" disabled={busy} onClick={cancel}>
          Cancel
        </button>
        <button className={"primary" + (removing ? " destructive" : "")} disabled={busy || (naming && !value.trim())}>
          {BUTTONS[task.kind]}
        </button>
      </div>
    </form>
  )
}
