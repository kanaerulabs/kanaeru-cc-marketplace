/**
 * A Blueprint as boxes and arrows the pane draws itself.
 *
 * Kana's own pictures are wide and small-lettered: her 32-step user journey
 * could not be read in a pane, and a terminal draws no SVG at all, so there a
 * Blueprint was only text (2026-12-24). This turns the saved content into
 * cards sized by the pane, the same ones on the desktop and in a terminal.
 *
 * A drawing is a way in, never the whole: a card carries the first sentence of
 * a long note and its first rows, and says when there is more. The full text
 * stays under the drawing, and an approval still names the whole revision.
 *
 * Pure: no engine call, no element, no translation.
 */
import { readC4, readD2, readDbml, readJourneys, readSequence, readStates, unmarked, words } from './blueprint-text'
import type { Link, StateMove } from './blueprint-text'
import { isRecord, list, text } from './steps'
import type { Json } from './steps'
import { t } from './text'

import type { DrawnCard, DrawnGroup, DrawnLink, KanaDrawing } from '../types'

/** The drawn screen's height as a share of its width in cells: Kana checks a mockup at 1280 by 900, and a cell is about twice as tall as wide. */
export const SCREEN = { width: 1280, height: 900 }

const ROWS = 8
const NOTE_CHARS = 180

const card = (over: Partial<DrawnCard> & { title: string }): DrawnCard => {
  const rows = over.rows ?? []
  return { tag: '', kind: '', change: '', note: '', links: [], isEnd: false, inner: [], ...over, rows: rows.slice(0, ROWS), moreRows: Math.max(0, rows.length - ROWS) }
}

