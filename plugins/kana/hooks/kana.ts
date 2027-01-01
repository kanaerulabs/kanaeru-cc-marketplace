// Pure reading of Kana's client MCP results, and the exact arguments the
// pane sends back. No `$`, no state: everything here is a function of what
// the server answered, so the pane, the commands and the tests share it.
//
// The shapes mirror packages/client-mcp-app (contextual-components.tsx,
// session-turn.ts, session-questions.ts, main.ts), the MCP App card Kana
// shows in claude.ai. A decision the pane sends carries the same tool, the
// same fields and the same digests that card sends.

import type {
  KanaBlueprint,
  KanaBlueprintRow,
  KanaChat,
  KanaDelivery,
  KanaHumanAction,
  KanaGap,
  KanaHumanActionKind,
  KanaJourney,
  KanaMessage,
  KanaOverviewOutcome,
  KanaPicture,
  KanaQuestion,
  KanaRound,
  KanaSelection,
  KanaSession,
  KanaSessions,
  KanaTaskJourneys,
  KanaTurn,
  KanaWorkspace,
  KanaWorkspaces,
} from '../types'
import { drawBlueprint } from './blueprint-draw'
import { blueprintMarkdown, words } from './blueprint-text'
import { internalReview, isRecord, list, readMessageStep, readSessionSteps, talkSteps, text } from './steps'
import type { Json } from './steps'
import { decisionTitle, t, tr } from './text'
import type { TextKey } from './text'
import { say } from './translate'

export { isRecord, list, text }
export type { Json }
export type McpResult = {
  content?: readonly { type: string; text?: string }[]
  isError?: boolean
  structuredContent?: unknown
  _meta?: unknown
}

const DIGEST = /^[a-f0-9]{64}$/

/**
 * The tools only a person's click may call: every tool the client server
 * marks app-only (`_meta.ui.visibility: ['app']`), the MCP App's lane.
 * apps/kanaeru-orchestrator/backend/test/unit/interface-adapters/mcp/
 * kanaeru-client-claude-code-mod-parity.spec.ts holds this list equal to the
 * app-only tools the client server lists for an MCP Apps host.
 */
export const HUMAN_ONLY_TOOLS = [
  'kanaeru_prepare_review_decision',
  'kanaeru_submit_review_decision',
  'kanaeru_read_review_screen',
  'kanaeru_prepare_human_action',
  'kanaeru_submit_human_action',
  'kanaeru_prepare_blueprint_approval',
  'kanaeru_approve_blueprint',
  'kanaeru_prepare_blueprint_save',
  'kanaeru_save_blueprint',
  'kanaeru_save_blueprint_v2',
  'kanaeru_read_app_capabilities',
  'kanaeru_search_mentions',
  'kanaeru_read_settings',
  'kanaeru_update_settings',
] as const

/** `mcp__<server>__<tool>` names one of the human-only tools on any server. */
export function isHumanOnlyToolName(name: string): boolean {
  const tool = /^mcp__.+__([a-z0-9_]+)$/.exec(name)?.[1]
  return tool !== undefined && (HUMAN_ONLY_TOOLS as readonly string[]).includes(tool)
}

/** The server spelling `$.mcp.call` takes, read off a listed tool name. */
export function serverOfTool(name: string, tool: string): string | undefined {
  const suffix = `__${tool}`
  return name.startsWith('mcp__') && name.endsWith(suffix) ? name.slice(5, -suffix.length) || undefined : undefined
}

/**
 * The server to read Kana from, among the listed ones. The kept server wins
 * while it is listed. Without it, a kept Workspace id belongs to one Kana only,
 * so each server is asked whether it knows that Workspace and the first, in
 * listed order, that does is taken. With nothing to ask, or no server knowing
 * it, the first listed is taken as before.
 */
export async function findServer(
  names: readonly string[],
  kept: string,
  knows?: (server: string) => Promise<boolean>,
): Promise<string | undefined> {
  if (kept && names.includes(kept)) return kept
  if (!knows || names.length < 2) return names[0]
  const answers = await Promise.all(names.map(name => knows(name).catch(() => false)))
  return names[answers.indexOf(true)] ?? names[0]
}

/** A tool result's text as sent. */
export const wordsOf = (result: McpResult) => (result.content ?? []).map(block => (block.type === 'text' ? block.text ?? '' : '')).join('\n').trim()

/** A tool result's data: structuredContent, else its text as JSON. */
export function payload(result: McpResult, tool?: string): Json {
  const words = wordsOf(result)
  if (result.isError) throw new Error(words.slice(0, 400) || t('Kana refused the request.'))
  if (isRecord(result.structuredContent)) return result.structuredContent
  try {
    const parsed: unknown = JSON.parse(words)
    if (isRecord(parsed)) return parsed
  } catch {
    // fall through
  }
  // Claude Code hands back a note, not the answer, when a result is over its size
  // cap. The note names a local file, which the pane does not show.
  const size = /result \(([\d,]+) characters\) exceeds maximum allowed tokens/.exec(words)
  if (size) throw new Error(t("Kana's answer was too large for this pane ({0} characters).", size[1]))
  // Claude Code 2.1.346 persists the result instead and hands back its size and a preview.
  const persisted = /^<persisted-output>\s*Output too large \(([\d.,]+\s?[KMG]?B)\)/.exec(words)
  if (persisted) throw new Error(t("Kana's answer was too large for this pane ({0}).", persisted[1]))
  // Name the read and the answer's shape: the pane is the only place this shows,
  // and a bare "does not read" left a failing read impossible to tell apart.
  const shape = t('{0}, text "{1}"', isRecord(result.structuredContent) ? 'structured' : t('no structured data'), words.slice(0, 80))
  throw new Error(t('Kana answered in a form this pane does not read ({0}: {1}).', tool ?? t('a read'), shape))
}

// ── Labels (packages/client-mcp-app/src/labels.ts) ─────────────────────────

const ARTIFACT_TYPES: Record<string, TextKey> = {
  'ux-mockup': 'UX mockup',
  'user-journey': 'User journey',
  'sequence-diagram': 'Sequence diagram',
  'api-contract': 'API contract',
  'data-model': 'Data model',
  'domain-model': 'Domain model',
  architecture: 'Architecture',
  'state-machine': 'State machine',
  'quality-profile': 'Quality profile',
  'intent-spec': 'Intent',
  'tech-stack': 'Tech stack',
  exploration: 'Exploration',
  'code-wiki': 'Code wiki',
  'code-graph': 'Code graph',
}
const STATUSES: Record<string, TextKey> = {
  draft: 'Draft',
  'pending-review': 'Awaiting review',
  approved: 'Approved',
  revised: 'Revised',
}
const GATES: Record<string, TextKey> = {
  requirementsReviewPassed: 'Requirements review',
  setupCompleted: 'Setup',
  setupReviewPassed: 'Independent setup review',
  bddGenerated: 'BDD scenarios',
  userApproved: 'Execution approval',
  quizPassed: 'Understanding check',
}
export const artifactTypeLabel = (type: string) => tr(ARTIFACT_TYPES[type] ?? words(type))
export const artifactStatusLabel = (status: string) => tr(STATUSES[status] ?? words(status))
export const gateLabel = (key: string) => tr(GATES[key] ?? words(key.replace(/([a-z])([A-Z])/g, '$1 $2')))
export const PHASES = ['queued', 'planning', 'review', 'execution', 'delivery', 'retro', 'completed'] as const

/** A phase as the pane names it: `queued` reads `Queued`. */
export const phaseLabel = (phase: string) => (phase ? tr(phase[0]!.toUpperCase() + phase.slice(1)) : t('Unknown'))

/**
 * The Outcomes `kanaeru_read_workspace_overview` names, each with its phase.
 * Sessions name only the Outcomes that have one; the overview names them all.
 */
export function readOverviewOutcomes(data: Json): KanaOverviewOutcome[] {
  if (data.kind !== 'kanaeru-workspace-overview') throw new Error(t('Kana answered the Workspace overview in a form this pane does not read.'))
  const open = list(data.gaps).filter(isRecord).filter(gap => gap.resolved !== true)
  return list(data.outcomes)
    .filter(isRecord)
    .map(outcome => ({
      outcomeId: text(outcome.outcomeId),
      name: text(outcome.name) || t('Outcome'),
      phase: text(outcome.phase) || 'unknown',
      tasks: list(outcome.tasks).filter(isRecord)
        .map(task => ({ taskId: text(task.taskId), name: text(task.name) || t('Task'), status: text(task.status) || 'unknown' }))
        .filter(task => task.taskId),
      blueprints: list(outcome.artifacts).filter(isRecord)
        .map(bp => ({
          artifactId: text(bp.artifactId),
          artifactType: text(bp.artifactType),
          // A code wiki holds one Blueprint per concept: its path tells them apart.
          title: [artifactTypeLabel(text(bp.artifactType)), text(bp.conceptPath)].filter(Boolean).join(' · '),
          version: Number(bp.version) || 1,
          status: text(bp.status) || 'unknown',
          ...(text(bp.phase) ? { phase: text(bp.phase) } : {}),
        }))
        .filter(bp => bp.artifactId),
      openGaps: open.filter(gap => gap.outcomeId === outcome.outcomeId).length,
    }))
    .filter(outcome => outcome.outcomeId)
}

