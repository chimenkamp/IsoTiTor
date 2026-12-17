import { useEffect, useMemo, useState, type ReactElement } from "react"
import { Pause, Play, RotateCcw, Route } from "lucide-react"
import { IconButton } from "./controls"
import type { Editor } from "./editor"
import { deliveries, routeState, type Delivery } from "./routes"
import { DEFAULT_TUBE_COLOR, TUBE_COLORS } from "./tubes"
import "./playback.css"

interface Clock {
  elapsed: number
  started?: number
}

export interface Playback {
  trips: Delivery[]
  active: boolean
  running: boolean
  seconds: () => number
  toggle: () => void
  reset: () => void
}

const START: Clock = { elapsed: 0 }
const SECOND_MS: number = 1000
const MONITOR_MS: number = 100

/** Keep preview time out of the editable document and its undo history. */
export function usePlayback(editor: Editor): Playback {
  const trips: Delivery[] = useMemo(() => deliveries(editor.project), [editor.project])
  const [clock, setClock] = useState<Clock>(START)
  const running: boolean = clock.started !== undefined

  /** Read the same monotonic time for the canvas and the aisle indicators. */
  function seconds(): number {
    return clock.elapsed + (clock.started === undefined ? 0 : (performance.now() - clock.started) / SECOND_MS)
  }

  /** Restore selection and the saved grid positions after a preview. */
  function reset(): void {
    setClock(START)
    if (editor.tool === "pan") editor.setTool("select")
  }

  /** Start or resume from the last paused time without modifying any tile. */
  function toggle(): void {
    if (running) {
      setClock({ elapsed: seconds() })
      return
    }
    editor.select(editor.layer.id)
    editor.setTool("pan")
    setClock({ elapsed: clock.elapsed, started: performance.now() })
  }

  useEffect(() => {
    if (clock !== START) reset()
  }, [trips])
  useEffect(() => {
    if (editor.tool !== "pan") setClock(START)
  }, [editor.tool])
  return { trips, active: clock !== START, running, seconds, toggle, reset }
}

/** Put playback next to the canvas only when at least one route is complete. */
export function Transport({ player }: { player: Playback }): ReactElement | null {
  if (!player.trips.length) return null
  return (
    <div className="float transport" role="group" aria-label="Robot playback">
      <button className="primary" onClick={player.toggle}>
        {player.running ? <Pause /> : <Play />}
        {player.running ? "Pause routes" : "Play routes"}
      </button>
      <IconButton icon={RotateCcw} label="Reset routes" disabled={!player.active} action={player.reset} />
    </div>
  )
}

/** Summarize progress on the same color-coded routes as the canvas. */
export function RouteMonitor({ player }: { player: Playback }): ReactElement {
  const [, refresh] = useState<number>(0)
  useEffect(() => {
    if (!player.running) return
    const id: number = window.setInterval(() => refresh((tick) => tick + 1), MONITOR_MS)
    return () => window.clearInterval(id)
  }, [player.running])
  const time: number = player.seconds()
  return (
    <section className="properties monitor">
      <div className="heading">
        <Route />
        <h2>Robot routes</h2>
      </div>
      {player.trips.map((trip, index) => {
        const { progress, status } = routeState(trip, time, index)
        const tint: string = "rgb(" + TUBE_COLORS[trip.path[0].tubeColor ?? DEFAULT_TUBE_COLOR].join(",") + ")"
        return (
          <div key={trip.robot.id} className="trip">
            <div>
              <i style={{ background: tint }} />
              AMR {String(index + 1).padStart(2, "0")} <span>{status}</span>
            </div>
            <div>
              <div style={{ background: tint, width: progress * 100 + "%" }} />
            </div>
          </div>
        )
      })}
      <p>
        {player.active
          ? "Drag to pan. Reset routes to return to the saved positions and edit the layout."
          : "Draw tube arrows of one color from a Pallet AMR to the cell facing a Storage rack. Use a tube bend to turn."}
      </p>
    </section>
  )
}
