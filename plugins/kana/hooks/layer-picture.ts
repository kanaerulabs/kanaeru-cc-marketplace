import type { KanaBlueprintRow } from '../types'
import { pictureForTerminal, serverName, type Port } from './client'
import { payload, readPicture } from './kana'
import { sameLayer, sameSession, type Layers } from './layers'

export function pictureRows(view: Layers, files: KanaBlueprintRow[], types: readonly string[]) {
  if (view.stale) return []
  // Reply-only titles and old graphs without revisions can still open the full review.
  return files.filter(bp => bp.version > 0 && types.includes(bp.artifactType) && view.blueprints?.some(row =>
    row.artifactId === bp.artifactId && row.artifactType === bp.artifactType && row.version === bp.version))
    .sort((a, b) => types.indexOf(a.artifactType) - types.indexOf(b.artifactType))
}

let sequence = 0
export async function loadLayerPicture(P: Port, view: Layers, section: string, bp: KanaBlueprintRow, terminal: boolean) {
  const current = async () => sameSession(view, await P.state.selection.get(), await serverName(P)) &&
    (await P.state.expanded.get()).includes(section)
  if (!await current().catch(() => false)) return
  const request = ++sequence
  const item = { section, artifactId: bp.artifactId, version: bp.version, request }
  const held = await P.state.layers.set(row => row && sameLayer(row, view) && !row.stale
    ? { ...row, inlinePicture: { ...item, loading: true } } : row)
  if (held?.inlinePicture?.request !== request) return
  const result: Layers['inlinePicture'] = { ...item }
  try {
    const tool = 'kanaeru_render_blueprint_artifact'
    const data = payload(await P.mcp(view.server, tool, { outcomeId: view.outcomeId, artifactId: bp.artifactId }), tool)
    if ((data.outcomeId === undefined || data.outcomeId === view.outcomeId) &&
        (data.artifactType === undefined || data.artifactType === bp.artifactType)) {
      const { picture } = readPicture(data, { ...bp, outcomeId: view.outcomeId, phase: bp.phase ?? '', markdown: '' })
      if (picture && terminal) result.live = await pictureForTerminal(P, picture)
      else result.picture = picture
    }
  } catch {
    // A preview failure leaves the full review available and offers an inline retry.
  }
  const visible = await current().catch(() => false)
  await P.state.layers.set(row => {
    if (row?.inlinePicture?.request !== request) return row
    // Moving to another tab can retain the same Layers object. Never leave a spinner behind.
    return { ...row, inlinePicture: visible && sameLayer(row, view) && !row.stale ? result : undefined }
  })
}
