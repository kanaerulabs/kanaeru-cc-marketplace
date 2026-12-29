/**
 * A Blueprint's saved text as a person reads it, in Markdown.
 *
 * Kana saves diagrams as code (D2, LikeC4, Mermaid, DBML) and the rest as
 * JSON. The pane showed that code as it was, bookkeeping comments included,
 * and a reviewer could not follow it (2026-12-24). Each kind is read here
 * into plain sections. Reading is best effort, so the last section, Source,
 * always holds the saved text whole: nothing an approval covers is left out.
 *
 * Pure: no `$`, no state.
 */
import { isRecord, list, text } from './steps'
import type { Json } from './steps'
import { t, tr } from './text'

export const words = (value: string) => {
  const spaced = value.replace(/[-_]+/g, ' ').trim()
  return spaced ? spaced[0]!.toUpperCase() + spaced.slice(1) : value
}
/** A Markdown line's plain words, for where no Markdown is drawn. */
export const unmarked = (value: string) => value.replace(/[`*]/g, '')
const fence = (body: string, language = '') => {
  const longest = Math.max(2, ...[...body.matchAll(/`+/g)].map(match => match[0].length))
  const ticks = '`'.repeat(longest + 1)
  return `${ticks}${language}\n${body.trimEnd()}\n${ticks}`
}
const change = (value: unknown) => (['added', 'modified', 'removed'].includes(text(value)) ? ` _(${tr(text(value))})_` : '')
const section = (title: string, blocks: readonly string[], gap = '\n') => (blocks.length ? [`### ${title}\n${blocks.join(gap)}`] : [])
const joined = (sections: readonly string[]) => (sections.length ? sections.join('\n\n') : undefined)

