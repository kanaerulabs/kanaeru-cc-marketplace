// Only the review graph supplies journey identities, holds and revisions.
// The overview's task list cannot authorize a journey decision.
import { type Json, isRecord, list, text } from './steps'
import type { KanaSelection, KanaBlueprintRow, ReviewTask, Layers, LayerScope, Journey } from '../types'
export type { Layers, LayerScope, Journey, Preview } from '../types'
export type LayerMove = Partial<Pick<Layers, 'tab' | 'taskId' | 'journeyId' | 'page' | 'screen' | 'gallery'>>
export type ReadLayer = (tool: string, args: Json) => Promise<Json>

export const sameSession = (view: LayerScope, selection: Pick<KanaSelection, 'conversationId' | 'kanaSessionId' | 'outcomeId'> | null, server: string) =>
  view.conversationId === selection?.conversationId && view.kanaSessionId === selection.kanaSessionId &&
  view.outcomeId === selection.outcomeId && view.server === server
export const sameLayer = (a: Layers | null, b: Layers) => a && sameSession(a, b, b.server) &&
  a.snapshot === b.snapshot && a.taskId === b.taskId && a.journeyId === b.journeyId && a.tab === b.tab && a.gallery === b.gallery && a.screen === b.screen && a.page === b.page
export const taskOf = (view: Layers) => view.tasks.find(task => task.id === view.taskId)
export const visibleJourneys = (view: Layers) => {
  const journeys = taskOf(view)?.journeys ?? []
  const selected = view.gallery || view.journeyId
  return selected ? journeys.filter(j => j.id === selected) : journeys.slice(view.page * 2, view.page * 2 + 2)
}
export const journeysApproved = (task: ReviewTask) => task.journeys.length > 0 && task.journeys.every(j => j.state === 'approved')
export const canConfirmList = (task?: ReviewTask) => task?.listReviewed === false && task.listReviewReady &&
  task.journeys.length > 0 && task.journeys.every(j => j.holds.every(hold => hold.kind === 'being-written'))
export const canApproveJourney = (j: Journey) => !j.holds.length && (j.state === 'waiting' || j.state === 'sent-back')
const rows = (v: unknown) => list(v).filter(isRecord)
const strings = (v: unknown) => list(v).map(text).filter(Boolean)
const fail = (): never => { throw new Error('Refresh review') }

// A partial page, a stale snapshot or an unreadable record never enables a decision.
export async function readPages(read: ReadLayer, outcomeId: string, scope: string, types: string[], expected?: string) {
  const items: Json[] = []
  let node: Json | undefined
  let snapshot = expected
  let cursor = ''
  const base = { outcomeId, scope, types }
  let remaining = 1_000_000
  for (let page = 0; page < 10; page++) {
    const data = await read('kanaeru_read_review', { ...base, limit: 100, ...(snapshot ? { snapshot } : {}), ...(cursor ? { cursor } : {}) })
    if (data.kind !== 'kanaeru-review' || data.outcomeId !== outcomeId || data.scope !== scope ||
        !/^rs_[0-9a-f]{24}$/.test(text(data.snapshot)) || (snapshot && data.snapshot !== snapshot) || !isRecord(data.children)) fail()
    snapshot = text(data.snapshot)
    const expand = async (value: unknown): Promise<Json> => {
      if (!isRecord(value)) return fail()
      if (value.type !== 'large-record') return value
      if (!isRecord(value.record)) return fail()
      const { index, digest } = value.record
      let json = ''
      for (let part = 0; part < 20; part++) {
        const record = { index, digest, offset: json.length }
        const next = await read('kanaeru_read_review', { ...base, snapshot, record })
        if (next.kind !== 'kanaeru-review-record' || next.outcomeId !== outcomeId || next.scope !== scope ||
          next.snapshot !== snapshot || next.digest !== digest || next.index !== index || next.offset !== json.length ||
          typeof next.json !== 'string' || !next.json || (remaining -= next.json.length) < 0) return fail()
        json += next.json
        if (next.nextOffset === undefined) {
          const decoded: unknown = JSON.parse(json)
          return isRecord(decoded) ? decoded : fail()
        }
        if (next.nextOffset !== json.length) return fail()
      }
      return fail()
    }
    node ??= await expand(data.node)
    const children = data.children
    if (!isRecord(children) || !Array.isArray(children.items)) return fail()
    for (const row of children.items) items.push(await expand(row))
    cursor = text(children.cursor)
    if (!cursor) {
      if (items.length !== children.total) return fail()
      return { node, items, snapshot }
    }
  }
  return fail()
}

const count = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0
const order = ['intent-spec', 'user-journey', 'ux-mockup', 'domain-model', 'state-machine', 'sequence-diagram',
  'data-model', 'api-contract', 'architecture', 'quality-profile', 'tech-stack']
const rank = (type: string) => order.includes(type) ? order.indexOf(type) : order.length

// A reply can omit files or refer to another revision. Use the review's own
// index, reserving reply-only links for older servers and supplemental files.
export function layerBlueprints(view: Layers, rows: KanaBlueprintRow[], name: (type: string) => string): KanaBlueprintRow[] {
  if (!view.blueprints) return rows
  const files = view.blueprints.map(({ artifactType, artifactId, version }) => {
    const known = rows.find(bp => bp.artifactId === artifactId && bp.artifactType === artifactType)
    return known && (!version || version === known.version) ? known :
      { artifactId, artifactType, version, title: name(artifactType), status: '' }
  })
  return [...files, ...rows.filter(row => !order.includes(row.artifactType) && !files.some(bp => bp.artifactId === row.artifactId))]
    .sort((a, b) => rank(a.artifactType) - rank(b.artifactType))
}

