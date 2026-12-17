import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactElement,
  type RefObject,
  type DOMAttributes,
} from "react"
import { Brush, Eraser, Hand, Minus, MousePointer2, Plus, Scan, Stamp, Grid2X2, type LucideIcon } from "lucide-react"
import { IconButton } from "./controls"
import { hasPlacement } from "./edit"
import { useEditor, type Editor, type Tool } from "./editor"
import { begin, advance, finish, preview, type Gesture } from "./gestures"
import { editingField } from "./shortcuts"
import { Transport, type Playback } from "./Playback"
import { deliveryFrame } from "./routes"
import { TUBE_IDS } from "./tubes"
import { cellAt, fit, render, zoomAt, type Camera } from "./viewport"
import type { Point, Project, Tile } from "./types"

const ZOOM_STEP: number = 1.2
const WHEEL_SPEED: number = 0.0015
const MIDDLE_BUTTON: number = 1
const RIGHT_BUTTON: number = 2
const CURSOR_ID: string = "cursor"
const TOOLS: [Tool, string, LucideIcon, string][] = [
  ["select", "Select", MousePointer2, "V"],
  ["pan", "Pan", Hand, "H"],
  ["stamp", "Place tile", Stamp, "T"],
  ["paint", "Brush", Brush, "B"],
  ["erase", "Eraser", Eraser, "E"],
]
const START: Camera = { x: 0, y: 0, zoom: 1 }

/**
 * Show the effective tool, including temporary navigation.
 *
 * @param props Tool currently controlling the canvas.
 * @returns Floating pointer and grid controls.
 */
function Toolbar({ tool }: { tool: Tool }): ReactElement {
  const { setTool, grid, setGrid }: Editor = useEditor()
  return (
    <div className="float tools" role="toolbar" aria-label="Drawing tools">
      {TOOLS.map(([id, label, icon, key]) => (
        <IconButton key={id} active={tool === id} label={label} shortcut={key} icon={icon} action={() => setTool(id)} />
      ))}
      <span className="separator" />
      <IconButton active={grid} label="Show grid" shortcut="G" icon={Grid2X2} action={() => setGrid(!grid)} />
    </div>
  )
}

/** Indicate both positive ground directions and the vertical axis. */
function Axes(): ReactElement {
  return (
    <svg className="axes" viewBox="0 0 84 80" aria-hidden="true">
      <path d="M42 43V15" stroke="#77b5ff" />
      <text x="42" y="11" fill="#87bcfd">
        Z
      </text>
      <path d="M42 43L68 58" stroke="#f68570" />
      <text x="74" y="65" fill="#ff9381">
        X
      </text>
      <path d="M42 43L16 58" stroke="#69ceaa" />
      <text x="10" y="65" fill="#69ceaa">
        Y
      </text>
      <circle cx="42" cy="43" r="3" fill="#e1e4ec" />
    </svg>
  )
}

/** Locate a pointer relative to the drawable surface. */
function local(event: PointerEvent<HTMLCanvasElement>): Point {
  const rect: DOMRect = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - rect.x, y: event.clientY - rect.y }
}

interface CameraControls {
  canvas: RefObject<HTMLCanvasElement>
  camera: Camera
  setCamera: (value: Camera) => void
  frame: () => void
  zoom: (target: number) => void
}

interface PointerControls {
  drag: Gesture | null
  tool: Tool
  cell: Point | null
  events: DOMAttributes<HTMLCanvasElement>
}

