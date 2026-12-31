import type { Layers, ScreenCaption } from '../types'
import { readPages, readPreview, screenWords, type ReadLayer } from './layers'
import { readScreens } from './screens'
import { isRecord, list, text } from './steps'

export async function screenCaptions(read: ReadLayer, view: Layers): Promise<ScreenCaption[]> {
  const { node, items } = await readPages(read, view.outcomeId, 'blueprint:ux-mockup', ['part'], view.snapshot)
  if (node.type !== 'blueprint' || node.blueprint !== 'ux-mockup') return []
  return items.filter(p => p.type === 'part' && p.kind === 'screen' && p.blueprint === 'ux-mockup')
    .map(p => ({ id: text(p.id), title: text(p.title), summary: text(p.summary), scenarioIds: list(p.scenarioIds).map(text).filter(Boolean) }))
}

// Old servers only expose the entire prototype to a pane. Graph part IDs
// are opaque. Only a single page in a single pinned file is unambiguous.
async function singlePage(read: ReadLayer, view: Layers, id: string, captions: ScreenCaption[]) {
  const files = view.blueprints?.filter(bp => bp.artifactType === 'ux-mockup')
  const file = files?.[0]
  if (!file?.version || files?.length !== 1 || captions.length !== 1 || captions[0]?.id !== id) return
  const { blueprint } = await read('kanaeru_open_artifact', { outcomeId: view.outcomeId, artifactId: file.artifactId })
  if (!isRecord(blueprint) || !isRecord(blueprint.source) || blueprint.source.artifactId !== file.artifactId ||
    blueprint.source.artifactVersion !== file.version || typeof blueprint.content !== 'string') return
  const doc: unknown = JSON.parse(blueprint.content)
  if (!isRecord(doc) || list(doc.screens).length !== 1) return
  const [page] = await readScreens(blueprint.content)
  return page?.html
}

export async function journeyPage(read: ReadLayer, view: Layers, id: string, captions: ScreenCaption[]) {
  if (view.canDecide || !view.blueprints?.length) return readPreview(read, view, id)
  const html = await singlePage(read, view, id, captions)
  if (!html) return readPreview(read, view, id)
  return { changed: false as const, html, lines: screenWords(html), runsScripts: false }
}
