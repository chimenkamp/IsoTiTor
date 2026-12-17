import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { APP_NAME, IS_PAGES } from "./deployment"
import type { Media } from "./media"
import { downloadProject, persist, SaveConflict, type ProjectEntry } from "./storage"
import type { Project } from "./types"

const PARAMETER: string = "project"
const SITE_TITLE: string = IS_PAGES ? document.title : APP_NAME
export type SaveStatus = "Saved" | "Saving" | "Autosave off" | "Save failed" | "Save conflict"

export interface Workspace {
  project: Project
  media: Media
  db?: IDBDatabase
  entry?: ProjectEntry
  notice?: string
  switchTo: (project: Project, media: Media, entry?: ProjectEntry) => void
}

/** Use the address to identify the project independently in each open tab. */
export function projectURL(id: string): URL {
  const url: URL = new URL(location.href)
  url.searchParams.set(PARAMETER, id)
  return url
}

/** Restore this tab before considering the last project opened in the browser. */
export function projectInTab(): string | undefined {
  return new URL(location.href).searchParams.get(PARAMETER) || undefined
}

/** Warn before leaving if the last edit has not reached persistent storage. */
function useExitGuard(unsaved: boolean): void {
  useEffect(() => {
    if (!unsaved) return
    /** Allow the browser to present its native leave-page confirmation. */
    function warn(event: BeforeUnloadEvent): void {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsaved])
}

/** Serialize writes per editor, coalescing intermediate edits when a save is in flight. */
function useAutosave(project: Project, workspace: Workspace): SaveStatus {
  const { db }: Workspace = workspace
  const head = useRef<ProjectEntry | undefined>(workspace.entry)
  const latest = useRef<Project>(workspace.project)
  const queue = useRef<Promise<void>>(Promise.resolve())
  const [status, setStatus] = useState<SaveStatus>(db && head.current ? "Saved" : "Autosave off")
  useLayoutEffect(() => {
    if (latest.current === project || !db || !head.current) return
    latest.current = project
    setStatus("Saving")
    queue.current = queue.current.then(async () => {
      if (latest.current !== project || !head.current) return
      try {
        head.current = await persist(db, head.current, project)
        if (latest.current === project) setStatus("Saved")
      } catch (error) {
        const conflict: boolean = error instanceof SaveConflict
        if (!conflict) console.error("Could not save this project", error)
        if (latest.current === project) setStatus(conflict ? "Save conflict" : "Save failed")
      }
    })
  }, [project, db])
  return status
}

export interface SaveControls {
  status: SaveStatus
  unsaved: boolean
  downloadJSON: () => void
}

/** In a temporary session, track the last version sent to the browser for download. */
export function useProjectSave(project: Project, workspace: Workspace): SaveControls {
  const status: SaveStatus = useAutosave(project, workspace)
  const [snapshot, setSnapshot] = useState<Project>(workspace.project)
  const unsaved: boolean = status === "Autosave off" ? snapshot !== project : status !== "Saved"
  useExitGuard(unsaved)
  useEffect(() => {
    document.title = IS_PAGES ? SITE_TITLE + " · " + project.name : project.name + " · " + APP_NAME
  }, [project.name])

  /** Leave local save conflicts intact when exporting a backup. */
  function downloadJSON(): void {
    downloadProject(project)
    if (status === "Autosave off") setSnapshot(project)
  }

  return { status, unsaved, downloadJSON }
}
