import type { ElementTable, EngineInterface } from 'claude-code'
import type { KanaLive, KanaPicture } from '../types'
import { t } from './text'
import { SCREEN } from './blueprint-draw'
import { pictureLabels } from './picture-words'
import { apart, say } from './translate'

type Els = ReturnType<EngineInterface['ui']['resolve']>
type Picture = Partial<Pick<KanaLive, 'shot' | 'height' | 'width'>>
const PNG = 'data:image/png;base64,'

// Claude Code chooses between the image and its alternative at draw time.
export function screenshotAlt(title: string) {
  return t('{0} · No inline image here. View it in Claude Desktop.', title)
}

// The host draws the original PNG where supported and its alt text elsewhere.
export function terminalPicture(els: Els, picture: Picture, width: number, alt: string, key: string) {
  const { Image } = els as ElementTable<'terminal'>
  if (!Image || !picture.shot?.startsWith(PNG)) return null
  const ratio = (picture.height ?? SCREEN.height) / (2 * (picture.width || SCREEN.width))
  const columns = Math.max(1, Math.floor(Math.min(160, width, 255 / ratio)))
  const rows = Math.max(1, Math.round(columns * ratio))
  return <Image key={key} columns={columns} rows={rows} alt={alt} source={{ png: picture.shot.slice(PNG.length) }} />
}

// Older diagrams have only the server's SVG. Keep its labels even when there
// is no browser to take a screenshot or the capture exceeded the PNG budget.
export function terminalDiagram(els: Els, diagram: KanaPicture, image: Picture | undefined, width: number, alt: string, key: string) {
  const { Text } = els
  const labels = apart(() => pictureLabels(diagram.svg, say))
  return terminalPicture(els, image ?? {}, width, labels || alt, key) ?? (labels ? <Text>{labels}</Text> : null)
}