/** Refit when switching projects or resizing the workspace, never on a brush stroke. */
function useCamera(editor: Editor): CameraControls {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [camera, setCamera] = useState<Camera>(START)
  const size: number = editor.project.tileSize
  const current = useRef<Editor>(editor)
  current.current = editor

  /** Reset the zoom to the entire visible project. */
  function frame(): void {
    const rect: DOMRect = canvas.current!.getBoundingClientRect()
    setCamera(fit(current.current.project, current.current.media, rect))
  }

  /** Adjust zoom around the viewport center. */
  function zoom(target: number): void {
    const rect: DOMRect = canvas.current!.getBoundingClientRect()
    setCamera(zoomAt(camera, { x: rect.width / 2, y: rect.height / 2 }, size, target))
  }

  useLayoutEffect(() => {
    const surface: HTMLCanvasElement = canvas.current!
    /** Match the pixel buffer to its rendered size on high-density screens. */
    function resize(): void {
      const area: DOMRect = surface.getBoundingClientRect()
      surface.width = Math.round(area.width * window.devicePixelRatio)
      surface.height = Math.round(area.height * window.devicePixelRatio)
      frame()
    }
    const observer: ResizeObserver = new ResizeObserver(resize)
    observer.observe(surface)
    /** Zoom toward the pointer without scrolling a parent pane. */
    function wheel(event: WheelEvent): void {
      event.preventDefault()
      const focus: Point = { x: event.offsetX, y: event.offsetY }
      setCamera((prev) => zoomAt(prev, focus, size, prev.zoom * Math.exp(-event.deltaY * WHEEL_SPEED)))
    }
    surface.addEventListener("wheel", wheel, { passive: false })
    return () => {
      observer.disconnect()
      surface.removeEventListener("wheel", wheel)
    }
  }, [size])
  return { canvas, camera, setCamera, frame, zoom }
}

/**
 * Track navigation keys without changing the persistent editing tool or consuming shortcuts.
 *
 * @param blocked Whether a dialog owns keyboard input.
 * @param setDrag Gesture setter for cancelling on blur or Escape.
 * @returns Whether a pan key is held.
 */
function usePanKeys(blocked: boolean, setDrag: (gesture: null) => void): boolean {
  const [space, setSpace] = useState<boolean>(false)
  const [command, setCommand] = useState<boolean>(false)

  useEffect(() => {
    /** Release temporary navigation when changing windows. */
    function reset(): void {
      setSpace(false)
      setCommand(false)
      setDrag(null)
    }
    /**
     * Always accept releases, including when focus has moved to an input.
     *
     * @param event Browser keyboard transition.
     * @returns Nothing.
     */
    function key(event: KeyboardEvent): void {
      const down: boolean = event.type === "keydown"
      if (down && event.key === "Escape") return reset()
      if (down && (blocked || editingField(event.target))) return
      if (event.key === "Meta" || event.key === "Control") {
        setCommand(event.metaKey || event.ctrlKey)
      } else if (event.code === "Space") {
        if (down) event.preventDefault()
        setSpace(down)
      }
    }
    window.addEventListener("blur", reset)
    window.addEventListener("keydown", key)
    window.addEventListener("keyup", key)
    return () => {
      window.removeEventListener("blur", reset)
      window.removeEventListener("keydown", key)
      window.removeEventListener("keyup", key)
    }
  }, [blocked, setDrag])
  return space || command
}

/**
 * Coordinate the current pointer gesture and the transient canvas tool.
 *
 * @param editor Active document.
 * @param camera Current canvas transform.
 * @param setCamera Update the viewport without editing the project.
 * @param previewing Whether playback owns the canvas.
 * @returns Pointer handlers and live rendering state.
 */
function usePointer(
  editor: Editor,
  camera: Camera,
  setCamera: (value: Camera) => void,
  previewing: boolean,
): PointerControls {
  const [drag, setDrag] = useState<Gesture | null>(null)
  const [cell, setCell] = useState<Point | null>(null)
  const panHeld: boolean = usePanKeys(!!editor.dialog, setDrag)
  const pan: boolean = panHeld || previewing

  /** Capture the pointer for strokes finishing outside the canvas. */
  function down(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button > RIGHT_BUTTON || !event.isPrimary || drag) return
    event.preventDefault()
    event.currentTarget.focus()
    const gesture: Gesture | null = begin(editor, camera, local(event), {
      pan: pan || event.metaKey || event.ctrlKey || event.button === MIDDLE_BUTTON,
      right: event.button === RIGHT_BUTTON,
      isolate: event.altKey,
    })
    if (!gesture) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setDrag(gesture)
  }

  /** Track cursor coordinates and update the live gesture. */
  function move(event: PointerEvent<HTMLCanvasElement>): void {
    if (!event.isPrimary) return
    const pointer: Point = local(event)
    if (drag?.kind === "pan") {
      setCamera({ ...camera, x: drag.camera.x + pointer.x - drag.start.x, y: drag.camera.y + pointer.y - drag.start.y })
      return
    }
    const next: Point = cellAt(pointer, camera, editor.project.tileSize)
    if (next.x !== cell?.x || next.y !== cell.y) setCell(next)
    if (drag) setDrag(advance(editor, camera, pointer, drag))
  }

  /** Commit the last pointer sample, even after a fast drag. */
  function up(event: PointerEvent<HTMLCanvasElement>): void {
    if (!drag || !event.isPrimary) return
    finish(editor, advance(editor, camera, local(event), drag))
    setDrag(null)
  }
  return {
    drag,
    tool: drag?.kind === "pan" || pan ? "pan" : editor.tool,
    cell,
    events: {
      onContextMenu: (event) => event.preventDefault(),
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerLeave: () => setCell(null),
      onPointerCancel: () => setDrag(null),
    },
  }
}

