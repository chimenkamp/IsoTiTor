import type { ReactElement } from "react"
import { Copy, Download, FolderInput, SquareArrowOutUpRight, Trash2 } from "lucide-react"
import { IconButton } from "./controls"
import { useEditor, type Editor } from "./editor"
import type { Task } from "./Organize"
import { ProjectPreview } from "./ProjectPreview"
import { projectURL } from "./session"
import type { ProjectEntry } from "./storage"

const MODIFIED: Intl.DateTimeFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
})

export type Action = "open" | "copy" | "download"
interface CardProps {
  db: IDBDatabase
  entry: ProjectEntry
  choose: (entry: ProjectEntry, action: Action) => void
  organize: (task: Task) => void
}

/** Keep the primary open action separate from file operations. */
export function ProjectCard({ db, entry, choose, organize }: CardProps): ReactElement {
  const { workspace, status }: Editor = useEditor()
  const current: boolean = workspace.entry?.id === entry.id
  const { name, tiles, layers }: ProjectEntry = entry
  return (
    <article className={"project-card" + (current ? " current-project" : "")}>
      <button className="project-open" aria-label={"Open " + name} title={name} onClick={() => choose(entry, "open")}>
        <span className="project-art">
          <ProjectPreview entry={entry} db={db} />
          {current && <span className="current-label">Current</span>}
        </span>
        <strong>{name}</strong>
        <span className="file-count">
          {tiles} {tiles === 1 ? "tile" : "tiles"} · {layers} {layers === 1 ? "layer" : "layers"}
        </span>
        <time dateTime={new Date(entry.updated).toISOString()}>{MODIFIED.format(entry.updated)}</time>
      </button>
      <div className="file-tools">
        <IconButton
          label={"Open " + name + " in new tab"}
          icon={SquareArrowOutUpRight}
          action={() => window.open(projectURL(entry.id), "_blank", "noopener")}
        />
        <IconButton label={"Download " + name} icon={Download} action={() => choose(entry, "download")} />
        <IconButton label={"Duplicate " + name} icon={Copy} action={() => choose(entry, "copy")} />
        <IconButton label={"Move " + name} icon={FolderInput} action={() => organize({ kind: "move", entry })} />
        <IconButton
          label={"Delete " + name}
          className="delete"
          disabled={current || status === "Saving"}
          icon={Trash2}
          action={() => organize({ kind: "delete", entry })}
        />
      </div>
    </article>
  )
}