/** An Outcome's open questions from `kanaeru_list_understanding_gaps`, oldest first as Kana filed them. */
export function readGaps(data: Json, outcomeId: string): KanaGap[] {
  if (data.kind !== 'understanding-gaps') throw new Error(t('Kana answered her questions in a form this pane does not read.'))
  return list(data.gaps).filter(isRecord)
    .filter(gap => gap.isResolved !== true && text(gap.gapId) && text(gap.outcomeId || outcomeId) === outcomeId)
    .map(gap => ({
      gapId: text(gap.gapId),
      outcomeId,
      question: text(gap.questionText) || text(gap.description) || t('Kana has a question'),
      description: text(gap.description),
      context: text(gap.context),
      suggestions: list(gap.suggestedAnswers).map(text).filter(Boolean).map(line => {
        // Kana marks her pick two ways: a `Recommended — ` lead, or `(recommended)` at the end.
        const lead = /^recommended\s*[—–-]\s*/i.exec(line)
        const tail = /\s*\(recommended\)\s*$/i.exec(line)
        const words = lead ? line.slice(lead[0].length) : tail ? line.slice(0, tail.index) : line
        return { text: words.trim(), isRecommended: Boolean(lead || tail) }
      }),
      answerRoute: text(gap.answerRoute) || 'client',
    }))
}

/** `[J2-S1] Text … @visual:none` → journey 2, `Text …`. */
function criterionOf(line: string): { journey?: number; text: string } {
  const tag = /^\[J(\d+)-[^\]]*\]\s*/.exec(line)
  const body = (tag ? line.slice(tag[0].length) : line).replace(/\s*@visual:\S+/g, '').trim()
  return tag ? { journey: Number(tag[1]), text: body } : { text: body }
}

/**
 * A task's journeys from `kanaeru_read_task`: each with the acceptance
 * criteria tagged to it and the Blueprint types its specs and feeds name.
 */
export function readTaskJourneys(data: Json, outcomeId: string, readAt: number): KanaTaskJourneys {
  const task = isRecord(data.task) ? data.task : undefined
  if (data.kind !== 'kanaeru-task' || !task) throw new Error(t('Kana answered the task in a form this pane does not read.'))
  const journeys: KanaJourney[] = list(task.journeyGroups).filter(isRecord).map(group => {
    const types = [
      ...list(group.specs).filter(isRecord).map(spec => text(spec.blueprint)),
      ...list(group.feedsBlueprints).map(feed => (isRecord(feed) ? text(feed.type) : text(feed))),
    ].filter(Boolean)
    return { label: text(group.label) || t('Journey'), criteria: [], blueprintTypes: [...new Set(types)] }
  })
  const loose: string[] = []
  for (const line of list(task.acceptanceCriteria).map(text).filter(Boolean)) {
    const criterion = criterionOf(line)
    const journey = criterion.journey ? journeys[criterion.journey - 1] : undefined
    if (journey) journey.criteria.push(criterion.text)
    else loose.push(criterion.text)
  }
  return { outcomeId, taskId: text(task.id), label: text(task.label), journeys, criteria: loose, readAt }
}

/** The Outcome's Blueprints of a type, its proposed change (delta) first. */
export function blueprintsOfType(blueprints: readonly KanaBlueprintRow[], type: string): KanaBlueprintRow[] {
  return blueprints.filter(bp => bp.artifactType === type).sort((a, b) => Number(b.phase === 'delta') - Number(a.phase === 'delta'))
}

// ── Workspaces and sessions ────────────────────────────────────────────────

export function readWorkspaces(data: Json, readAt: number): KanaWorkspaces {
  const items: KanaWorkspace[] = list(data.conversations).flatMap(raw => {
    if (!isRecord(raw) || !text(raw.conversationId)) return []
    return [{
      conversationId: text(raw.conversationId),
      title: text(raw.title) || t('Untitled workspace'),
      lastActivityAt: text(raw.lastActivityAt),
    }]
  })
  return { items, total: Number(data.total) || items.length, hasMore: data.hasMore === true, readAt }
}

/** Workspaces whose name holds every word of `query`, best match first. */
export function matchWorkspaces(items: readonly KanaWorkspace[], query: string): KanaWorkspace[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!terms.length) return [...items]
  const scored = items.flatMap(item => {
    // The name as Kana keeps it, or as the pane draws it in the person's language.
    const title = [item.title.toLowerCase(), say(item.title).toLowerCase()].find(name => terms.every(term => name.includes(term))) ?? ''
    if (!terms.every(term => title.includes(term))) return []
    return [{ item, score: title === query.toLowerCase().trim() ? 0 : title.startsWith(terms[0]!) ? 1 : 2 }]
  })
  return scored.sort((a, b) => a.score - b.score).map(({ item }) => item)
}

export function readSessions(data: Json, conversationId: string, readAt: number): KanaSessions {
  if (text(data.conversationId) && text(data.conversationId) !== conversationId)
    throw new Error(t('Kana answered for another workspace.'))
  const items: KanaSession[] = list(data.sessions)
    .flatMap(raw => {
      if (!isRecord(raw) || !text(raw.id) || internalReview(raw.sessionType)) return []
      const target = raw.runtimeSelection
      const runtime = isRecord(target) && text(target.machineId) && text(target.runtimeType)
        ? { machineId: text(target.machineId), runtimeType: text(target.runtimeType), model: text(target.model),
            ...(text(target.effort) ? { effort: text(target.effort) } : {}),
            ...(typeof target.contextPercent === 'number' && target.contextPercent >= 0 && target.contextPercent <= 100
              ? { contextPercent: target.contextPercent } : {}) }
        : undefined
      const steps = readSessionSteps(raw.sessionSteps) ?? talkSteps(text(raw.sessionType), text(raw.status))
      return [{
        index: Number(raw.sessionIndex) || 0,
        session: {
          ...(runtime ? { runtime } : {}),
          id: text(raw.id),
          title: text(raw.title) || words(text(raw.sessionType) || 'session'),
          sessionType: text(raw.sessionType) || 'session',
          status: text(raw.status) || 'unknown',
          ...(text(raw.outcomeId) ? { outcomeId: text(raw.outcomeId) } : {}),
          ...(text(raw.outcomeName) ? { outcomeName: text(raw.outcomeName) } : {}),
          ...(text(raw.taskId) ? { taskId: text(raw.taskId) } : {}),
          ...(text(raw.taskSlug) ? { taskSlug: text(raw.taskSlug) } : {}),
          ...(text(raw.taskLabel) ? { taskLabel: text(raw.taskLabel) } : {}),
          ...(text(raw.sourceSessionType) ? { sourceSessionType: text(raw.sourceSessionType) } : {}),
          ...(steps ? { steps } : {}),
          ...(text(raw.startedAt) ? { startedAt: text(raw.startedAt) } : {}),
          ...(text(raw.completedAt) ? { completedAt: text(raw.completedAt) } : {}),
        } satisfies KanaSession,
      }]
    })
    .sort((a, b) => b.index - a.index)
    .map(({ session }) => session)
  return { conversationId, items, readAt }
}

/**
 * One tab groups related sessions. `sessionId` is
 * the one a press opens; `careId`, on a Task tab only, is that task's PR Care
 * session, which is part of the task and never a tab of its own.
 */
export type SessionTab = { sessionId: string; label: string; status: string; sessionIds: string[]; careId?: string }

/** An Outcome and its sessions as tabs, oldest first, the way Kana's web app runs one. */
/** `currentId` is empty for an Outcome no session has started yet: its row opens nothing. */
export type OutcomeTabs = { outcomeId: string; name: string; status: string; tabs: SessionTab[]; currentId: string }

/** A workspace as the pane walks it: its own sessions above, then each Outcome. */
export type WorkspaceMap = { shared: SessionTab[]; outcomes: OutcomeTabs[] }

// An Outcome's Koa is its last tab, so Planning is `1` in every Outcome, with or without one.
const RUN_SESSIONS = ['planning', 'review', 'task-planning', 'task-execution', 'retro', 'koa']
const WORKSPACE_SESSIONS = ['vision', 'refinement', 'koa']
const PHASE_LABEL: Record<string, TextKey> = {
  planning: 'Planning', review: 'Review', 'task-planning': 'Task planning', 'task-execution': 'Task', retro: 'Retro',
  vision: 'Vision', refinement: 'Refinement', koa: 'Koa',
}
const isLive = (status: string) => status === 'active' || status === 'needs-reopen'

// A task and its PR Care session share a tab even after a rename.
// Older rosters only provided a slug or a title.
function taskKey(item: KanaSession): string {
  if (item.taskId) return 'id:' + item.taskId
  if (item.taskSlug) return 'slug:' + item.taskSlug
  return 'title:' + item.title
}

