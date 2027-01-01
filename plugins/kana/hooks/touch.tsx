/**
 * The clear sheet over a mockup's picture on the desktop: it hears a click
 * where it lands, and the keys after it, and hands both to the pane's hook,
 * which does them in the running mockup. It draws nothing of its own.
 */
import type { ClientModule } from 'claude-code'

type Heard = { n: number; x?: number; y?: number; key?: string }
type State = { run: number; n: number; heard: Heard[] }

const touch: ClientModule<{ imageRows: number }, State> = ({ imageRows }, surface) => {
  const { Box } = surface.elements
  const state = surface.state ?? { run: Math.floor(Math.random() * 1e9), n: 0, heard: [] }
  if (!surface.state) surface.setState(state)
  // Listeners replace their predecessors. Bind to this layout so zoom and resize
  // use the same region as the visible image, including fractional cell positions.
  const tell = (one: Omit<Heard, 'n'>) => {
    state.heard = [...state.heard, { n: ++state.n, ...one }].slice(-30)
    surface.post({ run: state.run, heard: state.heard })
  }
  surface.onPointer(e => {
    if (e.type !== 'down' || (e.button && e.button !== 'left') || !surface.columns || !surface.rows) return
    const x = (e.fine?.x ?? e.x + 0.5) / surface.columns
    // A clipped or resized region reports its own dimensions. Otherwise leave
    // the padding below the screenshot out of the hit area and the scale.
    const rows = surface.rows === Math.ceil(imageRows) ? imageRows : surface.rows
    const y = (e.fine?.y ?? e.y + 0.5) / rows
    if (y < 0 || y > 1) return
    tell({ x: Math.min(1, Math.max(0, x)), y })
  })
  surface.onKey(e => {
    if (!e.ctrl && !e.meta) tell({ key: e.key })
  })
  return <Box width="100%" height="100%" />
}
export default touch
