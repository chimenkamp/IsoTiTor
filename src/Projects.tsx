import { useEffect, useState, type ReactElement } from "react"
import { Folder, FolderOpen, FolderPlus, Folders, Import, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { IconButton } from "./controls"
import { useEditor, type Editor } from "./editor"
import { ROOT_LABEL, ALL_LABEL } from "./folders"
import type { Media } from "./media"
import { Organize, type Task } from "./Organize"
import { blankProject, catalog } from "./project"
import type { Draft } from "./ProjectForm"
import { ProjectCard, type Action } from "./ProjectCard"
import {
  downloadProject,
  listFolders,
  listProjects,
  watchProjects,
  loadProject,
  type Folder as ProjectFolder,
  type ProjectEntry,
} from "./storage"

const ALL: string = "*"
export interface ProjectActions {
  prepare: (draft: Draft) => void
  pickFile: (folder: string) => void
}

interface FoldersProps {
  folders: ProjectFolder[]
  current: string
  select: (id: string) => void
  organize: (task: Task) => void
}

/** Provide an all-projects overview plus a root and user-created subfolders. */
function FolderList({ folders, current, select, organize }: FoldersProps): ReactElement {
  const options: ProjectFolder[] = [{ id: ALL, name: ALL_LABEL }, { id: "", name: ROOT_LABEL }, ...folders]
  return (
    <nav className="folder-list" aria-label="Project folders">
      {options.map((folder) => {
        const active: boolean = folder.id === current
        const Icon = folder.id === ALL ? Folders : active ? FolderOpen : Folder
        return (
          <div key={folder.id} className={active ? "current-folder" : ""}>
            <button title={folder.name} aria-pressed={active} onClick={() => select(folder.id)}>
              <Icon />
              <span>{folder.name}</span>
            </button>
            {active && folder.id && folder.id !== ALL && (
              <>
                <IconButton icon={Pencil} label="Rename folder" action={() => organize({ kind: "rename", folder })} />
                <IconButton icon={Trash2} label="Delete folder" action={() => organize({ kind: "remove", folder })} />
              </>
            )}
          </div>
        )
      })}
      <button className="add-folder" onClick={() => organize({ kind: "create" })}>
        <FolderPlus />
        New folder
      </button>
    </nav>
  )
}

interface ProjectList {
  entries: ProjectEntry[]
  folders: ProjectFolder[]
  refresh: () => void
  error: string
}

/** Read the metadata index on demand while the project folder is on screen. */
function useProjectList(db: IDBDatabase | undefined): ProjectList {
  const [entries, setEntries] = useState<ProjectEntry[]>([])
  const [folders, setFolders] = useState<ProjectFolder[]>([])
  const [version, setVersion] = useState<number>(0)
  const [error, setError] = useState<string>("")
  /** Invalidate only the lightweight index, keeping unchanged previews mounted. */
  function refresh(): void {
    setVersion((v) => v + 1)
  }
  useEffect(() => watchProjects(refresh), [])
  const { status } = useEditor()
  useEffect(() => {
    if (!db) return
    let cancelled: boolean = false
    Promise.all([listProjects(db), listFolders(db)]).then(
      ([files, groups]) => {
        if (cancelled) return
        setError("")
        setEntries(files)
        setFolders(groups)
      },
      () => {
        if (!cancelled) setError("Could not read projects from this browser.")
      },
    )
    return () => {
      cancelled = true
    }
  }, [db, version, status])

  return { entries, folders, error, refresh }
}

interface FileActions {
  choose: (entry: ProjectEntry, action: Action) => void
  busy: boolean
  error: string
  conflict: boolean
}

/** Use the saved file contents for each card's actions and the inspector for unsaved recovery. */
function useFileActions(prepare: ProjectActions["prepare"]): FileActions {
  const { workspace, media, status, setDialog } = useEditor()
  const { db } = workspace
  const [busy, setBusy] = useState<boolean>(false)
  const [error, setError] = useState<string>("")
  const conflict: boolean = status === "Save conflict" || status === "Save failed"

  /** Fetch a consistent copy before opening, duplicating or exporting a saved file. */
  async function choose(entry: ProjectEntry, action: Action): Promise<void> {
    if (!db || busy) return
    if (action === "open" && workspace.entry?.id === entry.id) {
      setDialog(null)
      return
    }
    if (action !== "download" && (conflict || status === "Saving")) {
      setError(conflict ? "Save your edits as a copy before switching." : "Wait for the current save to finish.")
      return
    }
    setBusy(true)
    setError("")
    try {
      const saved = await loadProject(db, entry.id, action === "open")
      if (action === "download") downloadProject(saved.project)
      else if (action === "copy") prepare({ kind: "copy", project: saved.project, folder: saved.entry.folder })
      else {
        const art: Media = await media.forProject(catalog(saved.project.imports))
        workspace.switchTo(saved.project, art, saved.entry)
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read this project.")
    } finally {
      setBusy(false)
    }
  }

  return { choose, busy, error, conflict }
}

interface ToolbarProps extends ProjectActions {
  folder: string
  search: string
  disabled: boolean
  searchFor: (query: string) => void
}

/** Keep search and the destination folder together for both create actions. */
function ProjectToolbar({ folder, search, disabled, prepare, pickFile, searchFor }: ToolbarProps): ReactElement {
  const { project } = useEditor()
  return (
    <div className="project-toolbar">
      <div className="field">
        <Search />
        <input
          placeholder="Search projects"
          aria-label="Search projects"
          type="search"
          value={search}
          onChange={(event) => searchFor(event.target.value)}
        />
      </div>
      <button className="outlined" disabled={disabled} onClick={() => pickFile(folder)}>
        <Import />
        Import JSON
      </button>
      <button
        className="primary"
        disabled={disabled}
        onClick={() => prepare({ kind: "new", project: blankProject(project.tileSize), folder })}
      >
        <Plus />
        New project
      </button>
    </div>
  )
}

/** Keep project discovery and folder actions independent from scene editing. */
export function Projects({ prepare, pickFile }: ProjectActions): ReactElement {
  const {
    workspace: { db },
  }: Editor = useEditor()
  const { entries, folders, error: loadError, refresh } = useProjectList(db)
  const { choose, busy, error: actionError, conflict } = useFileActions(prepare)
  const [active, setCurrent] = useState<string>(ALL)
  const [search, setSearch] = useState<string>("")
  const [task, setTask] = useState<Task>()
  const current: string = active && !folders.some((item) => item.id === active) ? ALL : active
  const folder: string = current === ALL ? "" : current
  const error: string = actionError || loadError

  /** Refresh stored counts after changing a file or folder. */
  function finish(id?: string): void {
    setCurrent(id ?? current)
    setTask(undefined)
    setSearch("")
    refresh()
  }

  if (!db)
    return (
      <p role="alert">
        Browser storage is unavailable. Use Open project and Download JSON in the project menu to work with JSON files.
      </p>
    )
  if (task) return <Organize db={db} folders={folders} task={task} finish={finish} cancel={() => setTask(undefined)} />
  const query: string = search.trim().toLowerCase()
  const visible: ProjectEntry[] = entries.filter(
    (entry) => (current === ALL || current === entry.folder) && entry.name.toLowerCase().includes(query),
  )
  return (
    <>
      <ProjectToolbar
        prepare={prepare}
        pickFile={pickFile}
        folder={folder}
        disabled={conflict || busy}
        search={search}
        searchFor={setSearch}
      />
      {error && <div role="alert">{error}</div>}
      <div className="project-collection">
        <FolderList
          current={current}
          folders={folders}
          select={(id) => {
            setCurrent(id)
            setSearch("")
          }}
          organize={setTask}
        />
        <div className="project-grid" key={current} aria-busy={busy}>
          {visible.map((entry) => (
            <ProjectCard
              key={entry.id + ":" + entry.revision}
              entry={entry}
              db={db}
              choose={choose}
              organize={setTask}
            />
          ))}
          {!visible.length && (
            <div className="empty">
              <FolderOpen />
              {query ? "No matching projects" : "No projects in this folder"}
            </div>
          )}
        </div>
      </div>
      <p className="project-foot">Saved in this browser · Download JSON to keep a backup or use another device.</p>
    </>
  )
}