function tabsOf(oldestFirst: readonly KanaSession[]): SessionTab[] {
  const byKey = new Map<string, SessionTab>()
  for (const item of oldestFirst) {
    const isCare = item.sessionType === 'pr-babysitter'
    const type = isCare ? 'task-execution' : item.sessionType
    const kind = PHASE_LABEL[type] ?? words(type)
    const shownKind = tr(kind)
    const named = type === 'task-execution' || !PHASE_LABEL[type]
    // A workspace has one Koa per source it took over from (Vision, Refinement):
    // each is a tab of its own, named for that source. An Outcome has one Koa.
    const source = type === 'koa' && !item.outcomeId && item.sourceSessionType ? item.sourceSessionType : ''
    const identity = type === 'task-execution' ? taskKey(item) : named ? item.title : source
    const key = `${type}:${identity}`
    const taskPrefix = type === 'task-execution' && item.taskLabel ? item.taskLabel + ' · ' : ''
    const held = byKey.get(key)
    const tab = held ?? {
      sessionId: item.id,
      label: source
        ? `${shownKind} · ${tr(PHASE_LABEL[source] ?? words(source))}`
        : named && item.title && item.title.toLowerCase() !== kind.toLowerCase() ? `${shownKind} · ${taskPrefix}${say(item.title)}` : shownKind,
      status: item.status,
      sessionIds: [],
    }
    tab.sessionIds.push(item.id)
    if (isCare) tab.careId = item.id
    // The task's own session opens its tab; PR Care opens it only when there is none.
    else if (held) tab.sessionId = item.id
    if (held && (item.status === 'active' || !isLive(tab.status))) tab.status = item.status
    if (!held) byKey.set(key, tab)
  }
  return [...byKey.values()]
}

/**
 * The workspace's sessions grouped the way the pane walks them: Vision,
 * Refinement and Koa first, then each Outcome (the most recently active
 * first) with its run as tabs: Planning, Review, Task planning, each Task
 * (its PR Care inside it), Retro.
 */
/** `known`: the workspace's Outcomes from its overview; one with no session yet follows the rest, with no tabs and its phase as status. */
export function workspaceMap(roster: readonly KanaSession[], known: readonly { outcomeId: string; name: string; phase: string }[] = []): WorkspaceMap {
  const sessions = roster.filter(item => !internalReview(item.sessionType))
  const oldestFirst = [...sessions].reverse()
  const loose = oldestFirst.filter(item => !item.outcomeId)
  const rank = (type: string) => (WORKSPACE_SESSIONS.includes(type) ? WORKSPACE_SESSIONS.indexOf(type) : WORKSPACE_SESSIONS.length)
  const shared = tabsOf([...loose].sort((a, b) => rank(a.sessionType) - rank(b.sessionType)))
  const order: string[] = []
  for (const item of sessions) if (item.outcomeId && !order.includes(item.outcomeId)) order.push(item.outcomeId)
  const outcomes = order.map(outcomeId => {
    const own = sessions.filter(item => item.outcomeId === outcomeId)
    const runRank = (type: string) => (type === 'pr-babysitter' ? RUN_SESSIONS.indexOf('task-execution') : RUN_SESSIONS.includes(type) ? RUN_SESSIONS.indexOf(type) : RUN_SESSIONS.length)
    // Oldest first within the run's own order, so a late Review never precedes Planning.
    const run = [...own].reverse().map((item, at) => ({ item, at })).sort((a, b) => runRank(a.item.sessionType) - runRank(b.item.sessionType) || a.at - b.at).map(({ item }) => item)
    const current = currentSession(own)!
    return {
      outcomeId,
      name: own.find(item => item.outcomeName)?.outcomeName ?? t('Outcome'),
      status: own.some(item => item.status === 'active') ? 'active' : current.status,
      tabs: tabsOf(run),
      currentId: current.id,
    }
  })
  const waiting = known.filter(outcome => !order.includes(outcome.outcomeId)).map(outcome => ({ outcomeId: outcome.outcomeId, name: outcome.name, status: outcome.phase, tabs: [], currentId: '' }))
  return { shared, outcomes: [...outcomes, ...waiting] }
}

/** The tabs beside the session in view: its Outcome's run, or the workspace's own sessions. */
export function tabsBeside(map: WorkspaceMap, inView: KanaSession | undefined): SessionTab[] {
  if (!inView) return []
  const tabs = inView.outcomeId ? map.outcomes.find(item => item.outcomeId === inView.outcomeId)?.tabs ?? [] : map.shared
  // A tab holding the session in view opens that one, not the newest of its kind.
  return tabs.map(tab => (tab.sessionIds.includes(inView.id) && tab.careId !== inView.id ? { ...tab, sessionId: inView.id } : tab))
}

/**
 * The session Kana works in now: the newest active one, else the newest.
 * A Koa is always active while it supervises, so it is the current session
 * only when nothing else of the run is: an Outcome opens on its live step.
 */
export function currentSession(roster: readonly KanaSession[]): KanaSession | undefined {
  const sessions = roster.filter(item => !internalReview(item.sessionType))
  const run = sessions.filter(session => session.sessionType !== 'koa')
  return run.find(session => session.status === 'active') ?? sessions.find(session => session.status === 'active') ?? run[0] ?? sessions[0]
}

/** Statuses after which a Kana session takes no more messages. */
const FINISHED_SESSION = new Set(['completed', 'failed', 'cancelled', 'archived'])

export type SendTarget = { session: KanaSession; movedFrom?: string } | { refused: string }

/**
 * Where a message typed to Kana goes. The pane may still show a session that
 * finished (Planning, once Review took over); the server refuses it, and the
 * person meant "talk to Kana about this Outcome". So a finished session hands
 * the message to its Outcome's open session, and says so. With none open,
 * nothing is sent: guessing another Outcome's session would misroute it.
 */
export function sendTarget(selection: KanaSelection, roster: readonly KanaSession[]): SendTarget {
  const sessions = roster.filter(item => !internalReview(item.sessionType))
  const chosen = roster.find(item => item.id === selection.kanaSessionId)
  if (internalReview(selection.sessionType) || internalReview(chosen?.sessionType))
    return { refused: t('This session ended. Choose an active session.') }
  if (chosen && !FINISHED_SESSION.has(chosen.status)) return { session: chosen }
  const title = chosen?.title ?? selection.sessionTitle ?? t('This session')
  const sameOutcome = (item: KanaSession) => (item.outcomeId ?? null) === (chosen?.outcomeId ?? selection.outcomeId ?? null)
  const open = sessions.find(item => item.id !== chosen?.id && sameOutcome(item) && !FINISHED_SESSION.has(item.status))
  if (open) return { session: open, movedFrom: title }
  return { refused: t('{0} is finished and this {1} has no open session, so nothing was sent.', tr(title), selection.outcomeId ? t('Outcome') : t('workspace')) }
}

export function selectSession(selection: KanaSelection, session: KanaSession): KanaSelection {
  return {
    conversationId: selection.conversationId,
    workspaceTitle: selection.workspaceTitle,
    kanaSessionId: session.id,
    sessionTitle: session.title,
    sessionType: session.sessionType,
    ...(session.outcomeId ? { outcomeId: session.outcomeId } : {}),
    ...(session.outcomeName ? { outcomeName: session.outcomeName } : {}),
  }
}

// ── Chat ───────────────────────────────────────────────────────────────────