function journey(row: Json): Journey {
  if (!Array.isArray(row.holds) || rows(row.holds).length !== row.holds.length) return fail()
  return {
    id: text(row.id), taskId: text(row.taskId), title: text(row.title), actors: strings(row.actors),
    state: text(row.state), holds: rows(row.holds).map(h => ({ kind: text(h.kind), text: text(h.text), blueprints: strings(h.blueprints) })), changed: Boolean(row.approvedBefore),
    feedback: isRecord(row.sentBack) ? text(row.sentBack.note) : '',
    requirements: strings(row.requirements), promises: strings(row.promiseIds),
    screens: strings(row.screenIds), scenarios: strings(row.scenarioIds),
    flow: rows(row.flow).map(p => ({ id: text(p.id), actor: text(p.actor), text: text(p.text) })),
    parts: rows(row.parts).map(p => ({ blueprint: text(p.blueprint), total: count(p.total) })),
  }
}

export async function readLayers(read: ReadLayer, scope: LayerScope, old: Layers | null): Promise<Layers> {
  const { node, items, snapshot } = await readPages(read, scope.outcomeId, 'outcome', ['task', 'journey', 'question'])
  if (node.type !== 'outcome' || node.id !== scope.outcomeId) return fail()
  const journeys = items.filter(i => i.type === 'journey').map(journey)
  const byId = new Map(journeys.map(j => [j.id, j]))
  if (byId.size !== journeys.length || byId.has('')) return fail()
  const tasks = items.filter(i => i.type === 'task').map(task => ({
    id: text(task.id), title: text(task.title), summary: text(task.summary),
    inReview: task.status === 'in-review',
    listReviewReady: task.listReviewReady === true, listReviewed: typeof task.listReviewed === 'boolean' ? task.listReviewed : undefined,
    journeys: strings(task.journeyIds).map(id => {
      const entry = byId.get(id)
      return entry && entry.taskId === task.id ? entry : fail()
    }),
  }))
  const questions = items.filter(i => i.type === 'question').map(q => ({
    id: text(q.id), text: text(q.text), answer: text(q.answer), pending: q.state === 'pending', context: text(q.context),
  }))
  const ordered = tasks.flatMap(task => task.journeys)
  if (ordered.length !== journeys.length || new Set(ordered.map(j => j.id)).size !== journeys.length ||
    tasks.some(task => !task.id) || new Set(tasks.map(task => task.id)).size !== tasks.length) return fail()
  const first = ordered.find(j => j.state === 'waiting' && canApproveJourney(j)) ??
    ordered.find(j => j.holds.some(h => h.kind === 'question')) ?? ordered.find(j => j.state !== 'approved')
  const here = tasks.find(task => task.id === old?.taskId) ?? tasks.find(task => task.id === first?.taskId) ?? tasks[0]
  const keep = old?.snapshot === snapshot && old.taskId === here?.id ? old : null
  return {
    ...scope, snapshot, title: text(node.title), statement: text(node.statement), why: text(node.why),
    blueprints: Array.isArray(node.blueprints) ? rows(node.blueprints).flatMap(bp => {
      const artifactType = text(bp.blueprint)
      return artifactType ? strings(bp.artifactIds).map(artifactId => ({
        artifactId, artifactType, total: count(bp.total),
        version: isRecord(bp.artifactVersions) ? count(bp.artifactVersions[artifactId]) : 0,
      })) : []
    }) : undefined,
    promises: rows(node.promises).map(p => ({ id: text(p.id), text: text(p.text), journeyIds: strings(p.journeyIds) })),
    rules: [...strings(node.mustHold), ...strings(node.rules), ...strings(node.tradeOffs)],
    tasks, questions, tab: old?.tab ?? 'tasks', taskId: here?.id ?? '', journeyId: keep?.journeyId ?? '',
    gallery: keep?.gallery, captions: keep?.captions, screen: keep?.screen ?? 0, previews: keep?.previews ?? {}, scenarios: keep?.scenarios,
    page: keep?.page ?? Math.max(0, Math.floor((here?.journeys.findIndex(j => j.state !== 'approved') ?? 0) / 2)), flags: keep?.flags ?? [],
  }
}

export async function readScenarios(read: ReadLayer, view: Layers, j: Journey) {
  const { node, items } = await readPages(read, view.outcomeId, j.id, ['scenario'], view.snapshot)
  if (node.id !== j.id || node.type !== 'journey' || node.taskId !== j.taskId ||
      items.length !== j.scenarios.length || new Set(items.map(item => item.id)).size !== items.length ||
      items.some(item => item.type !== 'scenario' || item.journeyId !== j.id || !j.scenarios.includes(text(item.id)))) return fail()
  return items.map(item => ({
    id: text(item.id), text: text(item.text), flowPointId: text(item.flowPointId), shownBy: text(item.shownBy),
  }))
}

export async function readPreview(read: ReadLayer, view: Layers, screenId: string) {
  const { snapshot, outcomeId } = view
  const result = await read('kanaeru_read_review_screen', { outcomeId, screenId, snapshot })
  if (result.kind === 'kanaeru-review-changed') return { changed: true as const }
  if (result.kind !== 'kanaeru-review-screen' || result.snapshot !== snapshot || result.screenId !== screenId ||
      result.outcomeId !== outcomeId || !text(result.html)) return fail()
  // Never use raw HTML as a link, Markdown or executable pane markup.
  const html = text(result.html)
  return { changed: false as const, lines: screenWords(html), html, runsScripts: result.runsScripts === true }
}

export function screenWords(html: string) {
  return html.replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, '\n').split('\n').map(text).filter(Boolean).slice(0, 20).map(s => s.slice(0, 160))
}
