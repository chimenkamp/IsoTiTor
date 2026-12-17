import { useEffect, useState, type FormEvent, type ReactElement } from "react"
import { IS_PAGES } from "./deployment"
import { useEditor, type Editor } from "./editor"
import { ROOT_LABEL } from "./folders"
import type { Media } from "./media"
import { catalog } from "./project"
import { createProject, listFolders, type Folder, type SavedProject } from "./storage"
import type { Project } from "./types"

export interface Draft {
  kind: "new" | "copy" | "open" | "example" | "warehouse"
  project: Project
  folder?: string
}

export const DRAFT_TITLES: Record<Draft["kind"], string> = {
  new: "New project",
  copy: "Save as copy",
  open: "Import JSON project",
  example: "Load factory example",
  warehouse: "Load warehouse example",
}

interface FolderSelectProps {
  folders: Folder[]
  value: string
  onChange: (id: string) => void
}

/** Use the same destination choices for new files and moves. */
export function FolderSelect({ folders, value, onChange }: FolderSelectProps): ReactElement {
  return (
    <label>
      Folder
      <select aria-label="Folder" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{ROOT_LABEL}</option>
        {folders.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.name}
          </option>
        ))}
      </select>
    </label>
  )
}

/** Let users keep their current edits before replacing a temporary document. */
function SaveHint(): ReactElement {
  const { workspace, unsaved, downloadJSON }: Editor = useEditor()
  if (workspace.db) return <p>A separate project will be saved in this browser.</p>
  if (!IS_PAGES) return <p>Autosave is unavailable. Download your current project before continuing.</p>
  if (!unsaved) return <p>This session ends when you reload or close the tab. Download JSON to keep your work.</p>
  return (
    <>
      <p className="warning">Continuing will replace your current edits.</p>
      <button type="button" className="outlined" onClick={downloadJSON}>
        Download current JSON
      </button>
    </>
  )
}

/** Validate embedded artwork before committing a new, duplicated or imported document. */
export function ProjectForm({ draft }: { draft: Draft }): ReactElement {
  const { workspace, media, status }: Editor = useEditor()
  const [name, setName] = useState<string>(draft.project.name + (draft.kind === "copy" ? " copy" : ""))
  const [folder, setFolder] = useState<string>(draft.folder ?? "")
  const [folders, setFolders] = useState<Folder[]>([])
  const [busy, setBusy] = useState<boolean>(false)
  const [error, setError] = useState<string>("")
  const { db } = workspace
  useEffect(() => {
    if (db) listFolders(db).then(setFolders, () => setError("Cannot load project folders."))
  }, [db])

  /** Only enter the new workspace after the browser confirms a successful write. */
  async function create(event: FormEvent): Promise<void> {
    event.preventDefault()
    if (!name.trim() || busy) return
    setBusy(true)
    try {
      const project: Project = { ...draft.project, name: name.trim() }
      const art: Media = await media.forProject(catalog(project.imports))
      const file: SavedProject | undefined = db ? await createProject(db, project, folder) : undefined
      workspace.switchTo(project, art, file?.entry)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create project.")
      setBusy(false)
    }
  }
  const blocked: boolean = draft.kind !== "copy" && (status === "Save conflict" || status === "Save failed")
  return (
    <form onSubmit={create} aria-busy={busy}>
      <label>
        Name
        <input
          className="field"
          autoFocus
          required
          value={name}
          onFocus={(event) => event.target.select()}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      {folders.length > 0 && <FolderSelect folders={folders} value={folder} onChange={setFolder} />}
      <SaveHint />
      {blocked && <div role="alert">Save your changes as a copy before switching projects.</div>}
      {error && <div role="alert">{error}</div>}
      <button className="primary" disabled={busy || blocked || status === "Saving" || !name.trim()}>
        {busy ? "Creating…" : "Continue"}
      </button>
    </form>
  )
}