const QUESTION_FENCE = /(`{3,}|~{3,})kana-question[^\n]*\n[\s\S]*?(?:\n\1[ \t]*(?=\n|$)|$)/g

/** A reply's words with its question blocks taken out: the pane draws those as choices. */
export function readableReply(content: string): { text: string; hasQuestions: boolean } {
  let hasQuestions = false
  const stripped = content.replace(QUESTION_FENCE, () => {
    hasQuestions = true
    return t("\n_Kana asks you something: answer below._\n")
  })
  return { text: stripped.trim(), hasQuestions }
}

export const RECENT_SESSION_MESSAGES = 50
const MAX_SESSION_PAGES = 50
const MAX_CONTENT_PARTS = 64

async function completeMessage(read: (args: Json) => Promise<Json>, scope: Json, raw: Json): Promise<Json> {
  const truncation = isRecord(raw.contentTruncated) ? raw.contentTruncated : undefined
  if (!truncation) return raw
  const { contentTruncated: _, ...whole } = raw
  let content = typeof raw.content === 'string' ? raw.content : ''
  let cursor = text(truncation.contentCursor) || undefined
  for (let parts = 0; cursor; parts += 1) {
    if (parts >= MAX_CONTENT_PARTS) throw new Error('This message has too many parts to show.')
    const part = await read({ ...scope, contentCursor: cursor })
    if (part.kind !== 'session-message-content' || part.messageId !== raw.id || part.contentOffset !== content.length ||
        part.contentLength !== truncation.contentLength || typeof part.content !== 'string')
      throw new Error('Unexpected session message content.')
    content += part.content
    cursor = typeof part.nextContentCursor === 'string' ? part.nextContentCursor : undefined
  }
  if (content.length !== truncation.contentLength) throw new Error('Unexpected session message content.')
  return { ...whole, content }
}

/** Reads a session's recent window, oldest first, with every message whole. */
export async function readSessionChat(read: (args: Json) => Promise<Json>, conversationId: string, kanaSessionId: string, start?: string): Promise<Json> {
  const scope = { conversationId, kanaSessionId }
  let first: Json | undefined
  let last: Json | undefined
  let ordered: Json[] = []
  const seen = new Set<string>()
  let cursor = start
  for (let pages = 0; pages < MAX_SESSION_PAGES; pages += 1) {
    const page = await read(cursor ? { ...scope, cursor } : scope)
    if ((page.conversationId && page.conversationId !== conversationId) || (page.kanaSessionId && page.kanaSessionId !== kanaSessionId))
      throw new Error(t('Kana answered for another session.'))
    first ??= page
    last = page
    const fresh = list(page.messages).filter((raw): raw is Json => isRecord(raw) && Boolean(text(raw.id)) && !seen.has(text(raw.id)))
    for (const raw of fresh) seen.add(text(raw.id))
    // Older pages go in front, keeping the server's order within each page.
    ordered = [...fresh, ...ordered]
    const more = page.hasMore === true && text(page.nextCursor) ? text(page.nextCursor) : undefined
    if (!more || more === cursor || fresh.length === 0 || seen.size >= RECENT_SESSION_MESSAGES) break
    cursor = more
  }
  const messages: Json[] = []
  for (const raw of ordered) {
    try {
      messages.push(await completeMessage(read, scope, raw))
    } catch (error) {
      // A reply Kana is still writing changes between reads, and the server
      // refuses to splice two versions. Show its first part, without the cut
      // marker; the next read, once the reply is saved, shows it whole. A
      // finished reply that cannot be completed fails the read visibly.
      if (raw.status !== 'pending' && raw.status !== 'streaming') throw error
      const { contentTruncated: _, ...prefix } = raw
      messages.push(prefix)
    }
  }
  return { ...first, messages, hasMore: last?.hasMore, nextCursor: last?.nextCursor }
}

export function readMessages(data: Json, conversationId: string, kanaSessionId: string, readAt: number): KanaChat {
  if ((text(data.conversationId) && text(data.conversationId) !== conversationId) ||
      (text(data.kanaSessionId) && text(data.kanaSessionId) !== kanaSessionId))
    throw new Error(t('Kana answered for another session.'))
  const messages: KanaMessage[] = list(data.messages).flatMap(raw => {
    if (!isRecord(raw) || !text(raw.id) || internalReview(raw.sessionType)) return []
    return [{
      id: text(raw.id),
      sender: raw.senderType === 'kana' ? 'kana' : 'person',
      senderName: text(raw.senderName) || (raw.senderType === 'kana' ? 'Kana' : t('You')),
      text: typeof raw.content === 'string' ? raw.content : '',
      status: text(raw.status) || 'complete',
      createdAt: text(raw.createdAt),
      ...(text(raw.completedAt) ? { completedAt: text(raw.completedAt) } : {}),
      ...(typeof raw.answeredQuestionBinding === 'string' && DIGEST.test(raw.answeredQuestionBinding) ? { answeredQuestionBinding: raw.answeredQuestionBinding } : {}),
      ...readMessageStep(raw),
    } satisfies KanaMessage]
  })
  const steps = readSessionSteps(data.sessionSteps)
  return { conversationId, kanaSessionId, messages, ...(steps ? { steps } : {}), ...(data.hasMore === true ? { hasEarlier: true, ...(text(data.nextCursor) ? { earlierCursor: text(data.nextCursor) } : {}) } : {}), readAt }
}

/**
 * A fresh read of the newest page, with the older pages the person loaded
 * kept in front of it. Without this every poll dropped them again. They are
 * kept only when they join on: the held chat must hold the new page's first
 * message, so a gap between the two is never papered over.
 */
export function withEarlierKept(held: KanaChat | null, fresh: KanaChat): KanaChat {
  if (!held || held.kanaSessionId !== fresh.kanaSessionId || !fresh.messages.length) return fresh
  const join = held.messages.findIndex(message => message.id === fresh.messages[0]!.id)
  if (join <= 0) return fresh
  const kept = held.messages.slice(0, join)
  const { hasEarlier: _h, earlierCursor: _c, ...rest } = fresh
  return { ...rest, messages: [...kept, ...fresh.messages], ...(held.hasEarlier ? { hasEarlier: true, ...(held.earlierCursor ? { earlierCursor: held.earlierCursor } : {}) } : {}) }
}

/** The page before the held chat put in front of it, each message once. */
export function withEarlierPage(held: KanaChat, page: KanaChat): KanaChat {
  const have = new Set(held.messages.map(message => message.id))
  const { hasEarlier: _h, earlierCursor: _c, ...rest } = held
  return { ...rest, messages: [...page.messages.filter(message => !have.has(message.id)), ...held.messages], ...(page.hasEarlier ? { hasEarlier: true, ...(page.earlierCursor ? { earlierCursor: page.earlierCursor } : {}) } : {}) }
}

/** Kana's newest saved reply: the source of its questions and decisions. */
export function latestReply(chat: KanaChat | null): KanaMessage | undefined {
  return chat ? [...chat.messages].reverse().find(message => message.sender === 'kana' && message.status === 'complete') : undefined
}

/**
 * The reply whose questions can still be answered: the session's newest
 * message, a completed Kana reply that asks something and whose round was
 * not answered yet. The server refuses a round for any other message.
 */
export function questionSource(chat: KanaChat | null): KanaMessage | undefined {
  const last = chat?.messages.at(-1)
  return last && last.sender === 'kana' && last.status === 'complete' && !last.answeredQuestionBinding && readableReply(last.text).hasQuestions
    ? last
    : undefined
}

export const TERMINAL = new Set(['complete', 'failed', 'user_interrupted', 'not_started', 'not_found', 'handoff_required', 'continuation_failed'])

/** A send whose call never came back stops holding the composer after this long. */
export const SENDING_STALE_MS = 120_000

/** A reply Kana may still be writing, which the pane follows until it settles. */
/**
 * Whether Kana is still writing a reply the chat holds. The server saves her
 * text about every 100 ms while she types, so re-reading the chat shows it grow.
 */
export function isKanaWriting(chat: KanaChat | null): boolean {
  return (chat?.messages ?? []).some(message => message.sender === 'kana' && (message.status === 'streaming' || message.status === 'pending'))
}

/**
 * A fresh read, with each unfinished reply marked with when this pane last saw
 * its text change. Kana writes nothing while a tool or a helper runs, so a
 * long turn looked the same as a stuck one. A reply first seen now counts from
 * now: how long it was quiet before is not known.
 */
export function withTextTimes(held: KanaChat | null, fresh: KanaChat): KanaChat {
  const before = new Map(held?.kanaSessionId === fresh.kanaSessionId ? held.messages.map(message => [message.id, message]) : [])
  return {
    ...fresh,
    messages: fresh.messages.map(message => {
      if (message.sender !== 'kana' || (message.status !== 'streaming' && message.status !== 'pending')) return message
      const old = before.get(message.id)
      return { ...message, textAt: old?.textAt !== undefined && old.text === message.text ? old.textAt : fresh.readAt }
    }),
  }
}

export function needsFollow(turn: KanaTurn | null): turn is KanaTurn & { messageId: string } {
  return Boolean(turn?.messageId) && !TERMINAL.has(turn!.status)
}

/**
 * Whether a turn holds the composer: a send under way, or a reply being
 * followed. A turn whose reply could not be read holds nothing, so one failed
 * read never locks the person out.
 */
export function isInFlight(turn: KanaTurn | null, now: number): boolean {
  if (!turn) return false
  if (turn.status === 'sending') return now - (turn.claimedAt ?? 0) < SENDING_STALE_MS
  return needsFollow(turn) && !turn.error
}

export function pendingMessage(turn: KanaTurn | null, chat: KanaChat | null): string | undefined {
  if (!turn?.outgoing) return
  const { words, afterId } = turn.outgoing
  const messages = chat?.messages ?? []
  const start = messages.findIndex(message => message.id === afterId) + 1
  if (messages.slice(start).some(message => message.id === turn.messageId ||
    (message.sender === 'person' && message.text.trim() === words))) return
  return words
}

export const machinePressure = /\[capacity_rss\]|Runtime RSS pressure is above the admission limit/i

/** A rejected dispatch can still save both messages. Only describe a new pair after the known chat boundary. */
export function busyMachineHint(turn: KanaTurn, chat: KanaChat | null): string {
  const messages = chat?.conversationId === turn.conversationId && chat.kanaSessionId === turn.kanaSessionId ? chat.messages : []
  const prior = messages.at(-3)
  const person = messages.at(-2)
  const reply = messages.at(-1)
  if (prior && prior.id === turn.outgoing?.afterId && person?.sender === 'person' &&
      person.text.trim() === turn.outgoing.words && reply?.sender === 'kana' &&
      reply.status === 'failed' && machinePressure.test(reply.text))
    return t("Kana's machine is busy. The chat shows your message, but Kana couldn't start. Try again when other work finishes.")
  return t("Kana's machine is busy. Refresh the chat to check your message. If it's missing or failed, try again later.")
}

/** What `kanaeru_send_message` answered, as the turn the pane follows. */
export function readDispatch(data: Json, turn: KanaTurn): KanaTurn {
  // The server sends nothing while the machine starts: the words are the person's to send again.
  if (data.kind === 'kanaeru-machine-wake' && data.status === 'starting')
    return { ...turn, status: 'not_sent', error: t("Kana's machine is starting, so your message was not sent. Send it again in a minute.") }
  if (data.kind !== 'kanaeru-dispatch' || !text(data.messageId))
    throw new Error(t('Kana did not return a reply to follow. Refresh before sending again.'))
  return { ...turn, messageId: text(data.messageId), status: text(data.status) || 'pending', text: '' }
}

/** What `kanaeru_wait_for_response` answered for the followed turn. */
export function readResponse(data: Json, turn: KanaTurn): KanaTurn {
  if (data.kind !== 'kanaeru-response' || data.messageId !== turn.messageId ||
      data.conversationId !== turn.conversationId || data.kanaSessionId !== turn.kanaSessionId)
    throw new Error(t('That reply belongs to another session.'))
  const message = isRecord(data.message) ? data.message : {}
  return { ...turn, status: text(data.status) || turn.status, text: typeof message.content === 'string' ? message.content : turn.text }
}

// ── Question rounds ────────────────────────────────────────────────────────

export function readRound(data: Json, source: { conversationId: string; kanaSessionId: string; messageId: string }): KanaRound {
  const binding = text(data.binding)
  if (!DIGEST.test(binding)) throw new Error(t('Kana did not bind this question round.'))
  if (text(data.originatingMessageId) && text(data.originatingMessageId) !== source.messageId)
    throw new Error(t('Those questions belong to another reply.'))
  const questions: KanaQuestion[] = list(data.questions).flatMap(raw => {
    if (!isRecord(raw) || !text(raw.id)) return []
    return [{
      id: text(raw.id),
      question: text(raw.question),
      header: text(raw.header),
      multiSelect: raw.multiSelect === true,
      options: list(raw.options).flatMap(option =>
        isRecord(option) && text(option.id)
          ? [{ id: text(option.id), label: text(option.label) || text(option.id), description: text(option.description) }]
          : [],
      ),
    }]
  })
  return { ...source, binding, questions }
}

/** One pick toggled: a single-choice question holds one option. */
export function togglePick(picks: Record<string, string[]>, question: KanaQuestion, optionId: string): Record<string, string[]> {
  const held = picks[question.id] ?? []
  const next = held.includes(optionId)
    ? held.filter(id => id !== optionId)
    : question.multiSelect ? [...held, optionId] : [optionId]
  return { ...picks, [question.id]: next }
}

/** Whether one question has an answer: an option picked, or words typed. */
export function isQuestionAnswered(question: KanaQuestion, picks: Record<string, string[]>, notes: Record<string, string> = {}): boolean {
  return (picks[question.id] ?? []).length > 0 || Boolean(notes[question.id]?.trim())
}

/** Whether every question has an answer, as the server requires of a round. */
export function isRoundAnswered(round: KanaRound, picks: Record<string, string[]>, notes: Record<string, string> = {}): boolean {
  return round.questions.length > 0 && round.questions.every(question => isQuestionAnswered(question, picks, notes))
}

/** `kanaeru_answer_question_round`'s arguments, as the card's answer carries them. */
export function answerArgs(round: KanaRound, picks: Record<string, string[]>, clientMessageId: string, notes: Record<string, string> = {}): Json {
  if (!/^client-[A-Za-z0-9._:-]+$/.test(clientMessageId)) throw new Error(t('Invalid answer correlation.'))
  return {
    conversationId: round.conversationId,
    kanaSessionId: round.kanaSessionId,
    messageId: round.messageId,
    binding: round.binding,
    clientMessageId,
    // Typed words alone are the answer; beside a picked option they reach Kana as a note.
    responses: round.questions.map(question => {
      const note = notes[question.id]?.trim()
      return { questionId: question.id, selectedOptionIds: [...(picks[question.id] ?? [])], ...(note ? { note } : {}) }
    }),
  }
}

export function needsHandoff(error: string): boolean {
  return /\bSESSION_MACHINE_HANDOFF_REQUIRED\b/.test(error)
}

/** The answer receipt, then the reply it started, as the turn to follow. */
export function readAnswer(data: Json, round: KanaRound, clientMessageId: string, turn: KanaTurn): KanaTurn {
  if (data.questionBinding !== round.binding || data.originatingMessageId !== round.messageId || data.clientMessageId !== clientMessageId)
    throw new Error(t('That answer receipt belongs to another question round.'))
  if (data.kind === 'kanaeru-machine-wake' && data.status === 'starting')
    return { ...turn, status: 'not_sent', error: t("Kana's machine is starting, so your answers were not sent. Send them again in a minute.") }
  if (data.answerAccepted !== true) throw new Error(t('Kana did not confirm the answer. Refresh before answering again.'))
  if (data.kind === 'kanaeru-question-answer' && data.status === 'continuation_failed')
    return needsHandoff(text(data.error))
      ? { ...turn, status: 'handoff_required', error: t('Answer saved. Kana paused. Open this session in Kana to check the machine and recover the checkout if needed.') }
      : { ...turn, status: 'continuation_failed', error: [t('Your answer was saved, but Kana could not continue.'), text(data.error)].filter(Boolean).join(' ') }
  if (data.kind === 'kanaeru-dispatch' && text(data.messageId))
    return { ...turn, messageId: text(data.messageId), status: text(data.status) || 'pending', text: '' }
  throw new Error(t('Kana did not confirm the answer. Refresh before answering again.'))
}

// ── Decisions (kanaeru_get_contextual_ui) ──────────────────────────────────

const ACTIONS: readonly KanaHumanActionKind[] = [
  'accept-roadmap-item',
  'confirm-chore-scope',
  'review-task-breakdown',
  'review-task-journeys',
  'approve-execution',
  'sign-off-local-delivery',
  'start-retro',
]

/** What a person reviews before pressing a decision, as Markdown. */
function actionReview(item: Json): string {
  const review = isRecord(item.review) ? item.review : {}
  const tasks = list(review.tasks).filter(isRecord)
  const lines: string[] = []
  if (text(item.description)) lines.push(tr(text(item.description)), '')
  if (item.action === 'review-task-journeys') {
    const task = tasks.find(candidate => candidate.taskId === item.targetId)
    if (task) {
      lines.push(t('**Task:** {0}', text(task.title)), '')
      list(task.journeyGroups).filter(isRecord).forEach((group, index) => {
        lines.push(t('### Journey {0}: {1}', index + 1, text(group.label)))
        for (const spec of list(group.specs).filter(isRecord))
          lines.push(`- ${text(spec.text)}${text(spec.blueprint) ? ` _(${artifactTypeLabel(text(spec.blueprint))})_` : ''}`)
        const requirements = list(group.requirements).map(text).filter(Boolean)
        if (requirements.length) lines.push('', t('**Requirements**'), ...requirements.map(line => `- ${line}`))
        lines.push('')
      })
      const criteria = list(task.acceptanceCriteria).map(text).filter(Boolean)
      if (criteria.length) lines.push(t('**Acceptance criteria**'), ...criteria.map(line => `- ${line}`), '')
    }
  } else if (item.action === 'review-task-breakdown' || item.action === 'approve-execution') {
    if (tasks.length) {
      lines.push(t('**Tasks ({0})**', tasks.length))
      for (const task of tasks) lines.push(`- ${text(task.title)} · ${text(task.status) || 'unknown'}`)
      lines.push('')
    }
  }
  const delivery = isRecord(item.localDelivery) ? item.localDelivery : undefined
  if (delivery) {
    for (const repository of list(delivery.repositories).filter(isRecord))
      lines.push(
        t('**Repository:** {0}', text(repository.localPath)),
        t('- Branch: {0}', text(repository.integrationBranch)),
        t('- Latest commit: {0}', text(repository.integratedHead)),
        t('- Commits from this work: {0}', list(repository.taskCommits).length),
        ...list(repository.taskCommits).filter(isRecord).map(c => '- ' + text(c.taskId) + ' · ' + text(c.commit)),
        '',
      )
    lines.push(t('**Why there is no pull request**'), text(delivery.prNotApplicableReason), '')
    lines.push(t('- Tasks covered: {0}', list(delivery.tasks).length),
      ...list(delivery.tasks).filter(isRecord).map(task => '- ' + text(task.taskId) + ' · v' + String(task.persistenceVersion)),
      t('- Evidence records: {0}', list(delivery.evidenceReferences).length),
      ...list(delivery.evidenceReferences).map(ref => '- ' + text(ref)),
      t('- Machine: {0}', text(delivery.sourceMachineId)), '')
  }
  const choice = isRecord(item.runtimeChoice) ? item.runtimeChoice : undefined
  if (choice) {
    lines.push(item.action === 'start-retro' ? t('**Retro runtime**') : t('**Execution runtime**'))
    lines.push(t('- Machine: {0}', text(choice.machineId)), t('- Runtime: {0}', text(choice.runtimeType)), t('- Model: {0}', text(choice.model)))
    lines.push(t('- Effort: {0}', text(choice.effort) || t('No effort setting')), '')
    lines.push(item.action === 'start-retro'
      ? t('Pressing starts the retro with exactly this runtime. If it changes, the press is refused.')
      : t('Approving starts execution with exactly this runtime. If it changes, the approval is refused.'), '')
  }
  if (text(item.disabledReason)) lines.push(t('**Not yet possible:** {0}', tr(text(item.disabledReason))))
  return lines.join('\n').trim()
}

/** Outcome artifacts can be ready before the first reply that carries a review. */
export function readOutcomeBlueprints(data: Json, outcomeId: string): KanaBlueprintRow[] {
  if (data.kind !== 'artifacts' || data.outcomeId !== outcomeId || !Array.isArray(data.artifacts))
    throw new Error(t('Kana could not load the Blueprints for this Outcome.'))
  return data.artifacts.filter(isRecord).flatMap(artifact => {
    if (artifact.outcomeId !== outcomeId || artifact.hasContent !== true || artifact.phase === 'baseline' ||
        !text(artifact.artifactId) || !text(artifact.artifactType) || !Number.isSafeInteger(artifact.version) || Number(artifact.version) < 1) return []
    return [blueprintRow(artifact)]
  })
}

function blueprintRow(artifact: Json): KanaBlueprintRow {
  return {
    artifactId: text(artifact.artifactId),
    artifactType: text(artifact.artifactType),
    title: [artifactTypeLabel(text(artifact.artifactType)), text(artifact.conceptPath)].filter(Boolean).join(' · '),
    version: Number(artifact.version) || 0,
    status: text(artifact.status),
    ...(text(artifact.phase) ? { phase: text(artifact.phase) } : {}),
  }
}

export function readReview(
  data: Json,
  source: { conversationId: string; kanaSessionId: string; messageId: string },
  readAt: number,
): {
  outcomeId?: string
  outcomeName?: string
  phase?: string
  actions: KanaHumanAction[]
  blueprints: KanaBlueprintRow[]
  gates: string[]
  quizRequired: boolean
  readAt: number
} {
  const echoed = isRecord(data.source) ? data.source : {}
  if (data.kind !== 'kanaeru-contextual-ui' || (['conversationId', 'kanaSessionId', 'messageId'] as const).some(key => echoed[key] !== source[key]))
    throw new Error(t('Those decisions belong to another reply.'))
  // A gap for another Outcome can come before the session's own scope.
  const scope = list(data.outcomeScopes).filter(isRecord).find(item => !data.outcomeId || item.outcomeId === data.outcomeId)
  const actions: KanaHumanAction[] = []
  const blueprints: KanaBlueprintRow[] = []
  let gates: string[] = []
  let quizRequired = false
  for (const raw of list(data.components)) {
    if (!isRecord(raw)) continue
    if (raw.type === 'blueprint' && isRecord(raw.artifact)) {
      const artifact = raw.artifact
      if (!text(artifact.artifactId)) continue
      blueprints.push(blueprintRow(artifact))
    }
    if (raw.type === 'human-action' && ACTIONS.includes(raw.action as KanaHumanActionKind) && DIGEST.test(String(raw.expectedState))) {
      const policy = isRecord(raw.review) && isRecord((raw.review as Json).workflowPolicy) ? ((raw.review as Json).workflowPolicy as Json) : undefined
      if (policy) {
        gates = list(policy.executionEntryMilestones).map(text).filter(Boolean)
        quizRequired = policy.quizRequired === true
      }
      const digest = typeof raw.displayedReviewDigest === 'string' && DIGEST.test(raw.displayedReviewDigest) ? raw.displayedReviewDigest : undefined
      const choice = isRecord(raw.runtimeChoice) ? text(raw.runtimeChoice.choiceFingerprint) : ''
      actions.push({
        action: raw.action as KanaHumanActionKind,
        outcomeId: text(raw.outcomeId),
        targetId: text(raw.targetId),
        title: text(raw.title) || tr(words(String(raw.action))),
        description: text(raw.description),
        buttonLabel: text(raw.buttonLabel) || t('Approve'),
        expectedState: String(raw.expectedState),
        ...(digest ? { displayedReviewDigest: digest } : {}),
        ...(Number.isSafeInteger(raw.expectedPolicyVersion) ? { expectedPolicyVersion: Number(raw.expectedPolicyVersion) } : {}),
        ...(DIGEST.test(choice) ? { acceptedChoice: choice } : {}),
        status: raw.status === 'blocked' ? 'blocked' : 'pending',
        disabled: raw.disabled === true,
        ...(text(raw.disabledReason) ? { disabledReason: text(raw.disabledReason) } : {}),
        review: actionReview(raw),
      })
    }
  }
  return {
    ...(text(data.outcomeId) ? { outcomeId: text(data.outcomeId) } : scope && text(scope.outcomeId) ? { outcomeId: text(scope.outcomeId) } : {}),
    ...(scope && text(scope.name) ? { outcomeName: text(scope.name) } : {}),
    ...(scope && text(scope.currentPhase) ? { phase: text(scope.currentPhase) } : {}),
    actions,
    blueprints,
    gates,
    quizRequired,
    readAt,
  }
}

/** Whether a decision can be pressed: pending, enabled and displayed with its digest. */
export function canDecide(action: KanaHumanAction): boolean {
  return action.status === 'pending' && !action.disabled && Boolean(action.displayedReviewDigest)
}

/** The exact arguments the MCP App card sends to kanaeru_prepare_human_action. */
export function humanActionArgs(source: { conversationId: string; kanaSessionId: string; messageId: string }, action: KanaHumanAction): Json {
  return {
    conversationId: source.conversationId,
    kanaSessionId: source.kanaSessionId,
    messageId: source.messageId,
    action: action.action,
    outcomeId: action.outcomeId,
    targetId: action.targetId,
    expectedState: action.expectedState,
    ...(action.displayedReviewDigest !== undefined ? { displayedReviewDigest: action.displayedReviewDigest } : {}),
    ...(action.expectedPolicyVersion !== undefined ? { expectedPolicyVersion: action.expectedPolicyVersion } : {}),
    ...(action.acceptedChoice !== undefined ? { acceptedChoice: action.acceptedChoice } : {}),
  }
}

/**
 * Claude Code's answer when a server is not connected in this session, or was
 * connected before Kana served the tool. A fresh Claude Code session
 * requests the current tool list. Refreshing a Kana review does not.
 */
const NOT_CONNECTED = /no connected MCP tool "([^"]+)" on a server named "([^"]+)"/

export function missingPreparation(message: string): 'blueprint' | 'action' | undefined {
  const tool = NOT_CONNECTED.exec(message)?.[1]
  if (tool === 'kanaeru_prepare_human_action') return 'action'
  if (tool === 'kanaeru_prepare_blueprint_approval') return 'blueprint'
  return undefined
}

/** The failure the pane shows: a disconnected server says how to reconnect it. */
export function explainFailure(message: string): string {
  const missing = NOT_CONNECTED.exec(message)
  if (!missing) return message
  const [, tool, server] = missing
  if (missingPreparation(message) || tool === 'kanaeru_submit_human_action' || tool === 'kanaeru_approve_blueprint')
    return t('This session is missing an approval tool.\n1. Start a new Claude Code session.\n2. Reopen the same workspace with /kana.\n3. Check the decision status. Retry only if it is still pending.\nIf the tool is still missing, contact your administrator.')
  return t('This session cannot use {1} on {0}. Check the connection in /mcp or start a new Claude Code session.', server, tool)
}

/** The private preparation receipt's form (client-action-ticket.ts). */
export const TICKET = /^v1\.[0-9]{13}\.[A-Za-z0-9_-]{43}$/

/**
 * The private receipt a preparation carries, verified against what was asked.
 * Claude Code hands a mod a result's content but not its `_meta`, so Kana
 * also puts the receipt in the result of a call this mod made, and only such
 * a call: Kana refuses the model's.
 */
export function readPreparation(result: McpResult, metaKey: string, expectedKind: string, asked: Json): string | { confirmUrl: string } {
  const data = payload(result)
  const meta = isRecord(result._meta) ? result._meta : {}
  const ticket = data.ticket ?? meta[metaKey]
  if (data.kind !== expectedKind || data.prepared !== true) throw new Error(t('Kana did not prepare this decision. Refresh before retrying.'))
  for (const key of ['action', 'outcomeId', 'targetId', 'expectedState', 'displayedReviewDigest', 'expectedPolicyVersion', 'acceptedChoice', 'artifactId', 'expectedVersion', 'displayedBlueprintDigest'])
    if (key in asked && data[key] !== asked[key]) throw new Error(t('What Kana prepared differs from what you saw. Refresh before retrying.'))
  if ('confirmation' in data || 'confirmUrl' in data) {
    const link = data.confirmUrl
    const valid = /^(?:https:\/\/[a-zA-Z0-9.-]+|http:\/\/(?:localhost|127\.0\.0\.1))(?::[0-9]{1,5})?\/decisions\/confirm#token=dc1\.[A-Za-z0-9_-]{1,8192}\.[A-Za-z0-9_-]{43}$/
    if (data.confirmation !== 'browser' || typeof link !== 'string' || !valid.test(link))
      throw new Error(t('Kana did not return a valid confirmation link. Refresh before retrying.'))
    return { confirmUrl: link }
  }
  if (typeof ticket !== 'string' || !TICKET.test(ticket))
    throw new Error(t('Kana could not prepare this approval. Nothing was sent. Refresh the review and try again.'))
  return ticket
}

export function readHumanReceipt(data: Json, action: KanaHumanAction): string {
  if (data.kind !== 'kanaeru-human-action-receipt' || data.status !== 'recorded' || data.action !== action.action ||
      data.outcomeId !== action.outcomeId || data.targetId !== action.targetId)
    throw new Error(t('Kana did not confirm the decision. Refresh to see whether it was recorded.'))
  if (action.action === 'approve-execution')
    return data.runtimeDispatched === true ? t('Execution approved and the Outcome started.') : t('Execution approved. The runtime has not confirmed it started yet.')
  if (action.action === 'sign-off-local-delivery') return t('Local delivery signed off. You can start the retro now.')
  if (action.action === 'start-retro') return t('The Outcome moved to retro. Its session has not confirmed it started yet.')
  return t('Decision recorded. Nothing was started.')
}

// ── Blueprints ─────────────────────────────────────────────────────────────

export function blueprintApprovalArgs(blueprint: KanaBlueprint): Json {
  if (blueprint.summary || !blueprint.digest) throw new Error(t('This revision was not displayed with its digest. Reopen it before approving.'))
  return {
    outcomeId: blueprint.outcomeId,
    artifactId: blueprint.artifactId,
    expectedVersion: blueprint.version,
    displayedBlueprintDigest: blueprint.digest,
  }
}

export function canApproveBlueprint(blueprint: KanaBlueprint): boolean {
  return !blueprint.summary && blueprint.status === 'pending-review' && blueprint.phase !== 'baseline' && Boolean(blueprint.digest) && blueprint.version > 0
}

export function readBlueprintApproval(data: Json, blueprint: KanaBlueprint): number {
  if (data.kind !== 'kanaeru-blueprint-approval' || data.status !== 'recorded' || data.artifactId !== blueprint.artifactId ||
      data.outcomeId !== blueprint.outcomeId || data.approvedRevision !== blueprint.version ||
      !Number.isSafeInteger(data.version) || data.version !== blueprint.version + 1)
    throw new Error(t('Kana did not confirm the approval. Reopen the Blueprint before retrying.'))
  return Number(data.version)
}

export function readBlueprint(data: Json, outcomeId: string, artifactId: string): KanaBlueprint {
  const blueprint = isRecord(data.blueprint) ? data.blueprint : undefined
  const source = blueprint && isRecord(blueprint.source) ? blueprint.source : undefined
  if (data.kind !== 'artifact-presentation' || !blueprint || !source || source.outcomeId !== outcomeId || source.artifactId !== artifactId)
    throw new Error(t('Kana opened another Blueprint than the one asked for.'))
  const artifactType = text(blueprint.artifactType)
  const content = typeof blueprint.content === 'string' ? blueprint.content : ''
  const digest = data.detail === undefined && content.trim() && typeof data.displayedBlueprintDigest === 'string' && DIGEST.test(data.displayedBlueprintDigest) ? data.displayedBlueprintDigest : undefined
  const title = text(blueprint.title)
  const drawing = drawBlueprint(artifactType, content)
  return {
    outcomeId,
    artifactId,
    artifactType,
    title: !title || title === artifactType ? artifactTypeLabel(artifactType) : title,
    version: Number(source.artifactVersion) || 0,
    status: text(source.status),
    phase: text(source.phase),
    markdown: blueprintMarkdown(artifactType, content),
    ...(data.detail === 'summary' ? { summary: true as const } : {}),
    ...(drawing ? { drawing } : {}),
    ...(digest ? { digest } : {}),
  }
}

/** Kana's picture of a Blueprint, lifted from its self-contained page. */
export function readPicture(data: Json, blueprint: KanaBlueprint): { picture?: KanaPicture; note?: string } {
  if (data.kind !== 'blueprint-artifact' || data.artifactId !== blueprint.artifactId) return { note: t('Kana drew another Blueprint.') }
  if (Number(data.version) !== blueprint.version) return { note: t("Kana's picture is of v{0}; reopen the Blueprint to see the newest revision.", String(data.version)) }
  const html = typeof data.html === 'string' ? data.html : ''
  const template = /<template id="kana-picture"(?: data-heading="[^"]*")?>([\s\S]*?)<\/template>/.exec(html)?.[1] ?? ''
  const svg = /<svg[\s\S]*<\/svg>/.exec(template)?.[0]
  if (!svg) return { note: t('Kana has no picture for a {0} Blueprint; its text is above.', artifactTypeLabel(blueprint.artifactType)) }
  if (svg.length > 131_000) return { note: t('The picture is too large to draw here; its text is above.') }
  const open = /<svg\b[^>]*>/.exec(svg)?.[0] ?? ''
  const box = /viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/.exec(open)
  const width = Number(/\swidth="([\d.]+)"/.exec(open)?.[1] ?? box?.[3]) || 960
  const height = Number(/\sheight="([\d.]+)"/.exec(open)?.[1] ?? box?.[4]) || 540
  // Kana draws with dark ink; some kinds bring no paper, and were unreadable on a dark pane.
  const paper = `<rect x="${box?.[1] ?? 0}" y="${box?.[2] ?? 0}" width="100%" height="100%" fill="#ffffff"/>`
  return { picture: { svg: svg.replace(open, () => `${open}${paper}`), width, height } }
}

/**
 * Long text split at line ends into pages the pane draws one at a time. A
 * fenced block that runs over is closed on its page and opened again on the
 * next: without its fence, a page of source was read, and translated, as prose
 * (2026-12-24).
 */
export function pages(markdown: string, size = 12_000): string[] {
  const out: string[] = []
  let current = ''
  // The open fence's own line, '' outside one.
  let fence = ''
  const turn = () => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(fence)?.[1]
    out.push(mark ? `${current}\n${mark}` : current)
    current = fence
  }
  for (const line of markdown.split('\n')) {
    if (current && current !== fence && current.length + line.length + 1 > size) turn()
    let rest = line
    while (rest.length > size) {
      if (current && current !== fence) turn()
      current = current ? `${current}\n${rest.slice(0, size)}` : rest.slice(0, size)
      rest = rest.slice(size)
      turn()
    }
    current = current ? `${current}\n${rest}` : rest
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (mark && (!fence || (mark.startsWith(/^\s*(`{3,}|~{3,})/.exec(fence)![1]!) && line.trim() === mark))) fence = fence ? '' : line
  }
  if (current || !out.length) out.push(current)
  return out
}

