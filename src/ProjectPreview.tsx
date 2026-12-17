import { useEffect, useRef, useState, type ReactElement } from "react"
import { Boxes, EyeOff, ImageOff } from "lucide-react"
import { useEditor } from "./editor"
import { drawLayers, exportBounds } from "./export"
import type { Media } from "./media"
import { catalog } from "./project"
import { loadProject, type ProjectEntry } from "./storage"
import type { Project, Rect } from "./types"

const WIDTH: number = 420
const HEIGHT: number = 216
const INSET: number = 16

/** Fit every visible layer into a small bounded surface using the export compositor. */
function thumbnail(canvas: HTMLCanvasElement, project: Project, media: Media): void {
  const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d")
  if (!ctx) throw new Error("Cannot draw the project preview.")
  const bounds: Rect = exportBounds(project, media, 1)
  const scale: number = Math.min((WIDTH - INSET * 2) / bounds.width, (HEIGHT - INSET * 2) / bounds.height)
  const x: number = (bounds.x + bounds.width / 2) * scale - WIDTH / 2
  const y: number = (bounds.y + bounds.height / 2) * scale - HEIGHT / 2
  ctx.imageSmoothingQuality = "high"
  drawLayers(ctx, project, media, project.tileSize * scale, { x, y, width: WIDTH, height: HEIGHT })
}

/** Only decode and paint files that actually enter the project browser viewport. */
export function ProjectPreview({ entry, db }: { entry: ProjectEntry; db: IDBDatabase }): ReactElement {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [problem, setProblem] = useState<"hidden" | "error">()
  const { media } = useEditor()
  useEffect(() => {
    const target: HTMLCanvasElement | null = canvas.current
    if (!target) return
    let cancelled: boolean = false
    /** Load each document separately so custom asset IDs remain project-local. */
    async function render(surface: HTMLCanvasElement): Promise<void> {
      const { project } = await loadProject(db, entry.id)
      if (cancelled) return
      if (!project.layers.some((layer) => layer.visible && layer.opacity && layer.tiles.length)) {
        setProblem("hidden")
        return
      }
      const art: Media = await media.forProject(catalog(project.imports))
      if (!cancelled) thumbnail(surface, project, art)
    }
    const observer = new IntersectionObserver(([item]) => {
      if (!item.isIntersecting) return
      observer.disconnect()
      render(target).catch((error: unknown) => {
        console.error("Could not preview project", error)
        if (!cancelled) setProblem("error")
      })
    })
    observer.observe(target)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [db, entry.id, media])
  if (!entry.tiles)
    return (
      <span className="preview-message">
        <Boxes />
        Empty project
      </span>
    )
  if (problem === "hidden")
    return (
      <span className="preview-message">
        <EyeOff />
        Layers hidden
      </span>
    )
  if (problem)
    return (
      <span className="preview-message">
        <ImageOff />
        Preview unavailable
      </span>
    )
  return <canvas ref={canvas} width={WIDTH} height={HEIGHT} />
}
