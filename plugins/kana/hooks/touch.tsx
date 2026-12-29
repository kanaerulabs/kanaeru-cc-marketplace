/**
 * The clear sheet over a mockup's picture on the desktop: it hears a click
 * where it lands, and the keys after it, and hands both to the pane's hook,
 * which does them in the running mockup. It draws nothing of its own.
 */
import type { ClientModule } from 'claude-code'

type Heard = { n: number; x?: number; y?: number; key?: string }
type State = { run: number }

const touch: ClientModule<{ screen?: string }, State> = (_props, surface) => {
  const { Box } = surface.elements
  if (!surface.state) {
    const run = Math.floor(Math.random() * 1e9)
    // Only the newest message of a frame arrives, so each repeats the last few and the hook skips what it had.
    let heard: Heard[] = []
    let n = 0
    const tell = (one: Omit<Heard, 'n'>) => {
      heard = [...heard, { n: ++n, ...one }].slice(-30)
      surface.post({ run, heard })
    }
    surface.onPointer(e => {
      if (e.type !== 'down' || (e.button && e.button !== 'left')) return
      // The sheet's last, unfinished cell is not counted in its size; on average it is half of one.
      const [x, y] = [(e.fine?.x ?? e.x + 0.5) / (surface.columns + 0.5), (e.fine?.y ?? e.y + 0.5) / (surface.rows + 0.5)]
      tell({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) })
    })
    surface.onKey(e => {
      if (!e.ctrl && !e.meta) tell({ key: e.key })
    })
    surface.setState({ run })
  }
  return <Box width="100%" height="100%" />
}
export default touch