// ── Delivery ───────────────────────────────────────────────────────────────

export function readDelivery(outcome: Json, tasks: Json, readAt: number): KanaDelivery {
  const record = isRecord(outcome.outcome) ? outcome.outcome : outcome
  const items = list(tasks.tasks).filter(isRecord)
  const pagination = isRecord(tasks.pagination) ? tasks.pagination : {}
  return {
    outcomeId: text(record.outcomeId),
    name: text(record.name) || t('Outcome'),
    phase: text(record.currentPhase) || 'unknown',
    tasks: items.map(task => ({ name: text(task.name) || text(task.title) || t('Task'), status: text(task.status) || 'unknown', phase: text(task.phase) })),
    totalTasks: Number(pagination.totalRecords) || items.length,
    readAt,
  }
}

// ── Where the person can finish what Claude Code cannot draw ───────────────

/** A new claude.ai chat that asks Claude to open this work in Kana's card. */
export function claudeChatLink(selection: KanaSelection | null, what = 'review'): string {
  const where = selection
    ? `my Kanaeru workspace "${selection.workspaceTitle}"${selection.outcomeName ? `, Outcome "${selection.outcomeName}"` : ''}`
    : 'my Kanaeru workspaces'
  const ask = `Open ${where} in the Kana card so I can ${what} there.`
  return `https://claude.ai/new?q=${encodeURIComponent(ask)}`
}