/** A note's first sentence, cut at a word with `…` when that alone is long. */
export function firstSentence(note: string): string {
  const flat = note.replace(/\s+/g, ' ').trim()
  const end = /^.{20,}?[.!?。！？](?=\s+["'(\[]?[A-Z\u3040-\u9fff]|$)/.exec(flat)?.[0] ?? flat
  if (end.length <= NOTE_CHARS) return end
  const cut = end.slice(0, NOTE_CHARS)
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), NOTE_CHARS - 40)).trimEnd()}…`
}

function journeyGroups(data: Json): DrawnGroup[] {
  const map = readJourneys(data)
  if (!map) return []
  const { journeys, edges, rest } = map
  const headAt = new Map(journeys.flatMap((steps, at) => (steps[0] ? [[steps[0].id, at] as const] : [])))
  const labels = new Map([...journeys.flat(), ...rest].map(step => [step.id, step.label]))
  const plain = (label: string) => label.replace(/^\s*\[[^\]]+\]\s*/, '')
  const tagOf = (label: string) => /^\s*\[([^\]]+)\]/.exec(label)?.[1] ?? ''
  const groups = journeys.map((steps, at): DrawnGroup => {
    const head = steps[0]
    let arrow: string | undefined
    const cards = steps.map((step, position) => {
      const next = steps[position + 1]
      const out = edges.filter(edge => edge.source === step.id)
      const links = out.filter(edge => edge.target !== next?.id)
      // Journeys chained one after the other are read as such: the arrow leaves the whole journey.
      const onward = links.find(edge => headAt.get(edge.target) === at + 1)
      if (onward && arrow === undefined) arrow = onward.label
      return card({
        tag: tagOf(step.label), title: plain(step.label), change: step.change, note: firstSentence(step.description),
        kind: [step.kind === 'journey-decision' ? t('Decision') : '', step.stage, step.actor, step.channel].filter(Boolean).join(' · '),
        links: links.filter(edge => edge !== onward).map(edge => ({
          why: edge.label, change: edge.change,
          to: edge.target === step.id ? '' : tagOf(labels.get(edge.target) ?? '') || plain(labels.get(edge.target) ?? t('an unnamed step')),
        })),
        isEnd: step.kind === 'journey-end',
        ...(next && out.some(edge => edge.target === next.id) ? { arrow: out.filter(edge => edge.target === next.id).map(edge => edge.label).filter(Boolean) } : {}),
      })
    })
    return { title: head ? plain(head.label) : t('Untitled step'), layout: 'flow', cards, ...(arrow === undefined ? {} : { arrow }) }
  })
  if (rest.length) groups.push({ title: t('Steps no journey start reaches'), layout: 'map', cards: rest.map(step => card({ tag: tagOf(step.label), title: plain(step.label), kind: step.actor, change: step.change })) })
  return groups
}

/** One machine's states from its start on, each move an arrow down or a link to another state. */
function stateCards(moves: readonly StateMove[]): DrawnCard[] {
  const all = [...new Set(moves.flatMap(move => [move.from, move.to]))].filter(Boolean)
  const starts = moves.filter(move => !move.from && move.to)
  const order: string[] = []
  const visit = (from: string) => {
    if (!from || order.includes(from)) return
    order.push(from)
    for (const move of moves) if (move.from === from) visit(move.to)
  }
  starts.forEach(move => visit(move.to))
  all.forEach(visit)
  return order.map((state, at) => {
    const out = moves.filter(move => move.from === state)
    const next = order[at + 1]
    const down = out.filter(move => next !== undefined && move.to === next)
    const into = starts.filter(move => move.to === state)
    return card({
      title: state, change: out.find(move => move.change)?.change ?? '',
      links: out.filter(move => move.to && !down.includes(move)).map(move => ({ why: move.why, to: move.to === state ? '' : move.to, change: move.change })),
      isEnd: out.some(move => !move.to),
      ...(down.length ? { arrow: down.map(move => move.why).filter(Boolean) } : {}),
      ...(into.length ? { start: into.map(move => move.why).filter(Boolean) } : {}),
    })
  })
}

function stateGroups(source: string): DrawnGroup[] {
  return (readStates(source)?.groups ?? []).map(group => {
    const cards = stateCards(group.moves)
    return { title: group.title, layout: 'flow' as const, cards: cards.map(state => (state.change || !group.change ? state : { ...state, change: group.change })) }
  })
}

function sequenceGroups(source: string): DrawnGroup[] {
  const model = readSequence(source)
  if (!model?.lines.length) return []
  const cards = model.lines.map((line, at) => {
    const arrow = at < model.lines.length - 1 ? { arrow: [] } : {}
    return 'from' in line ? card({ title: line.what, kind: `${line.from} → ${line.to}`, change: line.change, ...arrow })
      : 'branch' in line ? card({ title: line.what || line.branch, kind: line.what ? line.branch : '', ...arrow })
      : card({ title: line.note, kind: t('Note'), ...arrow })
  })
  return [{ title: t('What happens, in order'), layout: 'flow', cards }]
}

const linksOf = (name: string, links: readonly Link[]): DrawnLink[] =>
  links.filter(link => link.from === name).map(link => ({ why: link.why, to: link.to === name ? '' : link.to, change: link.change }))

function domainGroups(source: string): DrawnGroup[] {
  const model = readD2(source)
  if (!model) return []
  const meaning = new Map(model.meanings.map(item => [text(item.name), text(item.meaning)]))
  const linked = model.links.flatMap(link => [link.from, link.to])
  // A thing D2 only names in a link has no block of its own.
  const bare = [...new Set(linked)].filter(name => !model.parts.some(part => part.name === name))
  const things = [
    ...model.parts.map(part => card({ title: part.name, kind: part.kind, change: part.change, note: firstSentence(meaning.get(part.name) || part.about.join(' ')), rows: part.fields.map(unmarked), links: linksOf(part.name, model.links) })),
    ...bare.map(name => card({ title: name, note: firstSentence(meaning.get(name) ?? ''), links: linksOf(name, model.links) })),
  ]
  const rules = model.rules.map(rule => card({ title: text(rule.id) || text(rule.name), note: firstSentence(text(rule.description)), rows: list(rule.enforcedInvariants).map(text).filter(Boolean) }))
  return [
    { title: t('Things and how they connect'), layout: 'map', cards: things },
    ...(rules.some(rule => rule.rows.length) ? [{ title: t('Rules that always hold'), layout: 'map' as const, cards: rules }] : []),
  ]
}

function architectureGroups(source: string): DrawnGroup[] {
  const model = readC4(source)
  if (!model) return []
  const within = (name: string): DrawnCard[] => model.parts.filter(part => part.inside === name && part.name !== name).map(part =>
    card({ title: part.name, kind: words(part.kind), change: part.change, note: firstSentence(part.about.join(' ')), rows: part.fields, links: linksOf(part.name, model.links), inner: within(part.name) }))
  return [{ title: t('Parts and how they talk'), layout: 'map', cards: within('') }]
}

function dataGroups(source: string): DrawnGroup[] {
  const model = readDbml(source)
  if (!model) return []
  // `users.id` names a column; the card it belongs to is `users`.
  const split = (path: string) => ({ table: path.split('.').slice(0, -1).join('.') || path, column: path.split('.').at(-1) ?? '' })
  const links = model.links.map(link => (link.sign === '←' ? { from: split(link.to), to: split(link.from) } : { from: split(link.from), to: split(link.to) }))
  return [{
    title: t('Tables and how they connect'), layout: 'map',
    cards: model.tables.map(table => card({
      title: table.name, change: table.change, note: firstSentence(table.about),
      rows: table.columns.map(column => `${column.isKey ? '◆ ' : ''}${column.name}${column.type ? `  ${column.type}` : ''}`),
      links: links.filter(link => link.from.table === table.name).map(link => ({ why: link.from.column, to: link.to.table === table.name ? '' : link.to.table, change: '' })),
    })),
  }]
}

const shown = (value: unknown) => text(value).replace(/\s+/g, ' ').trim()

function qualityGroups(data: Json): DrawnGroup[] {
  const metric = (value: unknown) => typeof value === 'number' ? String(value) : shown(value)
  const cards = list(data.dimensions).filter(isRecord).map(item => {
    const current = metric(item.current)
    const target = metric(item.target)
    const weight = metric(item.weight)
    return card({
      title: shown(item.name) || shown(item.id), change: text(item.changeType),
      kind: shown(item.surface), note: firstSentence(shown(item.description)),
      rows: [
        [current && t('Current {0}', current), target && t('Target {0}', target), weight && t('Weight {0}', weight)].filter(Boolean).join(' · '),
        shown(item.slaTarget), list(item.linkedRequirements).map(shown).filter(Boolean).join(' '),
      ].filter(Boolean),
    })
  })
  return cards.length && cards.every(c => c.title) ? [{ title: t('Quality profile'), layout: 'map', cards }] : []
}

function stackGroups(data: Json): DrawnGroup[] {
  const cards = list(data.decisions).filter(isRecord).map(item => {
    const others = list(item.alternatives).map(value => (isRecord(value) ? shown(value.name) || shown(value.choice) : shown(value))).filter(Boolean)
    return card({ title: shown(item.choice) || t('Not chosen'), kind: words(text(item.category)), change: text(item.changeType), note: firstSentence(text(item.rationale)), rows: others.map(other => t('Not chosen: {0}', other)) })
  })
  return cards.length ? [{ title: t('What was chosen'), layout: 'map', cards }] : []
}

function intentGroups(data: Json): DrawnGroup[] {
  const stakes = isRecord(data.stakes) ? data.stakes : {}
  const goal = [card({ title: t('Goal'), note: shown(data.intent), arrow: [] }), card({ title: t('Why'), note: shown(data.why) })].filter(item => item.note)
  const checks = (title: string, rows: string[]): DrawnGroup[] => (rows.length ? [{ title, layout: 'map', cards: rows.map(row => card({ title: row })) }] : [])
  return [
    ...(goal.length ? [{ title: t('Goal'), layout: 'flow' as const, cards: goal }] : []),
    ...checks(t('It works when'), list(data.success).filter(isRecord).map(item => shown(item.statement)).filter(Boolean)),
    ...checks(t('Must hold'), [...list(stakes.nonNegotiable).map(shown), ...list(data.constraints).filter(isRecord).map(item => shown(item.rule))].filter(Boolean)),
    ...checks(t('Kana stops and asks when'), list(data.escalate).filter(isRecord).map(item => shown(item.when)).filter(Boolean)),
  ]
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options']

function apiGroups(data: Json): DrawnGroup[] {
  if (!isRecord(data.paths)) return []
  const cards = Object.entries(data.paths).flatMap(([path, methods]) => (isRecord(methods) ? METHODS.flatMap(method => {
    const operation = methods[method]
    if (!isRecord(operation)) return []
    const responses = isRecord(operation.responses) ? operation.responses : {}
    return [card({
      title: `${method.toUpperCase()} ${path}`, change: text(operation['x-change']), note: firstSentence(text(operation.summary) || text(operation.description)),
      rows: Object.entries(responses).map(([status, response]) => {
        const about = isRecord(response) ? text(response.description) || text(response.$ref).split('/').pop() : ''
        return `${status}${about ? `  ${firstSentence(about)}` : ''}`
      }),
    })]
  }) : []))
  const schemas = isRecord(data.components) && isRecord(data.components.schemas) ? data.components.schemas : {}
  const shapes = Object.entries(schemas).flatMap(([name, schema]) => (isRecord(schema)
    ? [card({ title: name, change: text(schema['x-change']), note: firstSentence(text(schema.description)), rows: Object.keys(isRecord(schema.properties) ? schema.properties : {}) })] : []))
  return [
    ...(cards.length ? [{ title: t('What can be asked'), layout: 'map' as const, cards }] : []),
    ...(shapes.length ? [{ title: t('Data it carries'), layout: 'map' as const, cards: shapes }] : []),
  ]
}

/** The offline viewer cannot load the remote iframe in a URL prototype. */
export function isUrlPrototype(html: unknown): boolean {
  return typeof html === 'string' && /<iframe\b[^<>]*?\ssrc\s*=\s*["']?https?:\/\//i.test(html)
}

function screenGroups(data: Json): DrawnGroup[] {
  return list(data.screens).filter(isRecord).map((screen, at) => {
    const percent = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : undefined)
    const regions = list(screen.deltaMarkers).filter(isRecord).flatMap(marker => {
      const rect = isRecord(marker.rect) ? marker.rect : {}
      const [x, y, w, h] = [percent(rect.x), percent(rect.y), percent(rect.width ?? rect.w), percent(rect.height ?? rect.h)]
      return x === undefined || y === undefined || !w || !h ? [] : [{ title: shown(marker.label) || t('Region'), change: text(marker.changeType), x, y, w, h }]
    })
    const remote = isUrlPrototype(screen.htmlContent)
    const about = firstSentence(text(screen.description) || text(screen.layoutSpec))
    const notice = remote ? t('Open this Blueprint in Kana to use the live prototype.') : ''
    return {
      title: shown(screen.name) || shown(screen.title) || t('Untitled screen'), layout: 'screen' as const, regions,
      screenId: remote ? undefined : text(screen.id) || `screen-${at + 1}`,
      cards: [card({ title: [notice, about].filter(Boolean).join(' '), change: text(screen.changeType) })].filter(item => item.title),
    }
  })
}

const FROM_JSON: Readonly<Record<string, (data: Json) => DrawnGroup[]>> = {
  'user-journey': journeyGroups,
  'quality-profile': qualityGroups,
  'tech-stack': stackGroups,
  'intent-spec': intentGroups,
  'api-contract': apiGroups,
  'ux-mockup': screenGroups,
  exploration: screenGroups,
}
const FROM_CODE: Readonly<Record<string, (source: string) => DrawnGroup[]>> = {
  'domain-model': domainGroups,
  architecture: architectureGroups,
  'state-machine': stateGroups,
  'sequence-diagram': sequenceGroups,
  'data-model': dataGroups,
}

const flat = (cards: readonly DrawnCard[]): DrawnCard[] => cards.flatMap(item => [item, ...flat(item.inner)])

/** The drawing of a Blueprint, or undefined where its kind has none or its content does not read. */
export function drawBlueprint(artifactType: string, content: string): KanaDrawing | undefined {
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    parsed = undefined
  }
  const groups = (isRecord(parsed) ? FROM_JSON[artifactType]?.(parsed) : FROM_CODE[artifactType]?.(content)) ?? []
  const kept = groups.filter(group => group.cards.length || group.screenId)
  if (!kept.length) return undefined
  const cards = flat(kept.flatMap(group => group.cards)).filter(item => item.title)
  return { groups: kept, isAllNew: cards.length > 0 && cards.every(item => item.change === 'added' || !item.change) }
}