/** `# @change: added`, `%%@change: added%%` and a note's `@change: added` alike. */
const changeIn = (comment: string) => /@change:?\s*(?:changeType=)?(added|modified|removed)\b/.exec(comment)?.[1] ?? ''
const isBookkeeping = (comment: string) => /^\s*@/.test(comment)
const unquoted = (value: string) => {
  const trimmed = value.trim().replace(/;$/, '').trim()
  return /^(["'])[\s\S]*\1$/.test(trimmed) && trimmed.length > 1 ? trimmed.slice(1, -1) : trimmed
}

export type JourneyStep = { id: string; kind: string; label: string; actor: string; channel: string; stage: string; description: string; change: string }
export type JourneyEdge = { source: string; target: string; label: string; change: string }
export type JourneyMap = {
  actors: string[]
  /** Each journey's steps in walking order, its start first. */
  journeys: JourneyStep[][]
  edges: JourneyEdge[]
  /** Steps no journey start reaches. */
  rest: JourneyStep[]
}

export function readJourneys(data: Json): JourneyMap | undefined {
  const phases = new Map(list(data.phases).flatMap(raw => (isRecord(raw) && text(raw.id) ? [[text(raw.id), text(raw.name) || text(raw.label)] as const] : [])))
  const nodes = list(data.nodes).flatMap((raw): JourneyStep[] => {
    if (!isRecord(raw) || !text(raw.id)) return []
    const node = isRecord(raw.data) ? raw.data : {}
    return [{ id: text(raw.id), kind: text(node.kind) || text(raw.type), label: text(node.label) || t('Untitled step'), actor: text(node.actor), channel: text(node.channel),
      stage: phases.get(text(node.phaseId)) ?? '', description: text(node.description), change: text(node.changeType) }]
  })
  if (!nodes.length) return undefined
  const byId = new Map(nodes.map(node => [node.id, node]))
  const edges = list(data.edges).flatMap((raw): JourneyEdge[] => {
    if (!isRecord(raw)) return []
    const edge = isRecord(raw.data) ? raw.data : {}
    return [{ source: text(raw.source), target: text(raw.target), label: text(raw.label) || text(edge.label), change: text(edge.changeType) }]
  })
  // Kana marks a journey's start by its node type or, since 2026-12, by `kind`; a map with neither starts where nothing leads in.
  const marked = nodes.filter(node => node.kind === 'journey-start' || node.kind === 'journey')
  const starts = marked.length ? marked : nodes.filter(node => !edges.some(edge => edge.target === node.id))
  const heads = starts.length ? starts : nodes.slice(0, 1)
  // Journeys link on to each other: a walk stops at the next one's start, or the first would hold them all.
  const isHead = new Set(heads.map(node => node.id))
  const seen = new Set<string>()
  const journeys = heads.map(start => {
    const steps: JourneyStep[] = []
    const queue = [start]
    while (queue.length) {
      const node = queue.shift()!
      if (seen.has(node.id)) continue
      seen.add(node.id)
      steps.push(node)
      for (const edge of edges) if (edge.source === node.id && byId.has(edge.target) && !seen.has(edge.target) && !isHead.has(edge.target)) queue.push(byId.get(edge.target)!)
    }
    return steps
  })
  return {
    actors: list(data.actors).flatMap(raw => (isRecord(raw) && text(raw.name) ? [text(raw.name)] : [])),
    journeys, edges, rest: nodes.filter(node => !seen.has(node.id)),
  }
}

function journeyMarkdown(data: Json): string | undefined {
  const map = readJourneys(data)
  if (!map) return undefined
  const { actors, journeys, edges, rest } = map
  const labels = new Map([...journeys.flat(), ...rest].map(step => [step.id, step.label]))
  const headAt = new Map(journeys.flatMap((steps, at) => (steps[0] ? [[steps[0].id, at] as const] : [])))
  const lines: string[] = []
  if (actors.length) lines.push(t('**Who takes part:** {0}', actors.join(', ')), '')
  journeys.forEach((steps, index) => {
    lines.push(t('### Journey {0}: {1}', index + 1, steps[0]?.label ?? t('Untitled step')))
    // A step of this journey is named by its number: its full words are a line or two away.
    const leadsTo = (why: string, target: string, mark: string) => {
      const at = steps.findIndex(step => step.id === target)
      const label = labels.get(target) ?? t('an unnamed step')
      if (at >= 0) return t('   - {0}goes to step {1}{2}', why, at + 1, mark)
      const journey = headAt.get(target)
      return journey === undefined ? t('   - {0}goes to “{1}”{2}', why, label, mark) : t('   - {0}goes to Journey {1}: {2}{3}', why, journey + 1, label, mark)
    }
    steps.forEach((step, position) => {
      const meta = [step.stage && t('stage {0}', step.stage), step.actor, step.channel && t('on {0}', step.channel)].filter(Boolean).join(' · ')
      lines.push(`${position + 1}. **${step.kind === 'journey-decision' ? t('Decision: {0}', step.label) : step.label}**${change(step.change)}${meta ? ` — ${meta}` : ''}`)
      if (step.description) lines.push(`   ${step.description}`)
      const out = edges.filter(edge => edge.source === step.id)
      const next = steps[position + 1]
      for (const edge of out)
        if (edge.label || edge.target !== next?.id || out.length > 1)
          lines.push(leadsTo(edge.label ? `${edge.label}: ` : '', edge.target, change(edge.change)))
      if (!out.length) lines.push(`   - ${step.kind === 'journey-end' ? t('The journey ends here.') : t('Nothing follows this step.')}`)
    })
    lines.push('')
  })
  if (rest.length) lines.push(t('### Steps no journey start reaches'), ...rest.map(node => `- ${node.label}${change(node.change)}`))
  return lines.join('\n').trim()
}

function techStackMarkdown(data: Json): string | undefined {
  const decisions = list(data.decisions).filter(isRecord)
  if (!decisions.length) return undefined
  return decisions
    .map(decision => {
      const lines = [`### ${tr(words(text(decision.category) || 'decision'))}: ${text(decision.choice) || t('Not chosen')}${change(decision.changeType)}`]
      if (text(decision.rationale)) lines.push(text(decision.rationale))
      const alternatives = list(decision.alternatives).map(text).filter(Boolean)
      if (alternatives.length) lines.push(t('- **Alternatives considered:** {0}', alternatives.join(', ')))
      if (text(decision.tradeoffs)) lines.push(t('- **Trade-offs:** {0}', text(decision.tradeoffs)))
      return lines.join('\n')
    })
    .join('\n\n')
}

function mockupMarkdown(data: Json): string | undefined {
  const screens = list(data.screens).filter(isRecord)
  if (!screens.length) return undefined
  const lines = screens.map((screen, index) => {
    const parts = [t('### Screen {0}: {1}', index + 1, text(screen.name) || text(screen.title) || t('Untitled screen'))]
    for (const about of [screen.description, screen.layoutSpec]) if (text(about)) parts.push(text(about), '')
    const regions = list(screen.regions ?? screen.annotations).filter(isRecord)
    for (const region of regions) parts.push(`- ${text(region.label) || text(region.name) || t('Region')}${text(region.description) ? `: ${text(region.description)}` : ''}`)
    for (const marker of list(screen.deltaMarkers).filter(isRecord)) parts.push(`- ${text(marker.label) || t('Region')}${change(marker.changeType)}`)
    return parts.join('\n')
  })
  return lines.join('\n\n')
}

function intentMarkdown(data: Json): string | undefined {
  const stakes = isRecord(data.stakes) ? data.stakes : {}
  const bullets = (value: unknown) => list(value).map(item => `- ${text(item)}`).filter(line => line !== '- ')
  const known = ['intent', 'why', 'success', 'stakes', 'constraints', 'escalate']
  return joined([
    ...section(t('Goal'), [text(data.intent)].filter(Boolean)),
    ...section(t('Why'), [text(data.why)].filter(Boolean)),
    ...section(t('It works when'), list(data.success).filter(isRecord).map(item => `- ${text(item.statement)}${item.verifiable === false ? ` (${t('cannot be checked directly')})` : ''}`)),
    ...section(t('Must hold'), bullets(stakes.nonNegotiable)),
    ...section(t('Accepted trade-offs'), bullets(stakes.acceptableTradeoffs)),
    ...section(t('Constraints'), list(data.constraints).filter(isRecord).map(item => `- ${text(item.rule)}${item.hard === false ? ` (${t('flexible')})` : ''}`)),
    ...section(t('Kana stops and asks when'), list(data.escalate).filter(isRecord).map(item => `- **${text(item.when)}** ${text(item.action)}`)),
    ...sectionsOf(Object.fromEntries(Object.entries(data).filter(([key]) => !known.includes(key)))),
  ])
}

const refName = (value: unknown) => text(value).split('/').pop() ?? ''

/** A JSON Schema's type in a few words. */
function typeOf(schema: unknown): string {
  if (!isRecord(schema)) return t('anything')
  if (schema.$ref) return `\`${refName(schema.$ref)}\``
  for (const key of ['oneOf', 'anyOf', 'allOf']) if (list(schema[key]).length) return list(schema[key]).map(typeOf).join(key === 'allOf' ? ' + ' : t(' or '))
  if (list(schema.enum).length) return list(schema.enum).map(value => `\`${String(value)}\``).join(t(' or '))
  if (schema.const !== undefined) return `\`${String(schema.const)}\``
  if (schema.type === 'array') return t('list of {0}', typeOf(schema.items))
  const type = Array.isArray(schema.type) ? schema.type.map(String).join(t(' or ')) : text(schema.type)
  return [type || t('anything'), text(schema.format)].filter(Boolean).join(', ')
}

const bodyOf = (value: unknown) => (isRecord(value) && isRecord(value.content) ? Object.values(value.content).filter(isRecord).map(item => typeOf(item.schema)) : [])

function apiMarkdown(data: Json): string | undefined {
  if (!isRecord(data.paths)) return undefined
  const info = isRecord(data.info) ? data.info : {}
  const components = isRecord(data.components) ? data.components : {}
  const shared = (kind: string, value: unknown) => {
    const held = isRecord(components[kind]) ? components[kind] : {}
    const found = isRecord(value) && value.$ref ? held[refName(value.$ref)] : value
    return isRecord(found) ? found : {}
  }
  const endpoints = Object.entries(data.paths).flatMap(([path, methods]) => {
    if (!isRecord(methods)) return []
    return Object.entries(methods).flatMap(([method, operation]) => {
      if (!isRecord(operation) || !['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method)) return []
      const lines = [`#### \`${method.toUpperCase()} ${path}\`${change(operation['x-change'])}`]
      const about = [text(operation.summary), text(operation.description)].filter(Boolean)
      if (about.length) lines.push(about.join('\n\n'), '')
      if (Array.isArray(operation.security) && !operation.security.length) lines.push(`- ${t('Open to anyone, no sign-in needed')}`)
      for (const raw of [...list(methods.parameters), ...list(operation.parameters)]) {
        const parameter = shared('parameters', raw)
        lines.push(`- **${t('Takes')}** \`${text(parameter.name)}\` (${text(parameter.in)}, ${typeOf(parameter.schema)})${parameter.required ? `, ${t('required')}` : ''}${text(parameter.description) ? `: ${text(parameter.description)}` : ''}`)
      }
      const request = shared('requestBodies', operation.requestBody)
      for (const body of bodyOf(request)) lines.push(`- **${t('Sends')}** ${body}${text(request.description) ? `: ${text(request.description)}` : ''}`)
      for (const [status, raw] of Object.entries(isRecord(operation.responses) ? operation.responses : {})) {
        const response = shared('responses', raw)
        const body = bodyOf(response)
        lines.push(`- **${status}**${body.length ? ` → ${body.join(', ')}` : ''}${text(response.description) ? `: ${text(response.description)}` : ''}`)
      }
      return [lines.join('\n')]
    })
  })
  const shapes = Object.entries(isRecord(components.schemas) ? components.schemas : {}).filter((entry): entry is [string, Json] => isRecord(entry[1]))
  return joined([
    ...section(t('About'), [[text(info.title), text(info.version)].filter(Boolean).join(' · '), text(info.description)].filter(Boolean), '\n\n'),
    ...section(t('Endpoints ({0})', endpoints.length), endpoints, '\n\n'),
    ...section(t('Data it carries ({0})', shapes.length), shapes.map(([name, schema]) => {
      const needed = list(schema.required).map(String)
      const fields = Object.entries(isRecord(schema.properties) ? schema.properties : {}).map(([field, value]) =>
        `- \`${field}\`: ${typeOf(value)}${needed.includes(field) ? `, ${t('required')}` : ''}${isRecord(value) && text(value.description) ? `. ${text(value.description)}` : ''}`)
      return [`#### \`${name}\`${change(schema['x-change'])}`, ...(text(schema.description) ? [text(schema.description), ''] : []), ...(fields.length ? fields : [`- ${typeOf(schema)}`])].join('\n')
    }), '\n\n'),
  ])
}

/** What only Kana's own tracking reads; the Source section keeps it. */
const TRACKING = new Set(['_meta', 'schemaVersion', 'taskId', 'taskSlug', 'scopeLevel', 'changeType', 'position'])
const isTracking = (key: string) => TRACKING.has(key) || key.startsWith('x-')

/** JSON as nested bullets. */
function outline(value: unknown, depth = 0): string[] {
  const pad = '  '.repeat(depth)
  const nested = (item: unknown) => isRecord(item) || Array.isArray(item)
  if (Array.isArray(value)) return value.flatMap((item, index) => (nested(item) ? [`${pad}- ${index + 1}.${isRecord(item) ? change(item.changeType) : ''}`, ...outline(item, depth + 1)] : [`${pad}- ${String(item)}`]))
  if (isRecord(value)) return Object.entries(value).flatMap(([key, item]) =>
    isTracking(key) ? [] : nested(item) ? [`${pad}- **${words(key)}**`, ...outline(item, depth + 1)] : [`${pad}- **${words(key)}:** ${String(item)}`])
  return [`${pad}${String(value)}`]
}

/** One section per top-level key; the plain values lead in one of their own. */
function sectionsOf(data: Json): string[] {
  const entries = Object.entries(data).filter(([key]) => !isTracking(key))
  const plain = entries.filter(([, value]) => !isRecord(value) && !Array.isArray(value))
  return [
    ...section(t('Summary'), outline(Object.fromEntries(plain))),
    ...entries.flatMap(([key, value]) => (isRecord(value) || Array.isArray(value) ? section(words(key.replace(/([a-z])([A-Z])/g, '$1 $2')), outline(value)) : [])),
  ]
}

/** D2's lines with a block written on one line (`Loan: { shape: class; id: int }`) opened up, quotes and comments left alone. */
const d2Lines = (source: string) => source.split('\n').flatMap(line =>
  line.trim().startsWith('#') ? [line] : line.replace(/"(?:\\.|[^"\\])*"|[{};]/g, mark => (mark === '{' ? '{\n' : mark === '}' ? '\n}\n' : mark === ';' ? '\n' : mark)).split('\n'))

export type Part = { name: string; kind: string; change: string; inside: string; about: string[]; fields: string[]; actions: string[] }
export type Link = { from: string; to: string; why: string; change: string }

/** D2: `Book: { … }` things, `Book -> Loan: "…"` links, and Kana's comments about them. */
export function readD2(source: string): { parts: Part[]; links: Link[]; meanings: Json[]; rules: Json[]; notes: string[] } | undefined {
  const parts: Part[] = []
  const links: Link[] = []
  const meanings: Json[] = []
  const rules: Json[] = []
  const notes: string[] = []
  const open: (Part | undefined)[] = []
  let changed = ''
  for (const raw of d2Lines(source)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('#')) {
      const comment = line.replace(/^#+\s*/, '')
      const record = /^@kana-(vocabulary|aggregate-canvas):\s*(\{.*\})\s*$/.exec(comment)
      if (record) {
        try {
          const parsed: unknown = JSON.parse(record[2]!)
          if (isRecord(parsed)) (record[1] === 'vocabulary' ? meanings : rules).push(parsed)
        } catch {
          // Kept in Source.
        }
      } else if (changeIn(comment)) changed = changeIn(comment)
      else if (comment && !isBookkeeping(comment)) notes.push(comment)
      continue
    }
    if (line === '}') {
      open.pop()
      continue
    }
    const link = /^(.+?)\s*(<->|->|<-|--)\s*([^:{]+?)\s*(?::\s*(.*?))?\s*(\{)?$/.exec(line)
    if (link && !/^"/.test(line)) {
      const [from, to] = link[2] === '<-' ? [link[3]!, link[1]!] : [link[1]!, link[3]!]
      links.push({ from: unquoted(from), to: unquoted(to), why: unquoted(link[4] ?? ''), change: changed })
      changed = ''
      if (link[5]) open.push(undefined)
      continue
    }
    const inside = open.at(-1)
    const block = /^("[^"]+"|[^:]+?)\s*(?::\s*(.*?))?\s*\{$/.exec(line)
    if (block) {
      const isStyle = /^(style|classes|vars)$/.test(block[1]!)
      const part: Part = { name: unquoted(block[2] || block[1]!), kind: '', change: changed, inside: inside?.name ?? '', about: [], fields: [], actions: [] }
      if (!isStyle) parts.push(part)
      open.push(isStyle ? undefined : part)
      changed = ''
      continue
    }
    const field = /^("[^"]+"|[^:]+?)\s*:\s*(.*)$/.exec(line)
    if (!field) continue
    const [name, value] = [unquoted(field[1]!), unquoted(field[2]!)]
    if (!open.length) parts.push({ name: value || name, kind: '', change: changed, inside: '', about: [], fields: [], actions: [] })
    else if (!inside || /^(shape|style|direction|near|width|height|icon|class|link)\b/.test(name)) continue
    else if (/^[+\-#~]?\w+\(.*\)$/.test(name)) inside.actions.push(`\`${name.replace(/^[+\-#~]/, '')}\`${value && value !== 'void' ? ` → ${value}` : ''}`)
    else inside.fields.push(`\`${name}\`: ${value}`)
    if (!open.length) changed = ''
  }
  return parts.length || links.length ? { parts, links, meanings, rules, notes } : undefined
}

function d2Markdown(source: string): string | undefined {
  const model = readD2(source)
  if (!model) return undefined
  const { parts, links, meanings, rules, notes } = model
  const meaningOf = (name: string) => meanings.find(item => text(item.name) === name)
  const used = new Set<Json>()
  const things = parts.map(part => {
    const meaning = meaningOf(part.name)
    if (meaning) used.add(meaning)
    return [
      `#### ${part.name}${change(part.change)}`,
      ...(meaning ? [text(meaning.meaning), ''] : []),
      ...(part.inside ? [`- ${t('Inside {0}', part.inside)}`] : []),
      ...part.fields.map(field => `- ${field}`),
      ...part.actions.map(action => `- **${t('Can')}** ${action}`),
    ].join('\n')
  })
  const lists = (rule: Json, key: string, title: string) => (list(rule[key]).length ? [`**${title}**`, ...list(rule[key]).map(item => `- ${text(item)}`), ''] : [])
  return joined([
    ...section(t('Things ({0})', things.length), things, '\n\n'),
    ...section(t('How they connect ({0})', links.length), links.map(connection)),
    ...section(t('Rules'), rules.map(rule => [
      `#### ${text(rule.id)}`, ...(text(rule.description) ? [text(rule.description), ''] : []),
      ...lists(rule, 'enforcedInvariants', t('Always true')), ...lists(rule, 'handledCommands', t('What can be asked of it')),
      ...lists(rule, 'createdEvents', t('What it reports')), ...lists(rule, 'stateTransitions', t('How it changes')),
    ].join('\n').trim()), '\n\n'),
    ...section(t('Words used'), meanings.filter(item => !used.has(item)).map(item => `- **${text(item.name)}**: ${text(item.meaning)}`)),
    ...section(t('Notes'), notes.map(note => (note.startsWith('- ') ? note : `\n${note}\n`))),
  ])
}

const connection = (link: Link) => `- **${link.from}** → **${link.to}**${link.why ? `: ${link.why}` : ''}${change(link.change)}`

/** LikeC4: elements with a description and a technology, and the relationships between them. */
export function readC4(source: string): { parts: (Part & { id: string })[]; links: Link[]; views: string[] } | undefined {
  const model = /\bmodel\s*\{([\s\S]*)/.exec(source)?.[1]
  if (!model) return undefined
  const parts: (Part & { id: string })[] = []
  const links: Link[] = []
  const views: string[] = []
  const open: ((Part & { id: string }) | undefined)[] = []
  const found = /\/\/[^\n]*|#[^\n]*|'''([\s\S]*?)'''|(?:[^'"\n{}]|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")+|[{}]/g
  let changed = ''
  let last: (Part & { id: string }) | undefined
  let isView = false
  const value = (line: string) => unquoted(/('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")\s*$/.exec(line)?.[1] ?? '').replace(/\\(['"])/g, '$1')
  for (const match of model.matchAll(found)) {
    const line = match[0].trim()
    if (!line) continue
    if (line.startsWith('//') || line.startsWith('#')) {
      changed = changeIn(line) || changed
      continue
    }
    if (line === '{') {
      open.push(last)
      last = undefined
      continue
    }
    if (line === '}') {
      open.pop()
      last = undefined
      continue
    }
    const inside = open.at(-1)
    if (/^views$/.test(line)) isView = true
    const link = /^([\w.-]+?)\s*(?:->|-\[[^\]]*\]->)\s*([\w.-]+)/.exec(line)
    const element = /^([\w-]+)\s*=\s*(\w+)\b/.exec(line)
    if (isView) {
      if (/^title\s/.test(line)) views.push(value(line))
    } else if (link) {
      links.push({ from: link[1]!, to: link[2]!, why: value(line), change: changed })
      changed = ''
    } else if (element) {
      last = { id: element[1]!, name: value(line) || element[1]!, kind: element[2]!, change: changed, inside: inside?.name ?? '', about: [], fields: [], actions: [] }
      parts.push(last)
      changed = ''
    } else if (inside && /^description\b/.test(line)) inside.about.push(match[1] ?? value(line))
    else if (inside && /^technology\b/.test(line)) inside.fields.push(value(line))
  }
  if (!parts.length) return undefined
  const named = (id: string) => parts.find(part => part.id === id.split('.').pop())?.name ?? id
  return { parts, links: links.map(link => ({ ...link, from: named(link.from), to: named(link.to) })), views }
}

function c4Markdown(source: string): string | undefined {
  const model = readC4(source)
  if (!model) return undefined
  const { parts, links, views } = model
  return joined([
    ...section(t('Parts ({0})', parts.length), parts.map(part => [
      `#### ${part.name}${change(part.change)}`,
      ...part.about.flatMap(about => [about, '']),
      `- ${[words(part.kind), part.inside && t('Inside {0}', part.inside)].filter(Boolean).join(' · ')}`,
      ...part.fields.map(field => `- **${t('Built with')}** ${field}`),
    ].join('\n')), '\n\n'),
    ...section(t('How they connect ({0})', links.length), links.map(connection)),
    ...section(t('Views'), views.map(view => `- ${view}`)),
  ])
}

export type StateMove = { from: string; to: string; why: string; change: string }
export type StateGroup = { title: string; change: string; moves: StateMove[] }

/** Mermaid's state diagram: its outer states with their moves, `''` standing for the start and the end. */
export function readStates(source: string): { groups: StateGroup[]; notes: string[] } | undefined {
  if (!/^\s*stateDiagram/m.test(source)) return undefined
  const lines = source.split('\n').map(line => line.trim()).filter(Boolean)
  const names = new Map<string, string>()
  for (const line of lines) {
    const alias = /^state\s+"([^"]+)"\s+as\s+([\w-]+)/.exec(line)
    const described = /^([\w-]+)\s*:\s*(.+)$/.exec(line)
    if (alias) names.set(alias[2]!, alias[1]!)
    else if (described) names.set(described[1]!, described[2]!)
  }
  const named = (id: string) => (id === '[*]' ? '' : (names.get(id) ?? id))
  const groups: StateGroup[] = [{ title: t('States'), change: '', moves: [] }]
  const open: number[] = [0]
  const notes: string[] = []
  let changed = ''
  for (const line of lines) {
    if (line.startsWith('%%')) {
      const comment = line.replace(/^%%\s*|\s*%%$/g, '')
      changed = changeIn(comment) || changed
      if (comment && !isBookkeeping(comment)) notes.push(comment)
      continue
    }
    const block = /^state\s+(?:"[^"]+"\s+as\s+)?([\w-]+)\s*\{$/.exec(line)
    if (block) {
      groups.push({ title: named(block[1]!), change: changed, moves: [] })
      open.push(groups.length - 1)
      changed = ''
    } else if (line === '}') open.pop()
    const move = /^(\[\*\]|[\w-]+)\s*-->\s*(\[\*\]|[\w-]+)\s*(?::\s*(.*))?$/.exec(line)
    if (!move) continue
    // Inside a group the mark is the group's own.
    groups[open.at(-1) ?? 0]!.moves.push({ from: named(move[1]!), to: named(move[2]!), why: move[3] ?? '', change: open.length > 1 ? '' : changed })
    changed = ''
  }
  return { groups: groups.filter(group => group.moves.length), notes }
}

/** One section per outer state, one line per move. */
function stateMarkdown(source: string): string | undefined {
  const model = readStates(source)
  if (!model) return undefined
  const said = ({ from, to, why, change: mark }: StateMove) =>
    `- ${!from ? t('Starts as **{0}**', to) : !to ? t('Ends at **{0}**', from) : from === to ? t('Stays **{0}**', from) : `**${from}** → **${to}**`}${why ? `: ${why}` : ''}${change(mark)}`
  return joined([...model.groups.flatMap(group => section(`${group.title}${change(group.change)}`, group.moves.map(said))), ...section(t('Notes'), model.notes.map(note => `- ${note}`))])
}

/** One line of a sequence: a message, or words between messages (a branch or a note). */
export type SequenceLine = { from: string; to: string; what: string; change: string } | { branch: string; what: string } | { note: string }

/** Mermaid's sequence diagram: who takes part, then every message in order. */
export function readSequence(source: string): { who: string[]; lines: SequenceLine[] } | undefined {
  if (!/^\s*sequenceDiagram/m.test(source)) return undefined
  const names = new Map<string, string>()
  const lines: SequenceLine[] = []
  let changed = ''
  for (const raw of source.split('\n')) {
    const line = raw.trim()
    if (line.startsWith('%%')) {
      changed = changeIn(line) || changed
      continue
    }
    const who = /^(?:create\s+)?(?:participant|actor)\s+(\S+)(?:\s+as\s+(.+))?$/.exec(line)
    const message = /^(\S+?)\s*(?:<<)?--?(?:>>|>|x|\))\s*[+-]?\s*([^\s:]+)\s*:\s*(.*)$/.exec(line)
    const branch = /^(alt|else|opt|loop|par|and|critical|option|break)\b\s*(.*)$/.exec(line)
    const note = /^note\s+[^:]+:\s*(.*)$/i.exec(line)
    const named = (id: string) => names.get(id) ?? id
    if (who) names.set(who[1]!, who[2] ?? who[1]!)
    else if (message) {
      lines.push({ from: named(message[1]!), to: named(message[2]!), what: message[3]!, change: changed })
      changed = ''
    } else if (branch) lines.push({ branch: words(branch[1]!), what: branch[2]! })
    else if (note) lines.push({ note: note[1]! })
  }
  return { who: [...names.values()], lines }
}

function sequenceMarkdown(source: string): string | undefined {
  const model = readSequence(source)
  if (!model) return undefined
  let count = 0
  const steps = model.lines.flatMap(line =>
    'from' in line ? [`${++count}. **${line.from}** → **${line.to}**: ${line.what}${change(line.change)}`]
    : 'branch' in line ? ['', `**${line.branch}** ${line.what}`, '']
    : ['', `_${line.note}_`, ''])
  return joined([...section(t('Who takes part'), model.who.map(name => `- ${name}`)), ...section(t('What happens, in order'), steps)])
}

/** A DBML setting list cut at its commas, those in quotes and brackets kept. */
const settingsOf = (value: string) => (value.match(/(?:'(?:\\.|[^'\\])*'|"[^"]*"|`[^`]*`|[^,'"`])+/g) ?? []).map(item => item.trim()).filter(Boolean)
const RELATION: Record<string, string> = { '>': '→', '<': '←', '-': '↔', '<>': '↔' }

/** DBML: each table with its columns in words, then what refers to what. */
export type DbTable = { name: string; change: string; about: string; columns: { name: string; type: string; isKey: boolean }[]; lines: string[] }

export function readDbml(source: string): { tables: DbTable[]; links: { from: string; sign: string; to: string }[]; notes: string[] } | undefined {
  const tables: DbTable[] = []
  const links: { from: string; sign: string; to: string }[] = []
  const notes: string[] = []
  let table: (DbTable & { isIndex: boolean; isEnum: boolean }) | undefined
  const refer = (from: string, sign: string, to: string) => links.push({ from, sign: RELATION[sign] ?? '→', to })
  const described = (settings: string, column = '') => {
    const words: string[] = []
    let note = ''
    for (const item of settingsOf(settings)) {
      const [key = '', ...rest] = item.split(':')
      const value = rest.join(':').trim()
      const name = key.trim().toLowerCase()
      const reference = name === 'ref' ? /^(<>|[<>-])\s*(.+)$/.exec(value) : null
      if (reference) {
        words.push(t('refers to `{0}`', reference[2]))
        refer(column, reference[1]!, reference[2]!)
      } else if (name === 'note') note = unquoted(value).replace(/\\n/g, '\n').replace(/\\'/g, "'")
      else if (name === 'pk' || name === 'primary key') words.push(t('the key'))
      else if (name === 'increment') words.push(t('numbered automatically'))
      else if (name === 'not null') words.push(t('required'))
      else if (name === 'null') words.push(t('may be empty'))
      else if (name === 'unique') words.push(t('no two alike'))
      else if (name === 'default') words.push(t('starts as {0}', value))
      else words.push(value ? `${name} \`${unquoted(value)}\`` : name)
    }
    return { words: words.join(', '), note }
  }
  for (const raw of source.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('//')) {
      const comment = line.replace(/^\/+\s*/, '')
      if (comment && !isBookkeeping(comment)) notes.push(comment)
      continue
    }
    if (line === '}') {
      if (table?.isIndex) table.isIndex = false
      else if (table) {
        const { isIndex: _index, isEnum: _enum, ...read } = table
        tables.push(read)
        table = undefined
      }
      continue
    }
    const opened = /^(Table|Enum)\s+("?[\w.]+"?)(?:\s+as\s+\w+)?\s*(?:\[(.*)\])?\s*\{$/i.exec(line)
    if (opened) {
      const { note } = described(opened[3] ?? '')
      const about = note.split('\n').filter(item => item.trim() && !isBookkeeping(item))
      table = { name: unquoted(opened[2]!), change: changeIn(note), about: about.join(' '), columns: [], isIndex: false, isEnum: opened[1]!.toLowerCase() === 'enum', lines: [`#### \`${unquoted(opened[2]!)}\`${change(changeIn(note))}`, ...(about.length ? [about.join(' '), ''] : [])] }
      continue
    }
    const reference = /^Ref\b[^:]*:\s*([\w."]+)\s*(<>|[<>-])\s*([\w."]+)/i.exec(line)
    if (reference) refer(reference[1]!, reference[2]!, reference[3]!)
    if (!table) continue
    if (/^indexes\s*\{$/i.test(line)) {
      table.isIndex = true
      continue
    }
    const note = /^Note\s*:\s*(.+)$/i.exec(line)
    if (note) {
      table.lines.push(`- ${unquoted(note[1]!)}`)
      continue
    }
    const row = table.isIndex || table.isEnum ? /^(\([^)]*\)|\S+)()\s*(?:\[(.*)\])?$/.exec(line) : /^("[^"]+"|\S+)\s+([^[]+?)\s*(?:\[(.*)\])?$/.exec(line)
    if (!row) continue
    const said = described(row[3] ?? '', `${table.name}.${unquoted(row[1]!)}`)
    const about = [row[2], said.words].filter(Boolean).join(', ')
    const plain = unquoted(row[1]!).replace(/^\(|\)$/g, '')
    const name = `\`${plain}\``
    if (!table.isIndex) table.columns.push({ name: plain, type: row[2] ?? '', isKey: settingsOf(row[3] ?? '').some(item => /^(pk|primary key)$/i.test(item)) })
    table.lines.push(`- ${table.isIndex ? t('Looked up by {0}', name) : name}${about ? `: ${about}` : ''}${said.note ? `. ${said.note.replace(/\n/g, ' ')}` : ''}`)
  }
  return tables.length ? { tables, links, notes } : undefined
}

function dbmlMarkdown(source: string): string | undefined {
  const model = readDbml(source)
  if (!model) return undefined
  const { tables, links, notes } = model
  return joined([
    ...section(t('Tables ({0})', tables.length), tables.map(table => table.lines.join('\n')), '\n\n'),
    ...section(t('How they connect ({0})', links.length), links.map(link => `- \`${link.from}\` ${link.sign} \`${link.to}\``)),
    ...section(t('Notes'), notes.map(note => `- ${note}`)),
  ])
}

const JSON_READERS: Readonly<Record<string, (data: Json) => string | undefined>> = {
  'user-journey': journeyMarkdown,
  'tech-stack': techStackMarkdown,
  'ux-mockup': mockupMarkdown,
  exploration: mockupMarkdown,
  'intent-spec': intentMarkdown,
  'api-contract': apiMarkdown,
}
const CODE_READERS: Readonly<Record<string, { read: (source: string) => string | undefined; language: string }>> = {
  'domain-model': { read: d2Markdown, language: 'd2' },
  architecture: { read: c4Markdown, language: '' },
  'state-machine': { read: stateMarkdown, language: 'mermaid' },
  'sequence-diagram': { read: sequenceMarkdown, language: 'mermaid' },
  'data-model': { read: dbmlMarkdown, language: '' },
}

/** A Blueprint's text as a person reviews it in the pane: readable sections, then the saved text whole. */
export function blueprintMarkdown(artifactType: string, content: string): string {
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    parsed = undefined
  }
  const code = CODE_READERS[artifactType]
  const drawn = isRecord(parsed) ? JSON_READERS[artifactType]?.(parsed) ?? joined(sectionsOf(parsed)) : code?.read(content)
  if (drawn) return `${drawn}\n\n### ${t('Source')}\n${fence(content, isRecord(parsed) ? 'json' : code?.language)}`
  if (code && content.trim()) return fence(content, code.language)
  return content.trim() || t('_This revision has no text._')
}