export function statusLine(selection: KanaSelection | null, review: { phase?: string; actions: KanaHumanAction[]; blueprints: KanaBlueprintRow[] } | null, turn: KanaTurn | null): string {
  if (!selection) return t('Kana · pick a workspace with /kana')
  const parts = ['Kana', selection.outcomeName ? say(selection.outcomeName) : say(selection.workspaceTitle)]
  if (review?.phase) parts.push(tr(review.phase))
  const waiting = review ? review.actions.filter(canDecide).length + review.blueprints.filter(bp => bp.status === 'pending-review').length : 0
  if (waiting) parts.push(t('{0} waiting on you', waiting))
  if (turn && turn.messageId && !TERMINAL.has(turn.status)) parts.push(t('Kana is replying'))
  return parts.join(' · ')
}

// ── What the pane leads with ───────────────────────────────────────────────

/** One thing that waits on the person, with the one press that moves it on. */
export type Waiting = {
  kind: 'round' | 'blueprint' | 'decision' | 'gap'
  /** A stable key for its row and button. */
  key: string
  title: string
  detail: string
  /** The words on the button that goes to it. Never a decision itself. */
  actionLabel: string
  artifactId?: string
  /** For `gap`: the Outcome whose questions the press opens. */
  outcomeId?: string
}

