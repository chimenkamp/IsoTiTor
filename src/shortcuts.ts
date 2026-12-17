import type { Editor, Tool } from "./editor"
import { useEffect } from "react"

const TOOLS: Record<string, Tool> = { v: "select", h: "pan", t: "stamp", b: "paint", e: "erase" }
const ARROWS: Record<string, [number, number]> = {
  arrowleft: [-1, 0],
  arrowright: [1, 0],
  arrowup: [0, -1],
  arrowdown: [0, 1],
}

/** Handle project commands, including the two levels of stacking shortcuts. */
function command(editor: Editor, key: string, shift: boolean): boolean {
  switch (key) {
    case "arrowleft":
      editor.moveTile(shift ? "back" : "backward")
      break
    case "arrowright":
      editor.moveTile(shift ? "front" : "forward")
      break
    case "z":
      editor.step(shift ? "redo" : "undo")
      break
    case "y":
      editor.step("redo")
      break
    case "s":
      editor.downloadJSON()
      break
    case "d":
      editor.duplicate()
      break
    default:
      return false
  }
  return true
}

/** Ignore text entry, dialogs and range controls while operating the canvas. */
export function editingField(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.matches("input,textarea,select") || target.isContentEditable)
}

/** Route canvas commands without hijacking normal typing or browser shortcuts. */
function handle(editor: Editor, event: KeyboardEvent): boolean {
  if (editor.dialog) return false
  if (editingField(event.target) && !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s")) return false
  const key: string = event.key.toLowerCase()
  if (event.metaKey || event.ctrlKey) return command(editor, key, event.shiftKey)
  if (TOOLS[key]) editor.setTool(TOOLS[key])
  else if (ARROWS[key] && editor.selected) {
    const [dx, dy]: [number, number] = ARROWS[key]
    editor.updateTile({ x: editor.selected.x + dx, y: editor.selected.y + dy })
  } else
    switch (key) {
      case "delete":
      case "backspace":
        editor.removeTile()
        break
      case "r":
        editor.rotate(event.shiftKey ? -1 : 1)
        break
      case "g":
        editor.setGrid(!editor.grid)
        break
      case "?":
        editor.setDialog("shortcuts")
        break
      case "/":
        editor.setPanel("library")
        requestAnimationFrame(() => document.querySelector<HTMLInputElement>("#search")?.focus())
        break
      case "escape":
        editor.setTool("select")
        editor.setPanel(null)
        editor.select(editor.layer.id)
        break
      default:
        return false
    }
  return true
}

/** Keep keyboard actions bound to the latest document and selection. */
export function useShortcuts(editor: Editor): void {
  useEffect(() => {
    /** Suppress the browser default only for an editor action. */
    function key(event: KeyboardEvent): void {
      if (handle(editor, event)) event.preventDefault()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [editor])
}
