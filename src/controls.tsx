import { useEffect, useMemo, useRef, useState, type ReactNode, type ReactElement } from "react"
import type { LucideIcon } from "lucide-react"
import type { Sprite } from "./media"
import { useEditor } from "./editor"
import { tintedTube } from "./tubes"
import type { TubeColor } from "./types"

interface ButtonProps {
  label: string
  icon: LucideIcon
  action: () => void
  active?: boolean
  disabled?: boolean
  shortcut?: string
  className?: string
}

/** Use the same accessible name for icon controls and hover help. */
export function IconButton({
  label,
  icon: Icon,
  action,
  active,
  disabled,
  shortcut,
  className = "",
}: ButtonProps): ReactElement {
  return (
    <button
      type="button"
      className={"icon " + className}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={action}
      title={shortcut ? label + "  ·  " + shortcut : label}
    >
      <Icon />
    </button>
  )
}

/** Crop previews through a viewBox without modifying the source image or its anchor. */
export function Preview({
  id,
  rotation = 0,
  tubeColor,
}: {
  id: string
  rotation?: number
  tubeColor?: TubeColor
}): ReactElement {
  const sprite: Sprite = useEditor().media.get(id, rotation)
  const { x, y, width, height } = sprite.bounds
  const tint: string | undefined = useMemo(() => tintedTube(sprite, tubeColor)?.toDataURL(), [sprite, tubeColor])
  return (
    <svg className="preview" aria-hidden="true" viewBox={[x, y, width, height].join(" ")}>
      {tint ? (
        <image x={x} y={y} width={width} height={height} href={tint} />
      ) : (
        <image width={sprite.image.naturalWidth} height={sprite.image.naturalHeight} href={sprite.image.src} />
      )}
    </svg>
  )
}

interface MenuProps {
  label: string
  trigger: ReactNode
  children: ReactNode
  className?: string
}

/** Dismiss popovers on action, outside click, or Escape. */
export function Menu({ label, trigger, children, className = "" }: MenuProps): ReactElement {
  const anchor = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<boolean>(false)
  useEffect(() => {
    if (!open) return
    /** Close only when clicking outside the menu and trigger. */
    function outside(event: PointerEvent): void {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false)
    }
    /** Allow keyboard dismissal. */
    function escape(event: KeyboardEvent): void {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", outside)
      document.removeEventListener("keydown", escape)
    }
  }, [open])
  return (
    <div ref={anchor} className={"menu " + className}>
      <button className="trigger" aria-label={label} aria-expanded={open} title={label} onClick={() => setOpen(!open)}>
        {trigger}
      </button>
      {open && (
        <div className="popover" onClick={() => setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  )
}