/** What was waiting at the last read of a session, and which of it was announced. */
export type Announced = { seen: readonly string[]; raised: readonly string[] }

/**
 * Which waiting items to announce with a desktop notification, and which
 * earlier ones to take back. The first read of a session only notes what
 * waits, so opening the pane announces nothing already there. A later read
 * announces each item it had not seen, and takes back each announced one
 * that no longer waits (answered, approved or decided).
 */
export function notificationsDue(held: Announced | undefined, waiting: readonly Waiting[]): { raise: Waiting[]; cancel: string[]; next: Announced } {
  const keys = waiting.map(item => item.key)
  if (!held) return { raise: [], cancel: [], next: { seen: keys, raised: [] } }
  const raise = waiting.filter(item => !held.seen.includes(item.key))
  const cancel = held.raised.filter(key => !keys.includes(key))
  const raised = [...held.raised.filter(key => keys.includes(key)), ...raise.map(item => item.key)]
  return { raise, cancel, next: { seen: keys, raised } }
}

/**
 * Everything that waits on the person, the one to do first leading: Kana's
 * open question round (Kana waits on it), then each Blueprint awaiting review
 * (the gates after them need them), then each decision that can be pressed.
 * A row only leads to the thing; a decision is made on its own card, where
 * its review shows.
 */