/**
 * Show the brush only where its current stamp can be added.
 *
 * @param editor Active document and brush.
 * @param pointer Hover location and active gesture.
 * @returns A preview tile for an available cell.
 */
function brushPreview(editor: Editor, { cell, drag, tool }: PointerControls): Tile | undefined {
  const { layer, brush }: Editor = editor
  if (!editor.placing || !cell || drag || tool === "pan" || layer.locked || !layer.visible) return
  const cursor: Tile = {
    ...cell,
    id: CURSOR_ID,
    assetId: brush.id,
    rotation: editor.angle,
    tubeColor: TUBE_IDS.has(brush.id) ? editor.tubeColor : undefined,
  }
  return hasPlacement(layer.tiles, cursor) ? undefined : cursor
}

/**
 * Draw the live document and overlay viewport controls.
 *
 * @param props Current route playback controls.
 * @returns The interactive editor canvas and its tools.
 */
export function Board({ player }: { player: Playback }): ReactElement {
  const editor: Editor = useEditor()
  const { canvas, camera, setCamera, frame, zoom }: CameraControls = useCamera(editor)
  const pointer: PointerControls = usePointer(editor, camera, setCamera, player.active)
  const { drag, cell, events, tool }: PointerControls = pointer
  const ghost: Tile | undefined = brushPreview(editor, pointer)
  const selection: Tile | undefined = drag?.kind === "move" ? drag.tile : !editor.placing ? editor.selected : undefined
  useLayoutEffect(() => {
    const project: Project = preview(editor, drag)
    let request: number | undefined
    /** Draw transient frames without updating React or autosave on every display refresh. */
    function draw(): void {
      render(canvas.current!, {
        media: editor.media,
        grid: editor.grid,
        camera,
        project: player.active ? deliveryFrame(project, player.trips, player.seconds()) : project,
        selection: player.active ? undefined : selection,
        ghost: player.active ? undefined : ghost,
      })
      if (player.running) request = requestAnimationFrame(draw)
    }
    draw()
    return () => {
      if (request !== undefined) cancelAnimationFrame(request)
    }
  }, [camera, drag, editor, selection, ghost, player, canvas])

  return (
    <main className="board">
      <canvas
        aria-label="Isometric canvas"
        ref={canvas}
        tabIndex={0}
        {...events}
        className={drag?.kind === "pan" ? "dragging" : tool}
      />
      <Toolbar tool={tool} />
      <Axes />
      <Transport player={player} />
      <div className="float zoom">
        <IconButton label="Zoom out" icon={Minus} action={() => zoom(camera.zoom / ZOOM_STEP)} />
        <button title="Reset zoom" onClick={() => zoom(1)}>
          {Math.round(camera.zoom * 100)}%
        </button>
        <IconButton label="Zoom in" icon={Plus} action={() => zoom(camera.zoom * ZOOM_STEP)} />
        <span className="separator" />
        <IconButton label="Fit to view" icon={Scan} action={frame} />
      </div>
      {cell && (
        <output className="coords">
          X {cell.x} &nbsp; Y {cell.y}
        </output>
      )}
      {editor.notice && (
        <div role="status" className="float toast">
          {editor.notice}
        </div>
      )}
    </main>
  )
}
