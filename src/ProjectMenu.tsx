import { useRef, useState, type ChangeEvent, type ReactElement } from "react"
import { ChevronDown, Copy, Download, Factory, FilePlus2, FolderOpen, Folders, Pencil, Warehouse } from "lucide-react"
import { Menu } from "./controls"
import { IS_PAGES } from "./deployment"
import { Dialogs } from "./Dialogs"
import { useEditor, type Editor } from "./editor"
import { blankProject, exampleProject, readProject } from "./project"
import type { Draft } from "./ProjectForm"
import { smartWarehouseProject } from "./smartWarehouse"
import type { Project } from "./types"
import { warehouseProject } from "./warehouse"

interface MenuProps {
  prepare: (draft: Draft) => void
  browse: () => void
  copy: () => void
  conflict: boolean
}

/** Provide the animated warehouse on Pages and keep the smaller yard available locally. */
function Examples({ prepare, conflict }: Pick<MenuProps, "prepare" | "conflict">): ReactElement {
  const { project }: Editor = useEditor()
  return (
    <>
      {IS_PAGES && <div className="examples-label">Examples</div>}
      <button
        disabled={conflict}
        onClick={() => prepare({ kind: "example", project: exampleProject(project.tileSize) })}
      >
        <Factory />
        {IS_PAGES ? "Factory Floor" : "Load factory example"}
      </button>
      <button
        disabled={conflict}
        onClick={() =>
          prepare({
            kind: "warehouse",
            project: IS_PAGES ? smartWarehouseProject() : warehouseProject(project.tileSize),
          })
        }
      >
        <Warehouse />
        {IS_PAGES ? "Smart IoT Warehouse 2" : "Load warehouse example"}
      </button>
    </>
  )
}

/** Offer document actions next to the active project name. */
function FileMenu({ prepare, copy, browse, conflict }: MenuProps): ReactElement {
  const { project, setDialog, downloadJSON }: Editor = useEditor()
  return (
    <Menu
      className="project-menu"
      label="Project menu"
      trigger={
        <>
          <span>{project.name}</span>
          <ChevronDown />
        </>
      }
    >
      {!IS_PAGES && (
        <button onClick={() => setDialog("projects")}>
          <Folders />
          Manage projects
        </button>
      )}
      <button disabled={conflict} onClick={() => prepare({ kind: "new", project: blankProject(project.tileSize) })}>
        <FilePlus2 />
        New project
      </button>
      <button disabled={conflict} onClick={browse}>
        <FolderOpen />
        Open project
      </button>
      <button onClick={downloadJSON}>
        <Download />
        Download JSON<kbd>⌘ S</kbd>
      </button>
      <hr />
      <button onClick={() => setDialog("rename")}>
        <Pencil />
        Rename project
      </button>
      {!IS_PAGES && (
        <button onClick={copy}>
          <Copy />
          Duplicate project
        </button>
      )}
      <hr />
      <Examples prepare={prepare} conflict={conflict} />
    </Menu>
  )
}

/** Keep conflict recovery available without altering another tab's project. */
function SaveWarning({ copy }: { copy: () => void }): ReactElement {
  const { status, workspace, downloadJSON }: Editor = useEditor()
  return (
    <div className="save-warning" role="alert">
      <span>
        {status === "Save conflict" ? "This project changed in another tab." : "Local save failed."} Keep these edits
        separately.
      </span>
      {workspace.db && (
        <button className="outlined" onClick={copy}>
          Save as copy
        </button>
      )}
      <button className="outlined" onClick={downloadJSON}>
        Download JSON
      </button>
    </div>
  )
}

/** Keep JSON file imports, the local collection and the current document menu together. */
export function ProjectMenu(): ReactElement {
  const { project, dialog, setDialog, notify, status }: Editor = useEditor()
  const [draft, setDraft] = useState<Draft>()
  const input = useRef<HTMLInputElement>(null)
  const folder = useRef<string>("")
  const conflict: boolean = status === "Save conflict" || status === "Save failed"

  /** Open a named copy only after the user confirms the new project. */
  function prepare(next: Draft): void {
    setDraft(next)
    setDialog("draft")
  }

  /** Open the system picker with the selected project folder as destination. */
  function pickFile(destination: string = ""): void {
    folder.current = destination
    input.current?.click()
  }

  /** Reject invalid files before changing the current document. */
  async function open(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const source: File | undefined = event.target.files?.[0]
    event.target.value = ""
    if (!source) return
    try {
      const next: Project = readProject(JSON.parse(await source.text()))
      prepare({ kind: "open", project: next, folder: folder.current })
    } catch (error) {
      setDialog(null)
      notify(error instanceof Error ? error.message : "Cannot open this file.")
    }
  }

  /** Use the current in-memory document so even conflicting edits can be recovered. */
  function copy(): void {
    prepare({ kind: "copy", project })
  }

  return (
    <>
      {!IS_PAGES && (
        <>
          <button
            className="projects-link"
            aria-label="Projects"
            title="Projects"
            onClick={() => setDialog("projects")}
          >
            <Folders />
            <span>Projects</span>
          </button>
          <span className="breadcrumb">/</span>
        </>
      )}
      <FileMenu conflict={conflict} prepare={prepare} copy={copy} browse={() => pickFile()} />
      {conflict && <SaveWarning copy={copy} />}
      <input hidden ref={input} type="file" accept=".json,application/json" onChange={open} />
      <Dialogs draft={dialog === "draft" ? draft : undefined} prepare={prepare} pickFile={pickFile} />
    </>
  )
}