export function waitingOnYou(
  review: { actions: KanaHumanAction[]; blueprints: KanaBlueprintRow[] } | null,
  round: KanaRound | null,
  gaps: readonly KanaGap[] = [],
): Waiting[] {
  const out: Waiting[] = []
  // Kana's filed questions: she waits on them before Planning can finish.
  if (gaps.length) {
    out.push({
      kind: 'gap',
      key: `gaps-${gaps[0]!.outcomeId}`,
      title: gaps.length === 1 ? t("Kana's question") : t("Kana's {0} questions", gaps.length),
      detail: `${say(gaps[0]!.question)}${gaps.length > 1 ? t(' (+{0} more)', gaps.length - 1) : ''}`,
      actionLabel: gaps.length === 1 ? t('Answer her question') : t('Answer her {0} questions', gaps.length),
      outcomeId: gaps[0]!.outcomeId,
    })
  }
  if (round && round.questions.length) {
    const first = round.questions[0]!
    const more = round.questions.length - 1
    out.push({
      kind: 'round',
      key: `round-${round.messageId}`,
      title: t("Kana's question"),
      detail: `${first.header ? `${say(first.header)}: ` : ''}${say(first.question)}${more > 0 ? t(' (+{0} more)', more) : ''}`,
      actionLabel: t('Answer Kana'),
    })
  }
  for (const bp of review?.blueprints ?? []) {
    if (bp.status !== 'pending-review') continue
    out.push({
      kind: 'blueprint',
      key: `bp-${bp.artifactId}`,
      title: `${tr(bp.title)} v${bp.version}`,
      detail: t('Blueprint awaiting your review'),
      actionLabel: t('Review {0} v{1}', tr(bp.title), bp.version),
      artifactId: bp.artifactId,
    })
  }
  for (const action of review?.actions ?? []) {
    if (!canDecide(action)) continue
    out.push({ kind: 'decision', key: `decision-${action.action}-${action.targetId}`, title: decisionTitle(action.title, say), detail: (action.description && say(action.description)) || t('A decision Kana needs from you'), actionLabel: t('Open the decision') })
  }
  return out
}

/** A Blueprint status as a short pill: its words and its tone. */
export function statusPill(status: string): { label: string; tone: 'success' | 'warning' | 'subtle' } {
  if (status === 'approved') return { label: t('Approved'), tone: 'success' }
  if (status === 'pending-review') return { label: t('Waiting'), tone: 'warning' }
  return { label: artifactStatusLabel(status) || t('Unknown'), tone: 'subtle' }
}

/** Where an Outcome stands among Kana's phases: dots, the label and the count. */
export function phaseRail(phase: string | undefined): { dots: string; label: string; at: number; count: number } {
  const at = phase ? PHASES.indexOf(phase as (typeof PHASES)[number]) : -1
  const label = phase ? tr(phase[0]!.toUpperCase() + phase.slice(1)) : t('Phase unknown')
  return {
    dots: PHASES.map((_, i) => (i < at ? '●' : i === at ? '◉' : '○')).join('─'),
    label: at >= 0 ? t('{0} · {1} of {2}', label, at + 1, PHASES.length) : label,
    at,
    count: PHASES.length,
  }
}

/** A Blueprint's readable text as sections, by its headings, each closed or open on its own. */
export type BlueprintSection = { title: string; body: string }

export function blueprintSections(markdown: string): BlueprintSection[] {
  const lines = markdown.split('\n')
  // A heading's level per line, none inside a fenced block (a d2 comment is no heading).
  let fenced = ''
  const levels = lines.map(line => {
    const fence = /^(`{3,}|~{3,})/.exec(line)?.[1]
    if (fence && (!fenced || fence.startsWith(fenced))) {
      fenced = fenced ? '' : fence
      return 0
    }
    return fenced ? 0 : (/^(#{1,4}) \S/.exec(line)?.[1]?.length ?? 0)
  })
  const found = levels.filter(level => level > 0)
  if (!found.length) return [{ title: t('Details'), body: markdown.trim() }]
  const top = Math.min(...found)
  const out: BlueprintSection[] = []
  const lead: string[] = []
  let current: { title: string; lines: string[] } | undefined
  lines.forEach((line, index) => {
    if (levels[index] === top) {
      if (current) out.push({ title: current.title, body: current.lines.join('\n').trim() })
      current = { title: line.replace(/^#+ /, '').replace(/ _(\([^()]*\))_$/, ' $1').trim(), lines: [] }
    } else (current ? current.lines : lead).push(line)
  })
  if (current) out.push({ title: current.title, body: current.lines.join('\n').trim() })
  const before = lead.join('\n').trim()
  const filled = out.filter(section => section.body)
  return before ? [{ title: t('Summary'), body: before }, ...filled] : filled.length ? filled : out
}

/** What a Blueprint's text holds at a glance: its sections and what this revision changed. */
export function blueprintStats(markdown: string): { sections: number; added: number; modified: number; removed: number } {
  const count = (word: TextKey) => markdown.split(`_(${t(word)})_`).length - 1
  return { sections: blueprintSections(markdown).length, added: count('added'), modified: count('modified'), removed: count('removed') }
}

/** The figures under a Blueprint's title, as one line. */
export function blueprintSummary(bp: KanaBlueprint): string {
  const stats = blueprintStats(bp.markdown)
  const changes = [stats.added && t('{0} added', stats.added), stats.modified && t('{0} changed', stats.modified), stats.removed && t('{0} removed', stats.removed)].filter(Boolean)
  return [
    artifactTypeLabel(bp.artifactType),
    bp.phase === 'baseline' ? t('baseline') : '',
    t(stats.sections === 1 ? '{0} section' : '{0} sections', stats.sections),
    changes.length ? t('What changed in v{0}: {1}', bp.version, changes.join(', ')) : '',
  ].filter(Boolean).join(' · ')
}

const TASK_GROUPS: { title: TextKey; mark: string; statuses: readonly string[] }[] = [
  { title: 'Running', mark: '◐', statuses: ['in-progress', 'running', 'executing'] },
  { title: 'In review', mark: '◉', statuses: ['in-review', 'pending-review', 'review'] },
  { title: 'Ready', mark: '○', statuses: ['approved', 'ready', 'queued', 'pending', 'todo', 'planned'] },
  { title: 'Done', mark: '✓', statuses: ['done', 'completed', 'complete'] },
  { title: 'Deferred', mark: '–', statuses: ['deferred', 'cancelled', 'skipped'] },
]

/** A delivery's tasks by where they stand, the live ones first; a status Kana adds later lands under Other. */
export function taskGroups(tasks: readonly KanaDelivery['tasks'][number][]): { title: string; mark: string; tasks: KanaDelivery['tasks'][number][] }[] {
  const known = new Set(TASK_GROUPS.flatMap(group => group.statuses))
  const groups = TASK_GROUPS.map(group => ({ title: t(group.title), mark: group.mark, tasks: tasks.filter(task => group.statuses.includes(task.status)) }))
  groups.push({ title: t('Other'), mark: '·', tasks: tasks.filter(task => !known.has(task.status)) })
  return groups.filter(group => group.tasks.length > 0)
}

/** Tasks done of those that count (a deferred task does not). */
export function deliveryProgress(delivery: KanaDelivery): { done: number; total: number; text: string } {
  const counted = delivery.tasks.filter(task => !TASK_GROUPS[4]!.statuses.includes(task.status))
  const done = counted.filter(task => TASK_GROUPS[3]!.statuses.includes(task.status)).length
  const total = counted.length
  const scope = delivery.totalTasks > delivery.tasks.length ? t(' on this page') : ''
  return { done, total, text: t('{0} of {1} tasks done{2}', done, total, scope) }
}

/**
 * The start of a long message, cut at a paragraph or line end, and how many
 * lines were left out; a message short enough comes back whole.
 */
export function messagePreview(markdown: string, size = 700): { text: string; hidden: number } {
  if (markdown.length <= size * 1.5) return { text: markdown, hidden: 0 }
  const head = markdown.slice(0, size)
  const cut = Math.max(head.lastIndexOf('\n\n'), head.lastIndexOf('\n'))
  const shown = cut > size / 3 ? head.slice(0, cut) : head
  const hidden = markdown.slice(shown.length).split('\n').filter(line => line.trim()).length
  // A cut inside a fenced block would draw the rest as code: close it.
  const fence = (shown.match(/^(```|~~~)/gm) ?? []).length % 2 === 1 ? '\n```' : ''
  return { text: `${shown.trimEnd()}${fence}\n\n…`, hidden: Math.max(1, hidden) }
}
