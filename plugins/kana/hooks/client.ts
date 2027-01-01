// What the pane does: reads through the Kana MCP server the session already
// has connected, and the decisions a person presses, sent with the same
// tools and arguments as Kana's MCP App card. Nothing here runs because the
// model asked; every write starts from a press, a typed field or a command
// the person ran.

import { journeyPage, screenCaptions } from './journey-preview'
import { journeysApproved, type Layers, type LayerMove, type ReadLayer, type Preview, readLayers, readScenarios, sameSession, sameLayer, taskOf, visibleJourneys } from './layers'
import type {
  InboxCard, SourceItem, SourceMenu, SourceKind,
  KanaChoice, KanaComposer, KanaTarget,
  KanaBlueprint,
  KanaChat,
  KanaDelivery,
  KanaGaps,
  KanaHumanAction,
  KanaPicks,
  KanaReview,
  KanaRound,
  KanaLive, KanaPicture,
  KanaNotice,
  KanaScreen,
  KanaScreens,
  KanaSelection,
  KanaSession,
  KanaSessions,
  KanaTaskJourneys,
  KanaTurn,
  KanaWorkspace,
  KanaWorkspaces,
} from '../types'
import {
  answerArgs,
  sendTarget,
  blueprintApprovalArgs,
  canApproveBlueprint,
  canDecide,
  humanActionArgs,
  isRoundAnswered,
  latestReply,
  questionSource,
  matchWorkspaces,
  payload,
  wordsOf,
  readAnswer,
  needsHandoff,
  readBlueprint,
  readDelivery,
  readDispatch,
  machinePressure,
  busyMachineHint,
  readGaps,
  readMessages,
  readSessionChat,
  readPicture,
  readPreparation,
  readTaskJourneys,
  readHumanReceipt,
  readBlueprintApproval,
  explainFailure,
  missingPreparation,
  readResponse,
  readReview,
  readOutcomeBlueprints,
  readRound,
  readOverviewOutcomes,
  readSessions,
  readWorkspaces,
  selectSession,
  serverOfTool,
  findServer,
  TERMINAL,
  isInFlight,
  SENDING_STALE_MS,
  isKanaWriting,
  needsFollow,
  togglePick,
  notificationsDue,
  withEarlierKept,
  withTextTimes,
  withEarlierPage,
  waitingOnYou,
  type Announced,
  type Json,
  type McpResult,
} from './kana'
import type { Dress, LiveAct, LiveScreens } from './live'
import { MOST_SCREENS, readScreens, screensPage, type Screen } from './screens'
import { internalReview, isRecord, list, text, STARTED_PHASES, STEP_SESSIONS } from './steps'
import { currentLanguage, t, tr } from './text'

/** One `$.state` value, read and changed through the hooks module's own atoms. */
export type Cell<T> = { get: () => Promise<T>; set: (change: (value: T) => T) => Promise<T> }

export const noticeText = (notice: KanaNotice) => typeof notice === 'string' ? notice : notice.text

/**
 * What this file may do with the engine. The hooks module builds it from `$`
 * (a hooks module spells every engine call `$.noun.event(...)` where it
 * runs), so this file holds the flow and the module holds the calls.
 */
export type Port = {
  state: {
    screen: Cell<KanaScreen>
    server: Cell<string>
    notice: Cell<KanaNotice>
    busy: Cell<string>
    capability: Cell<string>
    sources: Cell<SourceMenu | null>
    composer: Cell<KanaComposer | null>
    drafts: Cell<Record<string, string>>
    seen: Cell<Record<string, string>>
    workspaceFilter: Cell<string>
    blueprintPage: Cell<number>
    blueprintSection: Cell<number>
    zoom: Cell<number>
    blueprintGroup: Cell<number>
    showsCards: Cell<boolean>
    screens: Cell<KanaScreens | null>
    expanded: Cell<string[]>
    olderShown: Cell<Record<string, number>>
    blueprintFrom: Cell<KanaScreen>
    openSteps: Cell<string[]>
    showEarlierSteps: Cell<boolean>
    openTree: Cell<string[]>
    layers: Cell<Layers | null>
    selection: Cell<KanaSelection | null>
    workspaces: Cell<KanaWorkspaces | null>
    sessions: Cell<KanaSessions | null>
    chat: Cell<KanaChat | null>
    turn: Cell<KanaTurn | null>
    round: Cell<KanaRound | null>
    picks: Cell<KanaPicks | null>
    review: Cell<KanaReview | null>
    blueprint: Cell<KanaBlueprint | null>
    delivery: Cell<KanaDelivery | null>
    taskJourneys: Cell<Record<string, KanaTaskJourneys> | null>
    gaps: Cell<KanaGaps | null>
    wordsIn: Cell<string>
    sending: Cell<string[]>
  }
  top: () => Promise<unknown>
  paneApprovalAvailable?: boolean
  journeyReviewAvailable?: boolean
  openingBlueprint?: { artifactId: string }
  mcp: (server: string, tool: string, args: Json) => Promise<McpResult>
  connectKana: () => Promise<string | undefined>
  tools: () => Promise<readonly { name: string }[]>
  now: () => Promise<number>
  toast: (text: string) => void
  /** A desktop notification under `key`, which a later `cancelNotify` takes back; absent where nothing raises one. */
  notify?: (text: string, options: { title: string; key: string }) => Promise<unknown>
  cancelNotify?: (key: string) => Promise<unknown>
  storeGet: (key: string) => Promise<unknown>
  storeSet: (key: string, value: unknown) => Promise<void>
  after: (ms: number, work: () => void) => void
  /** The open mockup's screens, running in a browser with no window and no network. */
  live: LiveScreens
  /** Opens a page in the person's browser. */
  openPage: (page: string, name: string) => Promise<void>
  /** Puts one line of the Kana conversation into the Claude Code chat; absent where nothing draws it. */
}

/** One message of the Kana conversation shown in the Claude Code chat. */

/** `isMoved`: it went to another session than the one in view, which `text` names. */
export type SendResult = { isSent: boolean; text: string; isMoved?: boolean }

export const PANE = 'kana'
const STORE_KEY = 'last-v2'
const RECENT_KEPT = 4

let configuredServer = ''
/** Bumped by every new turn, so an older follow loop stops. */
let followGeneration = 0
/** A new read or an approval supersedes an earlier decision read. */
let reviewGeneration = 0
/** Separate polls can read the same review. Only the newest list may update its rows. */
let blueprintListGeneration = 0
let lastBlueprintList = 0
/** The reply this module copy's live follow loop reads; a reload starts with none. */
let following: string | undefined
/** Bumped to stop the live chat loop; a session change or a new loop does it. */
let liveGeneration = 0
let liveRunning = false
let claims = 0
/**
 * Per Kana session: the ids already posted into the Claude Code chat. A
 * session read for the first time is only noted, so its history is not
 * posted again after a start or a reload.
 */
/** Reads of a reply that may fail in a row before the loop rests until the next poll. */
const FOLLOW_ATTEMPTS = 5

/**
 * The server the kept Workspace was read on, from the last session. It is not
 * trusted as such: `serverName` takes it only while this session lists it.
 */
let keptServer = ''

export const DEFAULT_URL = 'https://api.kanaeru.ai/mcp/client'
let dedicated = false
const missingTools = new WeakMap<Port, Set<string>>()
export const usesDedicatedUrl = () => dedicated

export function configure(server: string, url = DEFAULT_URL): void {
  configuredServer = server.trim()
  dedicated = url !== DEFAULT_URL
  keptServer = ''
}

export function connectionError(url: string, server: string, previous: string): string {
  if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?(?:\/[^?#\\\s]*)?$/i.test(url) || (url !== DEFAULT_URL && server && server !== 'auto'))
    return t('Set Kana MCP URL to the HTTPS endpoint from your administrator and set the server name to auto. Restart Claude Code.')
  return previous && previous !== url ? t('The Kana MCP URL changed. Start a new Claude Code session to connect.') : ''
}

/** The server the pane reads Kana from: the pinned option, the one it kept, else the first serving Kana's client tools. */
export const activeServer = (server: string) => !dedicated && configuredServer && configuredServer !== 'auto' ? configuredServer : server
export async function serverName(P: Port): Promise<string> {
  // A dedicated installation must never probe another connection with a workspace ID.
  if (dedicated) {
    // The host resolves the manifest key even when it has deduplicated the URL.
    const own = await P.connectKana()
    if (!own) throw new Error(t('In /mcp, check the Kana plugin URL and sign in. Then run /kana setup again.'))
    await P.state.server.set(() => own)
    return own
  }
  if (configuredServer && configuredServer !== 'auto') return configuredServer
  const known = await P.state.server.get()
  if (known) return known
  // The connected server that serves Kana's client tools, whatever /mcp calls
  // it: the one the kept Workspace was read on while it is still listed, as a
  // Workspace id means nothing to another Kana. With none kept, the server that
  // knows the Workspace in view, else the first.
  const names = (await P.tools()).map(tool => serverOfTool(tool.name, 'kanaeru_list_conversations')).filter((name): name is string => Boolean(name))
  const conversationId = (await P.state.selection.get())?.conversationId
  const knows = conversationId
    ? async (server: string) => {
        payload(await P.mcp(server, 'kanaeru_read_workspace_overview', { conversationId }), 'kanaeru_read_workspace_overview')
        return true
      }
    : undefined
  const name = await findServer(names, keptServer, knows)
  if (name) {
    await P.state.server.set(() => name)
    return name
  }
  throw new Error(t('Finish account setup in Kana. In /mcp, choose Kanaeru and sign in. Then run /kana setup again.'))
}

// A request id identifies one draft. A retry of that draft uses the same id.
export const draftId = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c =>
  (c === 'x' ? Math.floor(Math.random() * 16) : 8 + Math.floor(Math.random() * 4)).toString(16))

export function webOrigin(server: string): string {
  if (dedicated) return ''
  const name = configuredServer && configuredServer !== 'auto' ? configuredServer : server
  if (/^kana[-_]stg$|^kana[-_]staging$/i.test(name)) return 'https://stg.kanaeru.ai'
  return !name || name === 'kanaeru' || name === 'plugin:kana:kanaeru' || name === 'plugin_kana_kanaeru' ? 'https://app.kanaeru.ai' : ''
}

type SessionRef = { conversationId: string; kanaSessionId: string }

function sourceKinds(context: Json): SourceKind[] {
  const sources = context.contextSources
  if (!isRecord(sources)) return []
  const choices: SourceKind[] = []
  for (const account of list(sources.connectors)) {
    if (!isRecord(account) || account.status !== 'connected' || !text(account.id)) continue
    const provider = list(sources.providers).find(p => isRecord(p) && p.type === account.type)
    if (!isRecord(provider)) continue
    for (const type of list(provider.browseItemTypes).map(text).filter(Boolean)) {
      choices.push({ connectorId: text(account.id), connectorType: text(account.type), itemType: type,
        label: (text(account.name) || text(provider.displayName)) + ' · ' + type, live: list(provider.liveItemTypes).includes(type) })
    }
  }
  for (const provider of list(sources.providers)) {
    if (!isRecord(provider) || provider.authMode !== 'url-only') continue
    for (const itemType of list(provider.browseItemTypes).map(text).filter(Boolean))
      choices.push({ connectorType: text(provider.type), itemType, label: text(provider.displayName) + ' · URL', live: false })
  }
  return choices
}

export async function openSources(P: Port, session?: SessionRef): Promise<void> {
  const draft = await P.state.composer.get()
  if (!session && (draft?.kind !== 'new' || draft.submittedLocale)) return
  const id = draftId()
  await P.state.notice.set(() => '')
  await step(P, t('Reading sources'), async () => {
    const context = await data(P, 'kanaeru_get_workspace_creation_context')
    let existing: string[] = []
    if (session) {
      const held = await data(P, 'kanaeru_list_context_sources', { kanaSessionId: session.kanaSessionId })
      if (held.kanaSessionId !== session.kanaSessionId || !(await isCurrent(P, session))) return
      existing = list(held.sources).filter(isRecord).map(item =>
        [text(item.title) || text(item.url), text(item.status), text(item.lastSyncedAt)].filter(Boolean).join(' · '))
    }
    const form = await P.state.composer.get()
    if (!session && (form?.kind !== 'new' || draft?.kind !== 'new' || form.submittedLocale || form.id !== draft.id)) return
    const accounts = isRecord(context.contextSources) ? list(context.contextSources.connectors) : []
    const unavailable = accounts.filter(isRecord).filter(item => item.status !== 'connected')
      .map(item => [text(item.name) || text(item.type), text(item.status)].filter(Boolean).join(' · '))
    await P.state.sources.set(() => ({ id, unavailable, session, draft: !session && form?.kind === 'new' ? form.id : undefined,
      choices: sourceKinds(context), existing, items: [], query: '' }))
  })
}

function sourceItem(kind: SourceKind, row: Json, mode: SourceItem['contextMode'] = 'snapshot'): SourceItem {
  const url = text(row.url)
  if (!/^https:\/\/[^/\s]+\//i.test(url)) throw new Error(t('Use an HTTPS source URL.'))
  return { ...(kind.connectorId ? { connectorId: kind.connectorId } : {}), connectorType: kind.connectorType, itemType: kind.itemType, url,
    ...(text(row.title) ? { title: text(row.title) } : {}),
    ...(text(row.externalId) ? { externalId: text(row.externalId) } : {}),
    ...(text(row.providerAccountId) ? { providerAccountId: text(row.providerAccountId) } : {}), contextMode: mode }
}

export async function browseSources(P: Port, menu: SourceMenu, selected: SourceKind, input: string, cursor?: string): Promise<void> {
  const id = draftId()
  const query = input.trim()
  const next = await P.state.sources.set(old => old?.id === menu.id
    ? { ...old, id, selected, query, candidate: undefined, items: [], cursor: undefined } : old)
  if (next?.id !== id) return
  await P.state.notice.set(() => '')
  await step(P, t('Reading sources'), async () => {
    if (/^https:\/\//i.test(query)) return validateSource(P, next, sourceItem(selected, { url: query }))
    if (!selected.connectorId) {
      if (query) throw new Error(t('Use an HTTPS source URL.'))
      return
    }
    const result = await data(P, 'kanaeru_get_workspace_creation_context', {
      connectorId: selected.connectorId, itemType: selected.itemType, ...(query ? { query } : {}), ...(cursor ? { cursor } : {}),
    })
    const page = isRecord(result.contextSources) ? result.contextSources.browse : null
    if (!isRecord(page) || page.connectorId !== selected.connectorId || page.itemType !== selected.itemType)
      throw new Error(t('Check the connection in Kana and try again.'))
    const items = list(page.items).filter(isRecord).map(row => sourceItem(selected, row))
    await P.state.sources.set(old => old?.id === id ? { ...old, items, cursor: text(page.nextCursor) } : old)
  })
}

export async function validateSource(P: Port, menu: SourceMenu, source: SourceItem): Promise<void> {
  const choice = menu.selected
  if (!choice || (source.contextMode === 'live' && !choice.live)) return
  await step(P, t('Checking access'), async () => {
    const result = await data(P, 'kanaeru_get_workspace_creation_context', { source })
    const item = isRecord(result.contextSources) ? result.contextSources.validatedSource : null
    if (!isRecord(item) || item.connectorType !== choice.connectorType || item.connectorId !== choice.connectorId ||
        item.itemType !== choice.itemType || item.contextMode !== source.contextMode)
      throw new Error(t('Check the connection in Kana and try again.'))
    const candidate = sourceItem(choice, item, source.contextMode)
    await P.state.sources.set(old => old?.id === menu.id ? { ...old, id: draftId(), candidate } : old)
  })
}

export async function addSource(P: Port, menu: SourceMenu): Promise<void> {
  const { candidate, session } = menu
  if (!candidate) return
  await once(P, 'attach-source', async () => {
    if ((await P.state.sources.get())?.id !== menu.id) return
    if (session) {
      if (!(await isCurrent(P, session))) return
      await P.state.sources.set(() => null)
      const result = await step(P, t('Attaching source'), () => data(P, 'kanaeru_attach_context_source', {
        kanaSessionId: session.kanaSessionId, source: candidate,
      }))
      if (!await isCurrent(P, session)) return
      await P.state.notice.set(() => result?.kind === 'session-context-source-attached' && result.kanaSessionId === session.kanaSessionId
        ? t('Source attached.') : t('Check Sources before trying again.'))
      return
    }
    await P.state.composer.set(old => {
      if (old?.kind !== 'new' || old.submittedLocale || old.id !== menu.draft || old.sources.length >= 30) return old
      const sources = old.sources.filter(item => item.url !== candidate.url || item.connectorId !== candidate.connectorId)
      return { ...old, id: draftId(), sources: [...sources, candidate] }
    })
    await P.state.sources.set(() => null)
  })
}

export function machineChoices(context: Json, machineId?: string) {
  const unavailable: string[] = []
  const choices: KanaChoice[] = []
  if (context.kind === 'workspace-creation-context') {
    for (const item of list(context.targets)) {
      if (!isRecord(item) || !text(item.machineId) || !text(item.runtimeType)) continue
      if (machineId && item.machineId !== machineId) continue
      if (item.available !== true || context.eligible !== true) {
        unavailable.push([text(item.machineName), text(item.runtimeType), t('Unavailable')].filter(Boolean).join(' · '))
        continue
      }
      const blocked = new Set(list(item.modelAvailability).filter(isRecord).filter(m => m.available === false).map(m => text(m.selector)))
      choices.push({ machineId: text(item.machineId), name: text(item.machineName) || t('Connected machine'),
        runtimeType: text(item.runtimeType), models: list(item.models).map(text).filter(name => name && !blocked.has(name)) })
    }
  }
  // A display name can refer to more than one connected machine. Keep
  // duplicate names distinct in both the picker and its confirmation.
  const names = new Map<string, Set<string>>()
  for (const item of choices) {
    if (!names.has(item.name)) names.set(item.name, new Set())
    names.get(item.name)!.add(item.machineId)
  }
  for (const item of choices) {
    const ids = names.get(item.name)!
    if (ids.size < 2) continue
    const suffix = item.machineId.slice(-8)
    item.name += ' · ' + ([...ids].some(id => id !== item.machineId && id.endsWith(suffix)) ? item.machineId : suffix)
  }
  if (context.reason === 'identity-link-required') unavailable.push(t('Finish account setup in Kana.'))
  return { choices, unavailable }
}

type Switch = Extract<KanaComposer, { kind: 'switch' }>

/** The same rule gates both the visible control and a pending change at send time. */
export function runtimeBlock(session: KanaSession, replying: boolean): { label: string; reason: string } | undefined {
  if (!['vision', 'planning', 'review', 'refinement', 'task-planning', 'task-execution', 'retro', 'koa'].includes(session.sessionType))
    return { label: t('Runtime · Main session only'), reason: t('This session cannot change runtimes. Open the main session instead.') }
  if (session.status === 'completed' || session.status === 'failed')
    return { label: session.status === 'completed' ? t('Runtime · Session complete') : t('Runtime · Session failed'),
      reason: t('Choose an active session to change runtimes.') }
  if (session.status === 'needs-reopen')
    return { label: t('Runtime · Session paused'), reason: session.runtime
      ? t('Send a message to resume this session before changing runtimes.')
      : t('No saved runtime. Refresh this session or check its machine in Kana.') }
  if (session.status !== 'active')
    return { label: t('Runtime · Check session'), reason: t('Refresh to check this session before changing runtimes.') }
  if (replying)
    return { label: t('Runtime · Wait for reply'), reason: t('Change runtimes after Kana finishes replying.') }
  if (!session.runtime)
    return { label: t('Runtime · Not set'), reason: t('No saved runtime. Refresh this session or check its machine in Kana.') }
}

function switchChoices(context: Json, session: Pick<Switch, 'sessionType' | 'current'>) {
  const vision = session.sessionType === 'vision'
  const canMove = vision && context.visionMachineSwitch === true
  const types = context.sessionRuntimeSwitch
  const switchStatus: Switch['switchStatus'] = vision ? 'ready'
    : !Array.isArray(types) || !types.every(type => typeof type === 'string') ? 'server'
    : !types.length ? 'connection'
    : types.includes(session.sessionType) ? 'ready' : 'unsupported'
  const update = switchStatus === 'ready' ? machineChoices(context, canMove ? undefined : session.current.machineId) : { choices: [], unavailable: [] }
  return { ...update, canMove, switchStatus }
}

export function refreshChoices(old: KanaComposer, context: Json): KanaComposer {
  if (old.kind === 'switch') return { ...old, ...switchChoices(context, old), id: draftId(), checking: false, next: undefined, handoff: undefined }
  const update = machineChoices(context)
  if (old.submittedLocale) return old
  if (old.choice === undefined) return { ...old, ...update }
  const previous = old.choices[old.choice]
  const choice = update.choices.findIndex(item => item.machineId === previous?.machineId && item.runtimeType === previous.runtimeType)
  const reselect = choice < 0 || !!(old.model && !update.choices[choice]?.models.includes(old.model))
  return { ...old, ...update, reselect, ...(reselect ? { choice: undefined, model: undefined } : { choice }) }
}

export async function recheck(P: Port, draft: KanaComposer): Promise<void> {
  await step(P, t('Reading machines'), async () => {
    const context = await data(P, 'kanaeru_get_workspace_creation_context')
    await P.state.composer.set(old => {
      if (!old || old.kind !== draft.kind) return old
      if (old.kind === 'new' && draft.kind === 'new' && old.id === draft.id && !old.submittedLocale) return { ...refreshChoices(old, context), id: draftId() }
      if (old.kind === 'switch' && draft.kind === 'switch' && old.id === draft.id && !old.checking && !old.next) return refreshChoices(old, context)
      return old
    })
  })
}

export async function pickTarget(P: Port, title: string, session?: Pick<Switch, 'conversationId' | 'kanaSessionId' | 'sessionType' | 'current'>): Promise<void> {
  await P.state.sources.set(() => null)
  await step(P, t('Reading machines'), async () => {
    const context = await data(P, 'kanaeru_get_workspace_creation_context')
    if (session && !(await isCurrent(P, session))) return
    await P.state.notice.set(() => '')
    await P.state.composer.set(() => session
      ? { kind: 'switch', ...session, ...switchChoices(context, session), id: draftId() }
      : { kind: 'new', sources: [], id: draftId(), title, goal: '', ...machineChoices(context) })
  })
}

function visionTargetArgs(current: KanaTarget, next: KanaChoice): Json {
  return { previousRuntime: current.runtimeType, expectedMachineId: current.machineId, visionRuntime: next.runtimeType,
    ...(current.machineId !== next.machineId ? { visionMachineId: next.machineId } : {}) }
}

export async function selectTarget(P: Port, picker: Switch, next: KanaChoice): Promise<void> {
  const { conversationId, kanaSessionId, current } = picker
  const move = current.machineId !== next.machineId
  if (picker.switchStatus !== 'ready' || (move && (!picker.canMove || picker.sessionType !== 'vision')) || !(await isCurrent(P, picker))) return
  const id = draftId()
  const chosen = await P.state.composer.set(old => {
    if (old?.kind !== 'switch' || old.id !== picker.id || old.checking || old.next) return old
    if (!move && next.runtimeType === current.runtimeType) return null
    return { ...old, id, checking: move, reselect: false, next }
  })
  if (!move || chosen?.id !== id) return
  const handoff = await step(P, t('Checking saved work…'), async () => {
    const context = await data(P, 'kanaeru_get_workspace_creation_context', {
      conversationId, kanaSessionId, ...visionTargetArgs(current, next),
    })
    const plan = context.handoff
    if (context.visionMachineSwitch !== true || !machineChoices(context).choices.some(item => item.machineId === next.machineId && item.runtimeType === next.runtimeType) ||
        !isRecord(plan) || plan.toMachineId !== next.machineId ||
        (plan.fromMachineId !== undefined && plan.fromMachineId !== current.machineId) ||
        (plan.sourceRuntimeId !== null && !text(plan.sourceRuntimeId)) ||
        typeof plan.degradedRestore !== 'boolean' || !text(plan.contextSummary) ||
        !(plan.required === true && plan.status === 'HANDOFF_REQUIRED' || plan.required === false && plan.status === 'READY'))
      throw new Error(t('The destination changed. Refresh and select a runtime again.'))
    const checkpoint = plan.fallbackCheckpoint
    const summary = [text(plan.contextSummary)]
    if (text(plan.toMachineName) && text(plan.toMachineName) !== next.name && !next.name.startsWith(text(plan.toMachineName) + ' · '))
      summary.unshift(t('Destination: {0}', text(plan.toMachineName)))
    if (isRecord(checkpoint) && checkpoint.missing === true) summary.push(t('No saved checkpoint. Only chat history is available.'))
    if (isRecord(checkpoint) && text(checkpoint.committedAt)) summary.push(t('Last checkpoint: {0}', text(checkpoint.committedAt)))
    if (typeof plan.stepsToRedo === 'number' && plan.stepsToRedo > 0) summary.push(t('Steps to repeat: {0}', String(plan.stepsToRedo)))
    return { sourceRuntimeId: plan.sourceRuntimeId === null ? null : text(plan.sourceRuntimeId),
      summary: summary.join(' '), degraded: plan.degradedRestore }
  })
  await P.state.composer.set(old => old?.kind !== 'switch' || old.id !== id ? old :
    handoff ? { ...old, checking: false, handoff } : { ...old, checking: false, reselect: true, next: undefined })
}

export function canCreate(draft: Extract<KanaComposer, { kind: 'new' }>): boolean {
  const title = draft.title.trim()
  const description = draft.goal.trim()
  return !draft.reselect && !!title && title.length <= 500 && !!description && description.length <= 20000 && draft.choices.length > 0
}

export async function createWorkspace(P: Port, draft: Extract<KanaComposer, {kind: 'new'}>): Promise<void> {
  const target = draft.choice === undefined ? undefined : draft.choices[draft.choice]
  if (!canCreate(draft) || (draft.choice !== undefined && !target) || (draft.model && !target?.models.includes(draft.model))) return
  await once(P, 'create-workspace', async () => {
    const locale = currentLanguage()
    const held = await P.state.composer.set(old =>
      old?.kind === 'new' && old.id === draft.id && !old.submittedLocale ? { ...old, submittedLocale: locale } : old)
    if (held?.kind !== 'new' || held.id !== draft.id || !held.submittedLocale) return
    const created = await step(P, t('Starting Vision'), async () => {
      const result = await data(P, 'kanaeru_create_workspace', {
        requestId: draft.id, visionTitle: draft.title.trim(), visionDescription: draft.goal.trim(),
        initialMessage: draft.goal.trim(), locale: held.submittedLocale,
        ...(draft.sources.length ? { connectorItems: draft.sources } : {}),
        ...(target ? { machineId: target.machineId, runtime: target.runtimeType } : {}), ...(draft.model ? { model: draft.model } : {}),
      })
      if (result.kind !== 'workspace-created' || !text(result.conversationId) || !text(result.initialKanaSessionId))
        throw new Error(t('Check your workspace list before trying again.'))
      return result
    })
    const active = await P.state.composer.get()
    if (!created || active?.kind !== 'new' || active.id !== draft.id) return
    await chooseWorkspace(P, { conversationId: text(created.conversationId), title: draft.title.trim(), lastActivityAt: text(created.createdAt) })
    await chooseSession(P, text(created.initialKanaSessionId))
  })
}

export async function setup(P: Port): Promise<string> {
  const signIn = t('Finish account setup in Kana. In /mcp, choose Kanaeru and sign in. Then run /kana setup again.') + (webOrigin('') ? '\n' + webOrigin('') + '/login' : '')
  let server: string
  try {
    server = await serverName(P)
  } catch {
    return signIn
  }
  try {
    const context = await data(P, 'kanaeru_get_workspace_creation_context')
    if (context.kind !== 'workspace-creation-context') throw new Error()
    const machines = new Map<string, Set<string>>()
    for (const target of list(context.targets)) {
      if (!isRecord(target) || target.available !== true || !text(target.runtimeType)) continue
      const name = text(target.machineName) || t('Connected machine')
      if (!machines.has(name)) machines.set(name, new Set())
      machines.get(name)!.add(text(target.runtimeType))
    }
    const ready = context.eligible === true && machines.size > 0
    return [t('Connected to {0}', server),
      ...(ready ? [...machines].map(([name, runtimes]) => name + ' · ' + [...runtimes].join(', ')) : [t('No runtime is ready. Connect a machine in Kana, then run /kana setup again.')]),
      ...(webOrigin(server) ? [webOrigin(server) + '/machine-connect'] : []),
      t('Open /kana to choose a workspace or /kana new to start one.'),
    ].join('\n')
  } catch {
    return t('Could not read machines from {0}. Check the connection in /mcp.', server)
  }
}

async function call(P: Port, tool: string, args: Json = {}): Promise<McpResult> {
  return P.mcp(await serverName(P), tool, args)
}
const data = async (P: Port, tool: string, args: Json = {}) => payload(await call(P, tool, args), tool)

const failure = (error: unknown) => explainFailure(error instanceof Error ? error.message : String(error))

/** Runs one step with a busy label, turning a failure into the pane's notice. */
async function step<T>(P: Port, label: string, work: () => Promise<T>, key?: string): Promise<T | undefined> {
  await P.state.busy.set(() => label)
  try {
    const value = await work()
    return value
  } catch (error) {
    // A connection can lose its private tools after the card is drawn.
    const missing = missingPreparation(error instanceof Error ? error.message : String(error))
    if (missing) {
      const unavailable = missingTools.get(P) ?? new Set<string>()
      unavailable.add(missing)
      missingTools.set(P, unavailable)
      const other = missing === 'action' ? 'blueprint' : 'action'
      await P.state.capability.set(old => canPrepare(old, other) ? other : 'web')
    }
    const text = failure(error)
    await P.state.notice.set(() => key ? { key, text } : text)
    return undefined
  } finally {
    await P.state.busy.set(() => '')
  }
}

/** Names each press that must reach Kana once; the pane draws it as on its way while `sending` holds it. */
export const pressKey = {
  journey: (id: string, snapshot: string) => 'journey-' + id + '-' + snapshot,
  round: (round: Pick<KanaRound, 'binding'>) => `round-${round.binding}`,
  gaps: (outcomeId: string) => `gap-${outcomeId}-`,
  gap: (outcomeId: string, gapId: string) => `gap-${outcomeId}-${gapId}`,
  /** Which decision, and the digest it was displayed with. */
  decision: (action: KanaHumanAction) => `decide-${action.action}-${action.targetId}-${(action.displayedReviewDigest ?? '').slice(0, 12)}`,
  approval: (bp: Pick<KanaBlueprint, 'artifactId' | 'version' | 'digest'>) => `approve-bp-${bp.artifactId}-v${bp.version}-${(bp.digest ?? '').slice(0, 12)}`,
  open: (artifactId: string) => `open-${artifactId}`,
}

/**
 * Runs a press once while it is on its way: taking its key is one
 * compare-and-set, so a second press before the pane is drawn again does
 * nothing. False for that second press.
 */
export async function once(P: Port, key: string, work: () => Promise<unknown>, noticeKey = key): Promise<boolean> {
  let isMine = false
  await P.state.sending.set(held => {
    isMine = !held.includes(key)
    return isMine ? [...held, key] : held
  })
  if (!isMine) return false
  try {
    await P.state.notice.set(old => typeof old !== 'string' && old.key === noticeKey ? '' : old)
    await work()
  } finally {
    await P.state.sending.set(held => held.filter(item => item !== key))
  }
  return true
}

/** The reply whose round was answered last, and how many were: a read begun before that must not bring the round back. */
let lastAnswered = { messageId: '', count: 0 }

/** Drops what belonged to the previous workspace or session. */
async function forget(P: Port, workspace: boolean): Promise<void> {
  P.openingBlueprint = undefined
  layerGeneration++
  await P.state.layers.set(() => null)
  await P.state.sources.set(() => null)
  await P.state.composer.set(() => null)
  if (workspace) {
    await P.state.sessions.set(() => null)
    await P.state.delivery.set(() => null)
  }
  // Another session's reply is not this one's: stop following it.
  followGeneration += 1
  reviewGeneration += 1
  following = undefined
  liveGeneration += 1
  liveRunning = false
  await P.state.turn.set(() => null)
  await P.state.chat.set(() => null)
  await P.state.round.set(() => null)
  await P.state.picks.set(() => null)
  await P.state.review.set(() => null)
  await P.state.blueprint.set(() => null)
  await P.state.expanded.set(() => [])
}

/** The workspace, and the session when it matters, a read was started for. */
type Scope = { conversationId: string; kanaSessionId?: string }

const scopeOf = (selection: KanaSelection, withSession = true): Scope =>
  withSession && selection.kanaSessionId
    ? { conversationId: selection.conversationId, kanaSessionId: selection.kanaSessionId }
    : { conversationId: selection.conversationId }

const inScope = (scope: Scope, held: { conversationId: string; kanaSessionId?: string } | null | undefined) =>
  Boolean(held) && held!.conversationId === scope.conversationId && (scope.kanaSessionId === undefined || held!.kanaSessionId === scope.kanaSessionId)

/**
 * Whether the person is still on what a read was started for. Every read
 * checks this after it returns, so a late answer for a workspace or session
 * the person has left never lands in the pane or pairs with the new ids.
 */
async function isCurrent(P: Port, scope: Scope): Promise<boolean> {
  return inScope(scope, await P.state.selection.get())
}

/** The chat of the session in view, or nothing while another one is held. */
async function selectedChat(P: Port): Promise<KanaChat | null> {
  const selection = await P.state.selection.get()
  const chat = await P.state.chat.get()
  return selection && inScope(scopeOf(selection), chat) && chat?.kanaSessionId === selection.kanaSessionId ? chat : null
}

export async function show(P: Port, screen: KanaScreen): Promise<void> {
  P.openingBlueprint = undefined
  await P.state.notice.set(() => '')
  await P.state.screen.set(() => screen)
}

/**
 * Lets go of what was read in another language. Reads word their gaps as they
 * land ("You", "Untitled workspace", a decision's text), and $.state outlives
 * the reload that changes the `language` option. The open Blueprint stays
 * until it is read again, since the pane is on it. Answers in progress stay.
 */
async function dropOldWords(P: Port): Promise<void> {
  await P.state.workspaces.set(() => null)
  await P.state.sessions.set(() => null)
  await P.state.gaps.set(() => null)
  await P.state.taskJourneys.set(() => null)
  await P.state.delivery.set(() => null)
  await P.state.chat.set(() => null)
  await P.state.review.set(() => null)
  if ((await P.state.screen.get()) !== 'blueprint') await P.state.blueprint.set(() => null)
  await P.state.turn.set(turn => turn?.status === 'not_sent' ? null : turn)
  await P.state.notice.set(() => '')
  await P.state.busy.set(() => '')
}

/** Reads the workspace, the session and the screen in view again, in the language now chosen. */
export async function readAgain(P: Port): Promise<void> {
  const selection = await P.state.selection.get()
  if (selection) await loadSessions(P)
  if (selection && !selection.kanaSessionId && await P.state.screen.get() === 'sessions') return
  await loadChat(P)
  await refresh(P)
}

/** The person switched the language shown: what was worded as it was read, a decision card say, is read again. */
export async function reword(P: Port): Promise<void> {
  await P.state.wordsIn.set(() => currentLanguage())
  // Reading an open Blueprint again would start its running mockup afresh, and it is worded as it is drawn.
  if ((await P.state.screen.get()) === 'blueprint') await loadChat(P)
  else await readAgain(P)
}

// A reload can retain the previously selected reviewer and its chat. Keep
// the workspace, without choosing another destination for a message.
async function restoreWorkspace(P: Port, { conversationId, workspaceTitle }: KanaSelection) {
  await P.state.selection.set(() => ({ conversationId, workspaceTitle }))
  await forget(P, true)
  await show(P, 'sessions')
  return true
}

/**
 * Paint the last session at once from what the previous session kept. True
 * when what was held was worded in another language and must be read again.
 */
export async function restore(P: Port): Promise<boolean> {
  layerGeneration++
  await P.state.layers.set(() => null)
  reviewGeneration += 1 // Ignore a pending read from the previous connection.
  const language = currentLanguage()
  const wordsIn = await P.state.wordsIn.get()
  await P.state.wordsIn.set(() => language)
  // The pane's state outlives /reload-plugins, and so did the server a load
  // before this one took, possibly the first listed without asking. It is
  // found again on each load, by `serverName`, for the Workspace in view.
  await P.state.server.set(() => '')
  const selection = await P.state.selection.get()
  // Old snapshots may contain cards and sessions the current reader excludes.
  const roster = await P.state.sessions.get()
  if (roster?.items.some(s => internalReview(s.sessionType)))
    await P.state.sessions.set(old => old && { ...old, items: old.items.filter(s => !internalReview(s.sessionType)) })
  if ((await P.state.workspaces.get())?.inbox?.cards.some(card => internalReview(card.session)))
    await P.state.workspaces.set(old => old?.inbox ? { ...old, inbox: { ...old.inbox,
      cards: old.inbox.cards.filter(card => !internalReview(card.session)) } } : old)
  if (selection) {
    const cached = roster?.conversationId === selection.conversationId && roster.items.find(s => s.id === selection.kanaSessionId)
    if (internalReview(selection.sessionType) || (cached && internalReview(cached.sessionType))) return restoreWorkspace(P, selection)
    if (wordsIn === language) return false
    await dropOldWords(P)
    return true
  }
  const kept = (await P.storeGet(STORE_KEY)) as { selection?: KanaSelection; chat?: KanaChat; server?: unknown; language?: unknown } | undefined
  if (kept?.selection?.conversationId) {
    const selection = kept.selection
    // Preferred while this session lists it; one renamed or removed in /mcp,
    // or none kept by an older version, leaves the server to be found as before.
    keptServer = typeof kept.server === 'string' ? kept.server : ''
    if (internalReview(selection.sessionType)) return restoreWorkspace(P, selection)
    await P.state.selection.set(() => selection)
    await P.state.screen.set(() => (!selection.kanaSessionId ? 'sessions' : STEP_SESSIONS.includes(selection.sessionType ?? '') ? 'steps' : 'review'))
    const chat = kept.chat
    if (kept.language !== undefined && kept.language !== language) return true
    if (chat && chat.conversationId === selection.conversationId && chat.kanaSessionId === selection.kanaSessionId && Array.isArray(chat.messages))
      await P.state.chat.set(() => chat)
  }
  return false
}

/** Keeps the selection and the newest few messages, so the next session paints them at once. */
async function remember(P: Port): Promise<void> {
  const chat = await P.state.chat.get()
  const tail = chat ? { ...chat, messages: chat.messages.slice(-RECENT_KEPT).map(m => ({ ...m, text: m.text.slice(0, 8_000) })) } : undefined
  const server = await P.state.server.get()
  await P.storeSet(STORE_KEY, { selection: await P.state.selection.get(), language: currentLanguage(), ...(server ? { server } : {}), ...(tail ? { chat: tail } : {}) })
}

// ── Workspaces and sessions ────────────────────────────────────────────────

export async function loadWorkspaces(P: Port, more = false): Promise<void> {
  await step(P, t('Reading workspaces'), async () => {
    const held = more ? await P.state.workspaces.get() : null
    const offset = held?.items.length ?? 0
    const page = readWorkspaces(await data(P, 'kanaeru_list_conversations', { limit: 100, offset }), await P.now())
    // Two reads at once must not list a workspace twice.
    const known = new Set(held?.items.map(item => item.conversationId))
    const items = held ? [...held.items, ...page.items.filter(item => !known.has(item.conversationId))] : page.items
    await P.state.workspaces.set(() => ({ ...page, items, token: draftId() }))
  })
}

export async function loadInbox(P: Port): Promise<void> {
  const held = await P.state.workspaces.get()
  if (!held?.items.length) return
  const token = draftId()
  const active = await P.state.workspaces.set(old => old?.token === held.token ? { ...held, token, inbox: undefined } : old)
  if (active?.token !== token) return
  await P.state.notice.set(() => '')
  await step(P, t('Reading inbox'), async () => {
    const cards: InboxCard[] = []
    let checked = 0
    for (let i = 0; i < held.items.length; i += 20) {
      const conversationIds = held.items.slice(i, i + 20).map(item => item.conversationId)
      let cursor = ''
      const visited = new Set<string>()
      do {
        if ((await P.state.workspaces.get())?.token !== token) return
        if (visited.has(cursor) || visited.size >= 50) throw new Error(t('Check the inbox again.'))
        visited.add(cursor)
        const page = await data(P, 'kanaeru_read_human_inbox', {
          conversationIds, include: 'understanding-gaps', limit: 20, ...(cursor ? { cursor } : {}),
        })
        if (!Array.isArray(page.items)) throw new Error(t('Check the inbox again.'))
        for (const item of page.items.filter(isRecord)) {
          const conversationId = text(item.conversationId), kanaSessionId = text(item.kanaSessionId), questionId = text(item.questionId)
          if (!conversationIds.includes(conversationId) || !kanaSessionId || !questionId || internalReview(item.sessionType)) continue
          if (cards.some(row => row.conversationId === conversationId && row.kanaSessionId === kanaSessionId && row.questionId === questionId)) continue
          cards.push({ conversationId, kanaSessionId, questionId, question: text(item.questionText).slice(0, 120), session: text(item.sessionType) })
        }
        cursor = text(page.nextCursor)
      } while (cursor)
      checked += conversationIds.length
    }
    await P.state.workspaces.set(old => old?.token === token
      ? { ...old, inbox: { cards, checked, shown: 4, more: old.hasMore } } : old)
  })
}

export async function openInboxCard(P: Port, card: InboxCard, token?: string): Promise<void> {
  const list_ = await P.state.workspaces.get()
  const workspace = list_?.items.find(row => row.conversationId === card.conversationId)
  if (!workspace || list_?.token !== token) return
  await chooseWorkspace(P, workspace)
  if (!(await isCurrent(P, { conversationId: card.conversationId })) || (await P.state.selection.get())?.kanaSessionId) return
  await chooseSession(P, card.kanaSessionId)
}

export async function chooseWorkspace(P: Port, workspace: KanaWorkspace): Promise<void> {
  await P.state.selection.set(() => ({ conversationId: workspace.conversationId, workspaceTitle: workspace.title }))
  await forget(P, true)
  await show(P, 'sessions')
  await loadSessions(P)
}

/** Resolve a workspace by its name, as typed after /kana. */
export async function findWorkspace(P: Port, name: string): Promise<{ chosen?: KanaWorkspace; candidates: KanaWorkspace[] }> {
  // A workspace can appear while the picker is open. Search the current list.
  await loadWorkspaces(P)
  let list = await P.state.workspaces.get()
  let found = matchWorkspaces(list?.items ?? [], name)
  while (!found.length && list?.hasMore) {
    await loadWorkspaces(P, true)
    const next = await P.state.workspaces.get()
    if (!next || next.items.length === list.items.length) break
    list = next
    found = matchWorkspaces(list.items, name)
  }
  const exact = found.filter(item => item.title.toLowerCase() === name.trim().toLowerCase())
  const chosen = exact.length === 1 ? exact[0] : found.length === 1 ? found[0] : undefined
  if (chosen) await chooseWorkspace(P, chosen)
  return { ...(chosen ? { chosen } : {}), candidates: found.slice(0, 8) }
}

export async function loadSessions(P: Port): Promise<void> {
  const selection = await P.state.selection.get()
  if (!selection) return
  const scope = scopeOf(selection, false)
  await step(P, t('Reading sessions'), async () => {
    // Each session's steps come with its own messages; a workspace's steps all
    // together outgrew one MCP answer. A server older than includeSteps ignores it.
    const listed = readSessions(await data(P, 'kanaeru_list_sessions', { conversationId: scope.conversationId, includeSteps: false }), scope.conversationId, await P.now())
    // Sessions name only the Outcomes that have one; the overview names them all,
    // so a queued Outcome shows before Planning starts.
    const outcomes = readOverviewOutcomes(await data(P, 'kanaeru_read_workspace_overview', { conversationId: scope.conversationId }))
    // The person picked another workspace meanwhile: this list is not theirs now.
    if (!(await isCurrent(P, scope))) return
    await P.state.sessions.set(() => ({ ...listed, outcomes }))
    // The tasks open in the Outcome tree are read again with the list.
    const open = new Set(await P.state.openTree.get())
    const journeys: Record<string, KanaTaskJourneys> = {}
    for (const outcome of outcomes)
      for (const task of outcome.tasks.filter(item => open.has(`t-${item.taskId}`)))
        journeys[task.taskId] = readTaskJourneys(await data(P, 'kanaeru_read_task', { outcomeId: outcome.outcomeId, taskId: task.taskId }), outcome.outcomeId, await P.now())
    if (await isCurrent(P, scope)) await P.state.taskJourneys.set(() => journeys)
    // Kana's open questions, read only for an Outcome the overview says has some.
    const byOutcome: KanaGaps['byOutcome'] = {}
    const now = await P.now()
    for (const outcome of outcomes.filter(item => item.openGaps > 0))
      byOutcome[outcome.outcomeId] = readGaps(await data(P, 'kanaeru_list_understanding_gaps', { outcomeId: outcome.outcomeId }), outcome.outcomeId)
    if (await isCurrent(P, scope)) await P.state.gaps.set(() => ({ conversationId: scope.conversationId, byOutcome, readAt: now }))
  })
}

/**
 * Opens or closes one node of the Outcome tree. Opening a task reads its
 * journeys the first time; Refresh reads the tree again.
 */
export async function toggleTree(P: Port, node: string, task?: { outcomeId: string; taskId: string }): Promise<void> {
  const isOpen = (await P.state.openTree.get()).includes(node)
  await P.state.openTree.set(open => (isOpen ? open.filter(key => key !== node) : [...open, node]))
  if (isOpen || !task || (await P.state.taskJourneys.get())?.[task.taskId]) return
  const selection = await P.state.selection.get()
  if (!selection) return
  const scope = scopeOf(selection, false)
  await step(P, t("Reading the task's journeys"), async () => {
    const read = readTaskJourneys(await data(P, 'kanaeru_read_task', task), task.outcomeId, await P.now())
    if (!(await isCurrent(P, scope))) return
    await P.state.taskJourneys.set(held => ({ ...(held ?? {}), [task.taskId]: read }))
  })
}

/** Opens an Outcome's questions on the home, where they are answered. */
export async function showGaps(P: Port, outcomeId: string): Promise<void> {
  await P.state.openTree.set(open => [...new Set([...open, `o-${outcomeId}`, `q-${outcomeId}`])])
  await show(P, 'sessions')
}

/**
 * Records the person's answer to one of Kana's questions: a suggested answer
 * they pressed, or their own words. After the Outcome's last open question,
 * Kana's session in view is told, so Planning goes on without a typed message.
 */
export async function answerGap(P: Port, outcomeId: string, gapId: string, answer: string): Promise<void> {
  const words = answer.trim()
  if (!words) return P.toast(t('Write your answer first.'))
  const selection = await P.state.selection.get()
  if (!selection) return
  let isRecorded = false
  await once(P, pressKey.gap(outcomeId, gapId), async () => {
    const sent = await step(P, t('Sending your answer to Kana'), () =>
      data(P, 'kanaeru_answer_understanding_gap', { outcomeId, gapId, answer: words, resolutionClass: 'answered' }), pressKey.gap(outcomeId, gapId))
    if (!sent) return
    if (!(await isCurrent(P, scopeOf(selection)))) return
    isRecorded = true
    // Answered: the card goes now, not once the whole list is read again.
    await P.state.gaps.set(held => held && { ...held, byOutcome: { ...held.byOutcome, [outcomeId]: (held.byOutcome[outcomeId] ?? []).filter(gap => gap.gapId !== gapId) } })
    P.toast(t('Answer recorded for Kana.'))
    await loadSessions(P)
    if (await P.state.layers.get()) await loadLayers(P)
  })
  if (!isRecorded) return
  // Another answer of this Outcome is still on its way: the last one in tells Kana.
  if ((await P.state.sending.get()).some(key => key.startsWith(pressKey.gaps(outcomeId)))) return
  const left = (await P.state.gaps.get())?.byOutcome[outcomeId] ?? []
  if (left.length === 0 && selection.outcomeId === outcomeId && selection.kanaSessionId)
    await send(P, 'I answered your open questions from the Kana pane.', {
      conversationId: selection.conversationId, kanaSessionId: selection.kanaSessionId, followUp: true,
    })
}

export async function chooseSession(P: Port, sessionId: string): Promise<void> {
  const selection = await P.state.selection.get()
  const listed = await P.state.sessions.get()
  // Only a session of the workspace in view: never one listed for another.
  const session = selection && listed?.conversationId === selection.conversationId ? listed.items.find(item => item.id === sessionId) : undefined
  if (!selection || !session || internalReview(session.sessionType)) return
  await P.state.selection.set(() => selectSession(selection, session))
  await forget(P, false)
  await P.state.openSteps.set(() => [])
  await P.state.showEarlierSteps.set(() => false)
  await remember(P)
  // A session whose steps the pane draws opens on them: what Kana does, did and asks.
  await show(P, STEP_SESSIONS.includes(session.sessionType) ? 'steps' : 'review')
  await loadChat(P)
  await loadOverview(P)
}

// ── Chat ───────────────────────────────────────────────────────────────────

/**
 * Reads the selected session's chat. `quiet` is the live re-read while Kana
 * writes: it shows no busy line and lets a failed read go, as the next one reads again.
 */
export async function loadChat(P: Port, quiet = false): Promise<void> {
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId) return
  const kanaSessionId = selection.kanaSessionId
  const scope = scopeOf(selection)
  const answersBefore = lastAnswered.count
  const run = quiet
    ? async (work: () => Promise<void>) => work()
    : (work: () => Promise<void>) => step(P, t('Reading the chat'), work)
  await run(async () => {
    const read_ = await readSessionChat(args => data(P, 'kanaeru_list_session_messages', args), selection.conversationId, kanaSessionId)
    const loaded = readMessages(read_, selection.conversationId, kanaSessionId, await P.now())
    if (!(await isCurrent(P, scope))) return
    const key = sessionKey(await P.state.server.get(), selection.conversationId, kanaSessionId)
    const latest = latestReply(loaded)?.id ?? ''
    await P.state.seen.set(old => old[key] === undefined ? { ...old, [key]: latest } : old)
    if (!(await isCurrent(P, scope))) return
    await P.state.chat.set(held => withEarlierKept(held, withTextTimes(held, loaded)))
    await remember(P)
    // Recovery in another host can produce a reply without a local send.
    await P.state.turn.set(turn => {
      if (!turn || !inScope(scope, turn) ||
        (turn.status !== 'handoff_required' && turn.status !== 'continuation_failed')) return turn
      // If chat was unavailable at send time, the first read establishes
      // the baseline. An older reply cannot prove that Kana resumed.
      if (turn.previousReplyId === undefined) return { ...turn, previousReplyId: latest }
      return latest && turn.previousReplyId !== latest ? null : turn
    })
    // A question round is fetched only while the session's newest message is
    // an unanswered Kana reply that asks something; any other round is over.
    const asking = questionSource(loaded)
    const heldRound = await P.state.round.get()
    if (!(await isCurrent(P, scope))) return
    if (!asking) {
      await P.state.round.set(() => null)
      await P.state.picks.set(() => null)
    } else if (heldRound?.messageId !== asking.id && !wasAnsweredSince(answersBefore, asking.id)) await loadRound(P)
  })
  await startLiveChat(P)
}

const wasAnsweredSince = (count: number, messageId: string) => lastAnswered.count !== count && lastAnswered.messageId === messageId

/** Reads the page of messages before the ones held, for a long session's earlier talk. */
export async function loadEarlier(P: Port): Promise<void> {
  const selection = await P.state.selection.get()
  const held = await P.state.chat.get()
  if (!selection?.kanaSessionId || !held || held.kanaSessionId !== selection.kanaSessionId || !held.earlierCursor) return
  const scope = scopeOf(selection)
  await step(P, t('Reading earlier messages'), async () => {
    const page = readMessages(await readSessionChat(args => data(P, 'kanaeru_list_session_messages', args), selection.conversationId, held.kanaSessionId, held.earlierCursor), selection.conversationId, held.kanaSessionId, await P.now())
    if (!(await isCurrent(P, scope))) return
    await P.state.chat.set(current => (current?.kanaSessionId === page.kanaSessionId ? withEarlierPage(current, page) : current))
  })
}

/** How often the chat is re-read while Kana writes, so her reply grows in the pane. */
const LIVE_MS = 1_500
/** Re-reads that may fail in a row before the live loop rests until the next read. */
const LIVE_ATTEMPTS = 5

/**
 * Re-reads the chat every LIVE_MS while a reply is on its way: a turn this
 * pane follows, or a Kana message the chat holds as still being written (one
 * sent from the Kana app counts too). MCP has no push, so this is how her
 * reply streams into the pane. It stops once she is done.
 */
export async function startLiveChat(P: Port): Promise<void> {
  if (liveRunning || !(await isReplyComing(P))) return
  liveRunning = true
  const generation = ++liveGeneration
  let ticks = 0
  let readingBlueprints = false
  let failures = 0
  const tick = async () => {
    if (generation !== liveGeneration) return
    if (!(await isReplyComing(P))) {
      liveRunning = false
      return
    }
    try {
      // For a turn sent here, finishTurn reads the decisions. A reply that
      // started elsewhere only has this live loop.
      const followed = needsFollow(await P.state.turn.get())
      await loadChat(P, true)
      if (generation !== liveGeneration) return
      if (!(await isReplyComing(P))) {
        if (!followed) await catchUpReview(P)
      } else if (++ticks % 3 === 0 && !readingBlueprints) {
        // Check the list every third tick without holding up the live reply.
        const screen = await P.state.screen.get()
        if (generation === liveGeneration && (screen === 'steps' || screen === 'review')) {
          readingBlueprints = true
          void loadOutcomeBlueprints(P, reviewGeneration).catch(() => undefined).finally(() => { readingBlueprints = false })
        }
      }
      failures = 0
    } catch {
      failures += 1
      if (failures >= LIVE_ATTEMPTS) {
        if (generation === liveGeneration) liveRunning = false
        return
      }
    }
    if (generation !== liveGeneration) return
    P.after(LIVE_MS, () => void tick())
  }
  P.after(LIVE_MS, () => void tick())
}

async function isReplyComing(P: Port): Promise<boolean> {
  const turn = await P.state.turn.get()
  const selection = await P.state.selection.get()
  const ownTurn = needsFollow(turn) && turn.kanaSessionId === selection?.kanaSessionId
  return ownTurn || isKanaWriting(await selectedChat(P))
}

/**
 * Sends the person's words to the selected Kana session. Only the person's
 * own Enter in the chat box calls this; the reply is followed like any turn.
 */
export const sessionKey = (server: string, conversationId: string, sessionId: string) =>
  JSON.stringify([configuredServer && configuredServer !== 'auto' ? configuredServer : server, conversationId, sessionId])

export async function sendDraft(P: Port, session: SessionRef, key: string, value: string): Promise<void> {
  const initial = (await P.state.drafts.get())[key]
  const sent = await send(P, value.replace(/^@kana\b[:,]?\s*/i, ''), session)
  await P.state.drafts.set(old => {
    if (old[key] !== value && (initial || old[key] !== initial)) return old
    if (!sent.isSent) return { ...old, [key]: value, ['retry-' + key]: '-' + draftId() }
    return { ...old, [key]: '', ['retry-' + key]: '' }
  })
}

/** A pending runtime choice applies only to the active session it was checked against. */
function runtimeChange(picker: Switch, selection: KanaSelection, session: KanaSession | undefined, replying: boolean): Json | string {
  if (picker.reselect) return t('The destination changed. Refresh and select a runtime again.')
  if (picker.checking) return t('Checking saved work…')
  if (!picker.next) return {}
  const current = session?.runtime
  if (picker.switchStatus !== 'ready' || !inScope(picker, selection) || !current || session?.sessionType !== picker.sessionType ||
      current.machineId !== picker.current.machineId || current.runtimeType !== picker.current.runtimeType)
    return t('The destination changed. Refresh and select a runtime again.')
  const blocked = runtimeBlock(session, replying)
  if (blocked) return blocked.reason
  if (session.sessionType !== 'vision') {
    if (picker.next.machineId !== current.machineId) return t('The destination changed. Refresh and select a runtime again.')
    return { previousRuntime: current.runtimeType, expectedMachineId: current.machineId, sessionRuntime: picker.next.runtimeType }
  }
  const change = visionTargetArgs(current, picker.next)
  if (picker.next.machineId === current.machineId) return change
  const plan = picker.handoff
  if (!plan || !picker.canMove) return t('The destination changed. Refresh and select a runtime again.')
  if (plan.degraded && !plan.accepted) return t('Review the recovery warning before sending.')
  change.handoffSourceRuntimeId = plan.sourceRuntimeId
  if (plan.degraded) change.handoffAcceptDegraded = true
  return change
}

export async function send(P: Port, message: string, origin?: 'prompt' | (SessionRef & { followUp?: boolean })): Promise<SendResult> {
  const refuse = async (text: string): Promise<SendResult> => {
    await P.state.notice.set(() => text)
    return { isSent: false, text }
  }
  const selection = await P.state.selection.get()
  const words = message.trim()
  const screen = await P.state.screen.get()
  if (!selection?.kanaSessionId || internalReview(selection.sessionType) || screen === 'workspaces') return refuse(t('Pick a workspace first: /kana <workspace name>.'))
  if (origin && origin !== 'prompt' && !inScope(origin, selection)) return refuse(t('The destination changed. Refresh and select a runtime again.'))
  if (!words) return refuse(t('Nothing to send. Write your message after @kana.'))
  const composer = await P.state.composer.get()
  if (composer?.kind === 'new') return refuse(t('Finish or cancel the new workspace first.'))
  const listed = await P.state.sessions.get()
  const target = listed?.conversationId === selection.conversationId ? sendTarget(selection, listed.items) : undefined
  if (target && 'refused' in target) return refuse(target.refused)
  if (origin && origin !== 'prompt' && target?.movedFrom) return refuse(t('This session ended. Choose an active session.'))
  const switchRuntime = origin === 'prompt' || (origin && !origin.followUp)
  const change = switchRuntime && composer
    ? runtimeChange(composer, selection, target?.movedFrom ? undefined : target?.session, !!composer.next && await isReplyComing(P)) : {}
  if (typeof change === 'string') return refuse(change)
  if (target?.movedFrom) await chooseSession(P, target.session.id)
  const base = await claimTurn(P, selection.conversationId, target?.session.id ?? selection.kanaSessionId, words)
  if (!base) return refuse(t('Kana is still replying. Wait for her reply before sending again.'))
  const sent = await step(P, t('Sending to Kana'), async () => {
    try {
      return readDispatch(await data(P, 'kanaeru_send_message', { conversationId: base.conversationId, kanaSessionId: base.kanaSessionId, message: words, ...change }), base)
    } catch (error) {
      if (needsHandoff(failure(error)))
        return { ...base, outgoing: undefined, status: 'handoff_required', error: t('Kana paused. Check the chat before resending. Open this session in Kana to check the machine and recover the checkout if needed.') }
      if (!machinePressure.test(failure(error))) throw error
      return { ...base, status: 'machine_busy' }
    }
  })
  if (sent?.status === 'handoff_required' && sent.error) {
    await keepTurn(P, base, sent)
    if (await isCurrent(P, base)) await loadChat(P, true).catch(() => undefined)
    return { isSent: false, text: sent.error }
  }
  if (sent?.status === 'machine_busy' && !sent.messageId) {
    // A read may clarify the failure. Never retry the write or clear the draft.
    if (await isCurrent(P, base)) await loadChat(P, true).catch(() => undefined)
    await keepTurn(P, base, sent)
    return { isSent: false, text: busyMachineHint(base, await selectedChat(P)) }
  }
  if (sent?.status === 'not_sent') {
    const text = sent.error ?? t('Kana did not take the message.')
    await releaseTurn(P, base, text)
    return { isSent: false, text }
  }
  if (!sent) {
    await releaseTurn(P, base)
    // The call failed without an answer: the server may still have it, and a
    // send carries no key that would stop a second copy. Show the chat first.
    const why = noticeText(await P.state.notice.get()) || t('Kana did not answer.')
    await loadChat(P)
    return refuse(t('{0} Your message may not have gone through: check the chat before sending it again.', why))
  }
  await keepTurn(P, base, sent)
  if (switchRuntime && composer?.next && await isCurrent(P, composer)) {
    await P.state.composer.set(old => old?.kind === 'switch' && old.id === composer.id ? null : old)
    await loadSessions(P)
  }
  if (target?.movedFrom) return { isSent: true, text: t('{0} is finished, so this went to {1}. Your message and her reply show there in the Kana pane.', tr(target.movedFrom), tr(target.session.title)), isMoved: true }
  return { isSent: true, text: t('Sent to Kana. Your message and her reply show under the step in the Kana pane.') }
}

export async function loadRound(P: Port): Promise<void> {
  const selection = await P.state.selection.get()
  const reply = questionSource(await selectedChat(P))
  if (!selection?.kanaSessionId || !reply) return
  const source = { conversationId: selection.conversationId, kanaSessionId: selection.kanaSessionId, messageId: reply.id }
  const answersBefore = lastAnswered.count
  const prepared = readRound(await data(P, 'kanaeru_prepare_question_round', source), source)
  if (wasAnsweredSince(answersBefore, reply.id)) return
  if (!(await isCurrent(P, source)) || questionSource(await selectedChat(P))?.id !== reply.id) return
  await P.state.round.set(() => (prepared.questions.length ? prepared : null))
  await P.state.picks.set(() => ({ binding: prepared.binding, picks: {}, notes: {}, at: 0, seed: {} }))
}

/**
 * Claims the turn for one call, in one compare-and-set: two presses answering
 * one round cannot both pass. Undefined while another turn holds it.
 */
async function claimTurn(P: Port, conversationId: string, kanaSessionId: string, words?: string): Promise<KanaTurn | undefined> {
  const now = await P.now()
  claims += 1
  const base: KanaTurn = { conversationId, kanaSessionId, status: 'sending', text: '', claim: `turn-${now}-${claims}`, claimedAt: now }
  const chat = await selectedChat(P)
  if (words) base.outgoing = { words, afterId: chat?.messages.at(-1)?.id }
  if (chat) base.previousReplyId = latestReply(chat)?.id ?? ''
  const after = await P.state.turn.set(held => (isInFlight(held, now) ? held : base))
  if (after?.claim !== base.claim) return undefined
  if (words) P.after(SENDING_STALE_MS, () => void expireSend(P, base))
  return base
}

async function expireSend(P: Port, base: KanaTurn): Promise<void> {
  const now = await P.now()
  await P.state.turn.set(held =>
    held && held.claim === base.claim && held.status === 'sending' && !isInFlight(held, now) ? null : held)
}

/** A definite refusal belongs to its turn. The next claim replaces it without
 * clearing other notices. Never show rejected words as a sent message. */
async function releaseTurn(P: Port, base: KanaTurn, refusal?: string): Promise<void> {
  await P.state.turn.set(held => {
    if (held?.claim !== base.claim) return held
    return refusal ? { ...base, status: 'not_sent', outgoing: undefined, error: refusal } : null
  })
}

/** Puts the call's reply in its claimed turn, and reads or follows it. */
async function keepTurn(P: Port, base: KanaTurn, turn: KanaTurn): Promise<void> {
  const after = await P.state.turn.set(held => (held?.claim === base.claim ? turn : held))
  // Switched away meanwhile (another session): that reply is not this pane's now.
  if (after?.claim === base.claim) await settleTurn(P, turn)
}

/** A reply already settled is read at once; one still being written is followed. */
async function settleTurn(P: Port, turn: KanaTurn): Promise<void> {
  if (!turn.messageId) return
  if (!TERMINAL.has(turn.status)) return startFollow(P)
  followGeneration += 1
  await finishTurn(P, turn)
}

async function finishTurn(P: Port, turn: KanaTurn): Promise<void> {
  if (!(await isCurrent(P, turn))) return
  await loadChat(P)
  if (!(await isCurrent(P, turn))) return
  if (turn.status === 'complete') {
    P.toast(t('Kana replied'))
    await catchUpReview(P)
  } else await P.state.notice.set(() => t('Kana did not reply ({0}). Refresh, then send again if needed.', tr(turn.status.replace(/_/g, ' '))))
}

/**
 * Follows the newest turn on a timer, so no press or command waits on it. A
 * failed read is tried again with a growing pause; after a few in a row the
 * loop rests and the next poll, refresh or session start picks it up again.
 */
export function startFollow(P: Port): void {
  const generation = ++followGeneration
  // Her words stream into the pane while the follow waits for the end of the turn.
  P.after(0, () => void startLiveChat(P))
  let failures = 0
  const tick = async () => {
    if (generation !== followGeneration) return
    const turn = await P.state.turn.get()
    if (!needsFollow(turn)) {
      following = undefined
      return
    }
    following = turn.messageId
    const same = (held: KanaTurn | null) => held?.messageId === turn.messageId
    try {
      const read_ = readResponse(
        await data(P, 'kanaeru_wait_for_response', {
          conversationId: turn.conversationId,
          kanaSessionId: turn.kanaSessionId,
          messageId: turn.messageId,
          timeoutSeconds: 20,
        }),
        turn,
      )
      if (generation !== followGeneration) return
      failures = 0
      const { error: _read, ...next } = read_
      await P.state.turn.set(held => (same(held) ? next : held))
      if (TERMINAL.has(next.status)) {
        following = undefined
        return finishTurn(P, next)
      }
    } catch (error) {
      if (generation !== followGeneration) return
      failures += 1
      const resting = failures >= FOLLOW_ATTEMPTS
      const why = resting
        ? t("Kana's reply could not be read ({0}). Refresh to try again; you can keep writing.", failure(error))
        : t("Kana's reply could not be read for a moment ({0}). Trying again.", failure(error))
      await P.state.turn.set(held => (same(held) ? { ...held!, error: why } : held))
      if (resting) {
        following = undefined
        return
      }
      P.after(Math.min(30_000, 1_000 * 2 ** (failures - 1)), () => void tick())
      return
    }
    P.after(250, () => void tick())
  }
  P.after(0, () => void tick())
}

/** Picks a reply that is still being written back up, after a reload, a rest or a refresh. */
export async function resumeFollow(P: Port): Promise<void> {
  const turn = await P.state.turn.get()
  if (needsFollow(turn) && following !== turn.messageId) startFollow(P)
}

/** The quiet poll: the chat when nothing is being sent, and any reply left unfollowed. */
export async function poll(P: Port): Promise<void> {
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId) return
  if (!isInFlight(await P.state.turn.get(), await P.now())) await catchUp(P)
  await resumeFollow(P)
  await announceWaiting(P)
}

/** Per Kana session, what waited at the last poll; a reload starts over, so it announces nothing old again. */
const announced = new Map<string, Announced>()

/**
 * Raises a desktop notification for each new thing waiting on the person in
 * the session in view, and takes back the ones that stopped waiting. The
 * pane's Waiting bar only helps someone looking at it; a person away from
 * Claude Code learned of Kana's questions only by coming back (2026-12-18).
 */
async function announceWaiting(P: Port): Promise<void> {
  if (!P.notify) return
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId) return
  const review = await P.state.review.get()
  const held = await P.state.round.get()
  const round = held && held.kanaSessionId === selection.kanaSessionId ? held : null
  const gaps = await P.state.gaps.get()
  const outcomeId = review?.outcomeId ?? selection.outcomeId
  const inView = gaps && gaps.conversationId === selection.conversationId && outcomeId ? gaps.byOutcome[outcomeId] ?? [] : []
  const due = notificationsDue(announced.get(selection.kanaSessionId), waitingOnYou(review, round, inView))
  announced.set(selection.kanaSessionId, due.next)
  const where = [selection.workspaceTitle, selection.sessionTitle].filter(Boolean).join(' · ')
  for (const item of due.raise) {
    await P.notify(`${item.title}: ${item.detail}`, { title: where ? t('Kana is waiting on you · {0}', where) : t('Kana is waiting on you'), key: `kana-${item.key}` }).catch(() => undefined)
  }
  for (const key of due.cancel) await P.cancelNotify?.(`kana-${key}`).catch(() => undefined)
}

/** The answer being written to the round held now; a fresh one for a new round. */
async function writing(P: Port, change: (answer: KanaPicks, round: KanaRound) => KanaPicks): Promise<void> {
  const held = await P.state.round.get()
  if (!held) return
  await P.state.picks.set(current => change(current?.binding === held.binding ? current : { binding: held.binding, picks: {}, notes: {}, at: 0, seed: {} }, held))
}
export async function pick(P: Port, questionId: string, optionId: string): Promise<void> {
  await writing(P, (answer, round) => {
    const question = round.questions.find(item => item.id === questionId)
    return question ? { ...answer, picks: togglePick(answer.picks, question, optionId) } : answer
  })
}
/** Save the edit and any move to the next field together, only for the field that raised it. */
export async function note(P: Port, round: KanaRound, at: number, saves: number, text: string, submit = false): Promise<void> {
  await P.state.picks.set(answer => {
    if (!answer || answer.binding !== round.binding || answer.at !== at || (answer.saves ?? 0) !== saves) return answer
    const notes = { ...answer.notes, [round.questions[at]!.id]: text }
    if (!submit) return { ...answer, notes }
    // Enter clears the host field. Open the next one, or reopen this one even if its text is unchanged.
    return at + 1 < round.questions.length
      ? { ...answer, notes, seed: notes, at: at + 1 }
      : { ...answer, notes, seed: notes, saves: saves + 1 }
  })
}
/** Which of the round's questions is on screen. */
export async function showQuestion(P: Port, at: number): Promise<void> {
  // The field opens with the words saved so far; they are not drawn again while the person types.
  await writing(P, (answer, round) => ({ ...answer, at: Math.max(0, Math.min(at, round.questions.length - 1)), seed: answer.notes }))
}
export async function answerRound(P: Port): Promise<void> {
  const held = await P.state.round.get()
  const chosen = await P.state.picks.get()
  if (!held || !chosen || chosen.binding !== held.binding || !isRoundAnswered(held, chosen.picks, chosen.notes)) {
    await P.state.notice.set(() => t('Answer every question first.'))
    return
  }
  await once(P, pressKey.round(held), () => sendAnswers(P, held, chosen))
}

async function sendAnswers(P: Port, held: KanaRound, chosen: KanaPicks): Promise<void> {
  const clientMessageId = `client-kana-mod-${await P.now()}`
  const base = await claimTurn(P, held.conversationId, held.kanaSessionId)
  if (!base) {
    await P.state.notice.set(() => ({ key: pressKey.round(held), text: t('Kana is still replying. Send your answers once the reply is in.') }))
    return
  }
  const answered = await step(P, t('Sending your answers'), async () =>
    readAnswer(await data(P, 'kanaeru_answer_question_round', answerArgs(held, chosen.picks, clientMessageId, chosen.notes)), held, clientMessageId, base), pressKey.round(held))
  if (!answered || answered.status === 'not_sent') {
    // Nothing was saved: the round and the picks stay for the person to send again.
    const error = answered && (answered.error ?? t('Your answers were not sent.'))
    if (error) await P.state.notice.set(() => ({ key: pressKey.round(held), text: error }))
    await releaseTurn(P, base, error)
    return
  }
  lastAnswered = { messageId: held.messageId, count: lastAnswered.count + 1 }
  // Only this round: the person may have moved to another session meanwhile.
  await P.state.round.set(current => (current?.binding === held.binding ? null : current))
  await P.state.picks.set(current => (current?.binding === held.binding ? null : current))
  // The question disappears on acceptance. Keep a failed continuation with
  // the claimed session even when there is no reply ID to follow.
  await keepTurn(P, base, answered)
}

// ── Decisions ──────────────────────────────────────────────────────────────

// Contextual replies and artifact polls both carry Blueprint rows. Take the
// newest successful rows, but keep reply actions bound to their actual message.
async function publishReview(P: Port, generation: number, listGeneration: number, next: KanaReview): Promise<void> {
  await P.state.review.set(held => {
    if (generation !== reviewGeneration) return held
    const same = held && inScope(next, held) && held.outcomeId === next.outcomeId ? held : null
    const review = next.messageId ? next : same ?? next
    if (same && listGeneration < lastBlueprintList)
      return { ...review, blueprints: same.blueprints, partialBlueprints: same.partialBlueprints }
    if (!next.partialBlueprints || next.messageId) lastBlueprintList = listGeneration
    // Keep omitted rows until a full artifact list confirms which ones remain.
    const missing = next.partialBlueprints && same
      ? same.blueprints.filter(old => !next.blueprints.some(row => row.artifactId === old.artifactId))
      : []
    return { ...review, blueprints: [...next.blueprints, ...missing], partialBlueprints: next.partialBlueprints }
  })
}

// A Blueprint belongs to an Outcome. Only reply-bound actions require a completed message.
async function loadOutcomeBlueprints(P: Port, generation: number): Promise<void> {
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId || !selection.outcomeId || generation !== reviewGeneration) return
  const { conversationId, kanaSessionId, outcomeId } = selection
  // A shared session can mention other Outcomes through gaps and decisions.
  // Only the session listing establishes which Outcome's rows belong here.
  const cached = await P.state.sessions.get()
  const sessions = cached?.conversationId === conversationId ? cached
    : readSessions(await data(P, 'kanaeru_list_sessions', { conversationId, includeSteps: false }), conversationId, await P.now())
  if (generation !== reviewGeneration || sessions.items.find(item => item.id === kanaSessionId)?.outcomeId !== outcomeId) return
  const listGeneration = ++blueprintListGeneration
  const blueprints = await data(P, 'kanaeru_list_artifacts', { outcomeId })
    .then(result => readOutcomeBlueprints(result, outcomeId)).catch(() => undefined)
  const readAt = await P.now()
  const current = await P.state.selection.get()
  if (!inScope(selection, current) || current?.outcomeId !== outcomeId || generation !== reviewGeneration) return
  await publishReview(P, generation, listGeneration, {
    conversationId, kanaSessionId, outcomeId, blueprints: blueprints ?? [], partialBlueprints: !blueprints,
    actions: [], gates: [], quizRequired: false, readAt,
  })
}

export async function loadReview(P: Port): Promise<void> {
  const generation = ++reviewGeneration
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId) return
  if (!(await selectedChat(P))) await loadChat(P)
  const reply = latestReply(await selectedChat(P))
  if (!reply) {
    if (selection.outcomeId) await step(P, t('Reading decisions'), () => loadOutcomeBlueprints(P, generation))
    return
  }
  const source = { conversationId: selection.conversationId, kanaSessionId: selection.kanaSessionId, messageId: reply.id }
  await step(P, t('Reading decisions'), async () => {
    // Older servers reject unknown arguments, even on reads.
    await loadCapability(P)
    if (generation !== reviewGeneration || !(await isCurrent(P, source))) return
    await readReplyReview(P, selection, source, generation)
  })
}

function incompleteDecisions(context?: Json): boolean {
  return !context || !Array.isArray(context.components) || list(context.unavailable).length > 0 ||
    (isRecord(context.decisions) && context.decisions.status === 'partial') ||
    (isRecord(context.omitted) && Number(context.omitted.humanActions) > 0)
}

const confirmNotice = () => t('Open the link in your browser. Nothing recorded yet. Refresh after confirming.')

async function readReplyReview(P: Port, selection: KanaSelection, source: DisplayedDecision['source'], generation: number, previous?: KanaReview): Promise<void> {
  const args = paneRequest(P, source)
  const listGeneration = ++blueprintListGeneration
  // A server can reject a large reply as a whole. Only that refusal can
  // fall back to the session's own artifact list. A transport error is not
  // evidence that the person’s pending decisions changed.
  const context = await data(P, 'kanaeru_get_contextual_ui', args).catch(error => {
    if (error instanceof Error && (error.message.includes('Contextual UI exceeds the bounded result size.') ||
        error.message.includes('The contextual UI source exceeds the bounded result size.'))) return undefined
    throw error
  })
  const readAt = await P.now()
  const read_: ReturnType<typeof readReview> = context ? readReview(context, source, readAt) : {
    outcomeId: selection.outcomeId, actions: [], blueprints: [], gates: [], quizRequired: false, readAt,
  }
  if (!(await isCurrent(P, source)) || generation !== reviewGeneration) return
  const partialDecisions = incompleteDecisions(context)
  // A partial reply still contains complete cards. Show only those cards,
  // without carrying over a confirmation from the previous response.
  if (previous && !partialDecisions) {
    for (const action of read_.actions) {
      const held = previous.actions.find(old => old.confirmUrl &&
        JSON.stringify(humanActionArgs(source, old)) === JSON.stringify(humanActionArgs(source, action)))
      if (held?.confirmUrl && canDecide(action)) action.confirmUrl = held.confirmUrl
    }
  }
  const partialBlueprints = context ? Boolean(context.outcomeId && isRecord(context.omitted) && Number(context.omitted.blueprints) > 0) : !!selection.outcomeId
  await publishReview(P, generation, listGeneration, { ...source, ...read_, partialBlueprints, partialDecisions })
  if (partialDecisions)
    await P.state.notice.set(old => generation === reviewGeneration && old === confirmNotice() ? '' : old)
  if (!previous && context?.outcomeId && read_.outcomeId && !selection.outcomeId)
    await P.state.selection.set(held => (held && inScope(source, held) ? { ...held, outcomeId: read_.outcomeId!, ...(read_.outcomeName ? { outcomeName: read_.outcomeName } : {}) } : held))
  // A completed reply includes at most 20 filled artifacts. The next pending
  // revision can be outside that window even when the reply has other actions.
  if (partialBlueprints) await loadOutcomeBlueprints(P, generation)
}

// An older server can keep both the list and the Journeys approved after a Task edit.
// Its pending card warrants another read, never a second approval or a Task-wide write.
export function needsListRefresh(layer: Layers, review: KanaReview | null): boolean {
  const task = taskOf(layer)
  return !!task?.inReview && task.listReviewed === true && journeysApproved(task) &&
    !!review?.messageId && inScope(layer, review) && review.actions.some(action =>
      action.action === 'review-task-journeys' && action.targetId === task.id &&
      action.outcomeId === layer.outcomeId && canDecide(action))
}

async function pollPendingJourneys(P: Port, selection: KanaSelection, generation: number, review: KanaReview | null): Promise<void> {
  // A Journey can change in another host without changing the session reply.
  // Only ask for its summary while a pending card is on screen.
  const layer = await P.state.layers.get()
  if (layer?.canDecide && layer.tab === 'tasks' && !layer.stale && sameSession(layer, selection, activeServer(await P.state.server.get())) &&
      (taskOf(layer)?.listReviewed === false || needsListRefresh(layer, review) || visibleJourneys(layer).some(j => j.state !== 'approved'))) {
    const before = layerGeneration
    const summary = await layerRead(P, layer)('kanaeru_read_review', { outcomeId: layer.outcomeId }).catch(() => undefined)
    if (summary?.outcomeId === layer.outcomeId && text(summary.snapshot) && summary.snapshot !== layer.snapshot &&
        before === layerGeneration && generation === reviewGeneration && !(await P.state.sending.get()).length) {
      await P.state.layers.set(held => held && sameLayer(held, layer) ? { ...held, stale: true } : held)
      if (!layer.journeyId && before === layerGeneration) await loadLayers(P)
    }
  }
}

// Start can close Review without another chat reply. The next session can
// appear later, so retry just the roster until the handoff is visible.
async function pollStartedSessions(P: Port, selection: KanaSelection, generation: number): Promise<void> {
  const { conversationId, kanaSessionId, outcomeId } = selection
  const review = await P.state.review.get()
  if (!review || !inScope(selection, review) || review.outcomeId !== outcomeId ||
      !STARTED_PHASES.has(review.phase ?? '')) return
  const cached = await P.state.sessions.get()
  if (cached?.conversationId !== conversationId || generation !== reviewGeneration) return
  const status = cached.items.find(item => item.id === kanaSessionId)?.status
  if (status === 'failed') return
  if (status === 'completed' && (review.phase !== 'execution' || cached.items.some(item => item.outcomeId === outcomeId &&
      (item.sessionType === 'task-planning' || item.sessionType === 'task-execution')))) return
  const listed = readSessions(await data(P, 'kanaeru_list_sessions', { conversationId, includeSteps: false }), conversationId, await P.now())
  if (!listed.items.some(item => item.id === kanaSessionId && item.outcomeId === outcomeId) || !await isCurrent(P, selection)) return
  await P.state.sessions.set(held => generation === reviewGeneration && held?.conversationId === conversationId &&
    held.readAt === cached.readAt ? { ...held, ...listed } : held)
}

// Another pane can approve without adding a reply. Recheck only the decision
// in view, without changing the chat, drafts or capability.
export async function pollPendingReview(P: Port): Promise<void> {
  const generation = reviewGeneration
  const screen = await P.state.screen.get()
  if (screen !== 'steps' && screen !== 'review' && screen !== 'blueprint') return
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId || await P.state.busy.get() || (await P.state.sending.get()).length || await isReplyComing(P)) return
  const review = await P.state.review.get()
  if (generation !== reviewGeneration) return
  if (screen === 'blueprint') {
    const held = await P.state.blueprint.get()
    if (held?.status !== 'pending-review') return
    const opening = P.openingBlueprint
    const rows = readOutcomeBlueprints(await data(P, 'kanaeru_list_artifacts', { outcomeId: held.outcomeId }), held.outcomeId)
    const row = rows.find(item => item.artifactId === held.artifactId)
    if (!row || row.version < held.version || (row.version === held.version && row.status === held.status)) return
    const current = async () => generation === reviewGeneration && P.openingBlueprint === opening &&
      await isCurrent(P, selection) && await P.state.screen.get() === 'blueprint'
    if (!await current()) return
    const updated = await blueprintOf(P, held.outcomeId, held.artifactId)
    if (updated.version < row.version || !await current()) return
    await P.state.blueprint.set(now => generation === reviewGeneration && P.openingBlueprint === opening &&
      now?.outcomeId === held.outcomeId && isSame(now, held) && now.digest === held.digest && now.status === held.status ? updated : now)
    await P.state.review.set(now => generation === reviewGeneration && now && inScope(selection, now) && now.outcomeId === held.outcomeId
      ? { ...now, blueprints: now.blueprints.map(item => isSame(item, held) && item.status === held.status
          ? { ...item, version: updated.version, status: updated.status } : item) } : now)
  } else {
    await pollPendingJourneys(P, selection, generation, review)
    if (!review || !inScope(selection, review)) return
    const inReview = selection.sessionType === 'review' && !!selection.outcomeId && review.outcomeId === selection.outcomeId
    // A blocked Start is read-only here, but a person can resolve it in Kana.
    // The card can disappear before the Outcome moves to execution.
    const waitingForStart = inReview && review.messageId && (!review.phase || review.phase === 'review') &&
      (review.actions.some(action => action.action === 'approve-execution' && action.outcomeId === selection.outcomeId) ||
        (await selectedChat(P))?.steps?.currentStepId === 'start')
    if (waitingForStart || review.actions.some(canDecide) || review.blueprints.some(row => row.status === 'pending-review')) {
      if (!review.messageId) await loadOutcomeBlueprints(P, generation)
      else {
        const source = { conversationId: selection.conversationId, kanaSessionId: selection.kanaSessionId, messageId: review.messageId }
        await readReplyReview(P, selection, source, generation, review)
      }
    } else if (!inReview || !STARTED_PHASES.has(review.phase ?? '')) return
    if (inReview) await pollStartedSessions(P, selection, generation)
  }
  if (generation === reviewGeneration && await isCurrent(P, selection)) await announceWaiting(P)
}

/**
 * Read the Outcome's Blueprints and any decisions in the newest reply, then
 * the delivery phase and task progress.
 */
export async function loadOverview(P: Port): Promise<void> {
  await loadReview(P)
  const selection = await P.state.selection.get()
  const review = await P.state.review.get()
  if (!selection) return
  const outcomeId = (inScope(scopeOf(selection), review) ? review?.outcomeId : undefined) ?? selection.outcomeId
  if (outcomeId) await loadDelivery(P)
  // The header's row of the Outcome's sessions needs the workspace's list; a
  // pane restored from the last session holds none until it is read.
  // It also reads Kana's open questions, which the header counts with what waits.
  await loadSessions(P)
  await loadLayers(P)
}

/**
 * The newest chat, and the Overview's reads while the Overview shows and
 * what it holds is of an older reply than the newest: what waits on the
 * person stays current without a press.
 */
export async function catchUp(P: Port): Promise<void> {
  await loadChat(P)
  await catchUpReview(P)
}

async function catchUpReview(P: Port): Promise<void> {
  const generation = reviewGeneration
  const screen = await P.state.screen.get()
  if (screen !== 'review' && screen !== 'steps') return
  const selection = await P.state.selection.get()
  const review = await P.state.review.get()
  const reply = latestReply(await selectedChat(P))
  if (!selection) return
  if (!reply || (review?.messageId === reply.id && review.partialBlueprints))
    return loadOutcomeBlueprints(P, generation).catch(() => undefined)
  // Keep an active confirmation visible until the person refreshes it.
  if (review && inScope(scopeOf(selection), review) &&
      (review.messageId === reply.id || review.actions.some(action => action.confirmUrl))) return
  if ((await P.state.sending.get()).some(key => key.startsWith('decide-') || key.startsWith('approve-bp-'))) return
  if (generation === reviewGeneration) await loadOverview(P)
}

/** What this connection says about app-only decisions; a read, never a grant. */
async function loadCapability(P: Port): Promise<void> {
  // A reconnect in a fresh mod session creates a new port. A refresh alone
  // cannot restore a tool that this host just refused on the same port.
  const availability = async (action: boolean, blueprint: boolean) => {
    const unavailable = missingTools.get(P)
    const a = action && !unavailable?.has('action')
    const b = blueprint && !unavailable?.has('blueprint')
    await P.state.capability.set(() => a && b ? 'ready' : a ? 'action' : b ? 'blueprint' : 'web')
  }
  try {
    const answer = await data(P, 'kanaeru_read_app_capabilities', { hostServerTools: true })
    P.journeyReviewAvailable = answer.humanActionCapability === 'ready' && answer.journeyReviewAvailable === true
    P.paneApprovalAvailable = answer.humanActionCapability === 'ready' && answer.paneApprovalAvailable === true
    if (answer.humanActionCapability !== 'ready') {
      await P.state.capability.set(() => 'web')
      return
    }
    if (typeof answer.humanActionPreparationAvailable === 'boolean' || typeof answer.blueprintApprovalPreparationAvailable === 'boolean') {
      await availability(answer.humanActionPreparationAvailable === true, answer.blueprintApprovalPreparationAvailable === true)
      return
    }
  } catch {
    P.journeyReviewAvailable = false
    P.paneApprovalAvailable = false
    // Older connections can only report tools in their public list.
  }
  const server = await serverName(P)
  const tools = await P.tools().catch(() => [])
  const has = (tool: string) => tools.some(item => {
    const listed = serverOfTool(item.name, tool)
    return listed === server || listed === server.replace(/[^a-zA-Z0-9_-]/g, '_')
  })
  const action = has('kanaeru_prepare_human_action')
  const blueprint = has('kanaeru_prepare_blueprint_approval')
  await availability(action, blueprint)
}

function paneRequest(P: Port, args: Json): Json {
  return P.paneApprovalAvailable ? { ...args, paneReviews: true } : args
}

export function canPrepare(capability: string, kind: 'action' | 'blueprint'): boolean {
  return capability === 'ready' || capability === kind
}

export function reviewUrl(web: string, source: { conversationId: string; kanaSessionId?: string } | null): string {
  if (!web || !source) return ''
  return web + '/chat/' + encodeURIComponent(source.conversationId) +
    (source.kanaSessionId ? '?sessionId=' + encodeURIComponent(source.kanaSessionId) : '')
}

/** What a decision button showed when it was drawn: the press sends exactly this. */
export type DisplayedDecision = { source: { conversationId: string; kanaSessionId: string; messageId: string }; action: KanaHumanAction }

/**
 * One explicit human decision, through the card's prepare-then-submit pair,
 * for exactly the decision the pressed button displayed. A later read that
 * reordered or replaced the decisions never changes what this press sends.
 * Kana accepts the pair only from a call this mod made, never the model's.
 */
export async function decide(P: Port, displayed: DisplayedDecision): Promise<void> {
  if (!canDecide(displayed.action)) return
  if (displayed.action.action === 'review-task-journeys' && P.journeyReviewAvailable) {
    await loadOverview(P)
    await P.top()
    return
  }
  if (!canPrepare(await P.state.capability.get(), 'action')) {
    await P.state.notice.set(() => t('Open this workspace in Kana to review. Then run /kana refresh.'))
    return
  }
  if (!(await once(P, pressKey.decision(displayed.action), () => record(P, displayed))))
    await P.state.notice.set(() => t('This decision is already being recorded.'))
}

async function record(P: Port, { source, action }: DisplayedDecision): Promise<void> {
  reviewGeneration += 1
  if (!P.paneApprovalAvailable) await loadCapability(P)
  const displayed = humanActionArgs(source, action)
  const asked = paneRequest(P, displayed)
  const done = await step(P, t('Preparing: {0}', tr(action.buttonLabel)), async () => {
    const preparation = await call(P, 'kanaeru_prepare_human_action', asked)
    const widgetActionTicket = readPreparation(preparation, 'kanaeru/humanActionTicket', 'kanaeru-human-action-prepared', asked)
    if (typeof widgetActionTicket !== 'string') return widgetActionTicket
    if (action.confirmUrl || !asked.paneReviews) throw new Error(t('Refresh the review before approving.'))
    return readHumanReceipt(await data(P, 'kanaeru_submit_human_action', { ...asked, widgetActionTicket }), action)
  }, pressKey.decision(action))
  if (!done) return
  if (typeof done !== 'string') {
    await P.state.review.set(current => {
      if (!current || !inScope(source, current) || current.messageId !== source.messageId) return current
      return { ...current, actions: current.actions.map(item =>
        JSON.stringify(humanActionArgs(source, item)) === JSON.stringify(displayed) ? { ...item, ...done } : item) }
    })
    await P.state.notice.set(confirmNotice)
    return
  }
  await P.state.notice.set(() => done)
  P.toast(t('Kana: {0}', done))
  // Recorded: its card goes now; the read below shows what waits next.
  await P.state.review.set(held =>
    held && inScope(source, held) && held.messageId === source.messageId
      ? { ...held, actions: held.actions.filter(item => pressKey.decision(item) !== pressKey.decision(action)) }
      : held)
  await loadReview(P)
  if (await P.state.layers.get()) await loadLayers(P)
}

// ── Blueprints ─────────────────────────────────────────────────────────────

type LayerLink = { view: Layers; key: string; artifactType: string; version: number }
/** `of`: the Outcome the Blueprint belongs to, when it is not the one in view (the Outcome tree). */
export async function openBlueprint(P: Port, artifactId: string, of?: string, link?: LayerLink): Promise<void> {
  const selection = await P.state.selection.get()
  if (!selection) return
  if (link && (!sameSession(link.view, selection, await serverName(P)) || !sameLayer(await P.state.layers.get(), link.view))) return
  await once(P, pressKey.open(artifactId), async () => {
    const read = { artifactId }
    P.openingBlueprint = read
    // A refresh must not replace the receipt with a pending snapshot.
    const current = await P.state.blueprint.get()
    if (current?.artifactId === artifactId && (await P.state.sending.get()).includes(pressKey.approval(current))) return
    await loadCapability(P)
    const now = await P.state.selection.get()
    if (P.openingBlueprint === read && now?.conversationId === selection.conversationId && now.kanaSessionId === selection.kanaSessionId)
      await readAndShow(P, read, selection, of, link)
  })
}

async function blueprintOf(P: Port, outcomeId: string, artifactId: string): Promise<KanaBlueprint> {
  const tool = 'kanaeru_open_artifact'
  const ids = { outcomeId, artifactId }
  const result = await call(P, tool, ids)
  // Claude Code can replace a large answer with a local path. Never read it.
  if (!isRecord(result.structuredContent) &&
      /^(?:Error: result (?:\([\d,]+ characters\) )?exceeds maximum allowed tokens|<persisted-output>\s*Output too large)/i.test(wordsOf(result))) {
    const summary = await data(P, tool, { ...ids, detail: 'summary' })
    return readBlueprint({ ...summary, detail: 'summary' }, outcomeId, artifactId)
  }
  return readBlueprint(payload(result, tool), outcomeId, artifactId)
}

async function resetBlueprintView(P: Port, opened: KanaBlueprint) {
  await P.state.blueprintPage.set(() => 0)
  await P.state.blueprintGroup.set(() => 0)
  await P.state.showsCards.set(() => false)
  await P.state.zoom.set(() => 1)
  // The drawing leads: under it, the text is headings to open.
  await P.state.blueprintSection.set(() => (opened.drawing ? -1 : 0))
}

async function readAndShow(P: Port, read: { artifactId: string }, selection: KanaSelection, of?: string, link?: LayerLink): Promise<void> {
  const { artifactId } = read
  const held = await P.state.review.get()
  const scope = scopeOf(selection)
  const outcomeId = of ?? (inScope(scope, held) ? held?.outcomeId : undefined) ?? selection.outcomeId
  if (!outcomeId) return
  const opened = await step(P, t('Opening the Blueprint'), async () => {
    try {
      return await blueprintOf(P, outcomeId, artifactId)
    } catch (error) {
      if (P.openingBlueprint === read) throw error
    }
  })
  if (!opened || !(await isCurrent(P, scope)) || P.openingBlueprint !== read) return
  if (link) {
    if (!sameLayer(await P.state.layers.get(), link.view) || P.openingBlueprint !== read) return
    if (opened.artifactType !== link.artifactType || (link.version > 0 && opened.version !== link.version)) {
      await P.state.layers.set(now => now && sameLayer(now, link.view) ? { ...now, stale: true } : now)
      return
    }
    const { snapshot, taskId, journeyId } = link.view
    opened.layerReturn = { key: link.key, snapshot, taskId, journeyId }
  }
  await resetBlueprintView(P, opened)
  await P.state.blueprint.set(current => P.openingBlueprint === read ? opened : current)
  const from = await P.state.screen.get()
  if (from !== 'blueprint') await P.state.blueprintFrom.set(() => from)
  if (P.openingBlueprint === read) await show(P, 'blueprint')
}

const hasScreens = (held: KanaBlueprint) => Boolean(held.drawing?.groups.some(group => group.screenId))

/** The saved prototype of each screen of this revision. */
async function screensOf(P: Port, held: KanaBlueprint): Promise<Screen[]> {
  const tool = 'kanaeru_open_artifact'
  const result = await call(P, tool, { outcomeId: held.outcomeId, artifactId: held.artifactId })
  // A tool response cannot authorize a local file read. Large replies use the saved outline.
  const answer = payload(result, tool)
  const blueprint = answer.blueprint as Json | undefined
  const source = blueprint?.source as Json | undefined
  if (!blueprint || source?.artifactId !== held.artifactId || Number(source?.artifactVersion) !== held.version)
    throw new Error(t('Kana has a newer revision of these screens. Refresh to see it.'))
  return readScreens(typeof blueprint.content === 'string' ? blueprint.content : '')
}

const isSame = (a: { artifactId: string; version: number } | null, b: { artifactId: string; version: number }) => a?.artifactId === b.artifactId && a.version === b.version
const fileName = (value: string) => value.replace(/[^\w-]+/g, '-').slice(0, 60)

/** The open mockup's prototype, read once, and the words each of its screens is to be drawn in. */
let prototype: { artifactId: string; version: number; pageVersion: number; screens: Promise<Screen[]>; isPictured: boolean; dress: Map<string, Pick<Dress, 'words' | 'wordsIn'>> } | undefined
const dressOf = (id: string): Dress => ({ words: {}, wordsIn: '', ...prototype?.dress.get(id), isPictured: prototype?.isPictured ?? false })

/** A plugin reload can keep the last frame without its browser. */
export function hasPrototype(held: KanaBlueprint): boolean {
  return isSame(prototype ?? null, held)
}

/** Runs `work` on one screen of the open mockup and keeps what it shows now. */
async function onScreen(P: Port, id: string, work: (screen: Screen) => Promise<KanaLive | undefined>): Promise<void> {
  const held = await P.state.blueprint.get()
  if (!held) return
  const note = (text: string) => P.state.screens.set(now => (isSame(now, held) ? { ...now!, note: text } : now))
  try {
    if (!hasPrototype(held)) return
    const { pageVersion, screens: pending } = prototype!
    const screens = await pending
    const index = screens.findIndex(item => item.id === id)
    const screen = screens[index]
    if (!screen) return
    // The order is fixed for this revision. Distinct IDs can have the same sanitized filename.
    const live = await work({ ...screen, compact: true, id: `${fileName(held.artifactId)}-v${pageVersion}-screen-${index}` })
    if (!live) return void (await note(t('No browser was found to run the screens, so their outline is shown.')))
    await P.state.screens.set(now => (isSame(now, held) ? { ...now!, live: { ...now!.live, [id]: live } } : now))
  } catch (error) {
    // The outline still stands, and the text beneath it.
    await note(t('The screens could not be run: {0}', failure(error)))
  }
}

/** Starts the shown screen of the open mockup on this computer, or shows it again as it stands. */
export async function loadScreen(P: Port, isPictured: boolean): Promise<void> {
  const held = await P.state.blueprint.get()
  const groups = held?.drawing?.groups ?? []
  const id = groups[Math.min(await P.state.blueprintGroup.get(), groups.length - 1)]?.screenId
  if (!held || !id) return
  if (!isSame(prototype ?? null, held) || prototype!.isPictured !== isPictured) {
    // Another mockup's browser has nothing more to show.
    if (prototype) void P.live.close().catch(() => undefined)
    const screens = screensOf(P, held)
    // A read that failed is tried again at the next opening.
    screens.catch(() => (prototype = undefined))
    prototype = { artifactId: held.artifactId, version: held.version, pageVersion: held.version, screens, isPictured, dress: new Map() }
    await P.state.screens.set(() => ({ artifactId: held.artifactId, version: held.version, live: {}, note: '' }))
  }
  await step(P, t('Starting the screen'), () => onScreen(P, id, screen => P.live.show(screen, dressOf(id))))
}

/** Does one thing to a screen as the person would, and shows what came of it. Typing alone is not redrawn: the field already shows it. */
export async function tryScreen(P: Port, id: string, act: LiveAct, isShown = true): Promise<void> {
  if (!prototype) return loadScreen(P, (await P.state.screens.get())?.live[id]?.shot ? true : false)
  await onScreen(P, id, async screen => {
    const done = await P.live.act(screen, act, { ...dressOf(id), skipCapture: !isShown, isPictured: dressOf(id).isPictured && isShown })
    if (done?.isAnew) P.toast(t('The mockup had been put away, so it starts again from its first state.'))
    if (done && !isShown && !done.isAnew) return (await P.state.screens.get())?.live[id] ?? done.live
    return done?.live
  })
}

/** Draws a screen's picture in these words, once they are all there. Each set of words is tried once. */
export async function dressScreen(P: Port, id: string, words: Record<string, string>, wordsIn: string): Promise<void> {
  if (!prototype || (prototype.dress.get(id)?.wordsIn ?? '') === wordsIn) return
  prototype.dress.set(id, { words, wordsIn })
  await onScreen(P, id, screen => P.live.show(screen, dressOf(id)))
}

/** The person's words about the Blueprint they have open, to Kana: what to change, or a question. `part` is what they were looking at. */
export async function askAbout(P: Port, held: KanaBlueprint, selection: KanaSelection | null, part: string, words: string): Promise<boolean> {
  if (!words.trim() || !selection?.kanaSessionId || selection.outcomeId !== held.outcomeId) return false
  const sent = await send(P, `${t('About the Blueprint "{0}" v{1}', held.title, held.version)}${part ? t(', at "{0}"', part) : ''} (${held.artifactType}, ${held.artifactId}):\n${words.trim()}`, {
    conversationId: selection.conversationId, kanaSessionId: selection.kanaSessionId, followUp: true,
  })
  if (sent.isSent) P.toast(sent.text)
  return sent.isSent
}

/** Opens the mockup's screens in the browser, to try out. */
export async function openScreens(P: Port): Promise<void> {
  const held = await P.state.blueprint.get()
  if (!held || !hasScreens(held)) return
  await once(P, `screens-${held.artifactId}`, async () => {
    await step(P, t('Opening the working screens'), async () => {
      const screens = await screensOf(P, held)
      if (!screens.length) throw new Error(t('This Blueprint holds no working screens.'))
      await P.openPage(screensPage(`${held.title} v${held.version}`, screens), `${fileName(held.artifactId)}-v${held.version}-all`)
    })
  })
}

/** Kana's picture of the open Blueprint, fetched only when asked for. */
export async function pictureForTerminal(P: Port, picture: KanaPicture): Promise<KanaLive | undefined> {
  // Load as an image only. A Blueprint's SVG is never inserted as live markup.
  const html = `<style>body{margin:0}img{display:block;width:100%}</style><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture.svg)}">`
  return P.live.show({ id: 'blueprint', title: 'Blueprint', html, preview: true, staticOnly: true },
    { isPictured: false, words: {}, wordsIn: '' }).catch(() => undefined)
}

export async function loadPicture(P: Port, terminal = false): Promise<void> {
  const held = await P.state.blueprint.get()
  if (!held) return
  await step(P, t('Drawing the picture'), async () => {
    const drawn = readPicture(await data(P, 'kanaeru_render_blueprint_artifact', { outcomeId: held.outcomeId, artifactId: held.artifactId }), held)
    const terminalImage = terminal && drawn.picture ? await pictureForTerminal(P, drawn.picture) : undefined
    await P.state.blueprint.set(current =>
      current && current.artifactId === held.artifactId && current.version === held.version
        ? { ...current, terminalImage, ...(drawn.picture ? { picture: drawn.picture } : {}), ...(drawn.note ? { pictureNote: drawn.note } : {}) }
        : current)
    // A terminal may show only alt text. Keep the Blueprint itself open there.
    if (drawn.picture && !terminal) await P.state.blueprintSection.set(at => (at === 0 ? -1 : at))
  })
}

/**
 * Approves exactly the revision the pressed button displayed. A refresh that
 * loaded a newer revision since refuses the press instead of approving it.
 */
export async function approveBlueprint(P: Port, held: KanaBlueprint, selection: KanaSelection | null): Promise<void> {
  const pressed = await once(P, pressKey.approval(held), async () => {
    if (P.openingBlueprint?.artifactId === held.artifactId) P.openingBlueprint = undefined
    // A reload keeps the card, but the new connection has not reported its capabilities yet.
    if (!P.paneApprovalAvailable) await loadCapability(P)
    const issue = await approvalIssue(P, held, selection)
    if (issue) return P.state.notice.set(() => ({ key: pressKey.approval(held), text: issue }))
    if (selection) await approve(P, held, selection)
  })
  if (!pressed) await P.state.notice.set(() => t('This decision is already being recorded.'))
}

async function approvalIssue(P: Port, held: KanaBlueprint, selection: KanaSelection | null): Promise<string | undefined> {
  if (!canPrepare(await P.state.capability.get(), 'blueprint'))
    return t('Approval is unavailable on this connection. Refresh the Blueprint and try again.')
  const selected = await P.state.selection.get()
  if (!selection || selection.conversationId !== selected?.conversationId || selection.kanaSessionId !== selected.kanaSessionId ||
      await P.state.screen.get() !== 'blueprint')
    return t('The session changed. Reopen the Blueprint to review it.')
  const current = await P.state.blueprint.get()
  if (!current || !canApproveBlueprint(held) || !canApproveBlueprint(current) || current.outcomeId !== held.outcomeId ||
      current.artifactId !== held.artifactId || current.version !== held.version || current.digest !== held.digest)
    return t('The Blueprint changed since you pressed Approve v{0}. Review the revision shown now.', held.version)
}

// A rejected snapshot and a lost receipt both need a fresh read. Never
// retry a write or attribute an approval found on the server to this click.
async function checkApproval(P: Port, held: KanaBlueprint, error: unknown, submitted: boolean) {
  const saved = await blueprintOf(P, held.outcomeId, held.artifactId).catch(() => undefined)
  if (!saved || saved.artifactType !== held.artifactType || !Number.isSafeInteger(saved.version) || saved.version < held.version ||
      !saved.status || ((!submitted || saved.status === 'approved') && saved.version === held.version))
    return { blueprint: { ...held, digest: undefined, status: 'unknown' }, notice: submitted
      ? t('Approval status unknown. Refresh to check the saved Blueprint.')
      : t('This Blueprint changed. Refresh before reviewing it again.') }
  saved.layerReturn = held.layerReturn
  if (saved.status === 'approved')
    return { blueprint: saved, notice: t('Kana shows {0} v{1} as approved. Execution approval stays separate.', tr(saved.title), saved.version) }
  if (saved.status === 'pending-review' && saved.version === held.version && saved.digest === held.digest)
    return { blueprint: saved, notice: failure(error) }
  return { blueprint: saved, notice: t('The Blueprint changed. Review v{0} before acting.', saved.version) }
}

async function approve(P: Port, held: KanaBlueprint, selection: KanaSelection): Promise<void> {
  reviewGeneration += 1
  const asked = paneRequest(P, blueprintApprovalArgs(held))
  const matches = (bp: KanaBlueprint | null) => bp && bp.outcomeId === held.outcomeId && bp.artifactId === held.artifactId &&
    bp.version === held.version && bp.digest === held.digest
  const stillHere = async () => {
    const current = await P.state.selection.get()
    return current?.conversationId === selection.conversationId && current.kanaSessionId === selection.kanaSessionId &&
      await P.state.screen.get() === 'blueprint' && matches(await P.state.blueprint.get())
  }
  const result = await step(P, t('Preparing {0} v{1}', tr(held.title), held.version), async () => {
    let submitted = false
    try {
      const preparation = await call(P, 'kanaeru_prepare_blueprint_approval', asked)
      const widgetBlueprintApprovalTicket = readPreparation(preparation, 'kanaeru/blueprintApprovalTicket', 'kanaeru-blueprint-approval-prepared', asked)
      if (typeof widgetBlueprintApprovalTicket !== 'string') return { blueprint: { ...held, ...widgetBlueprintApprovalTicket }, notice: '' }
      if (held.confirmUrl || !asked.paneReviews) throw new Error(t('Refresh the review before approving.'))
      const issue = await approvalIssue(P, held, selection)
      if (issue) throw new Error(issue)
      submitted = true
      const version = readBlueprintApproval(await data(P, 'kanaeru_approve_blueprint', { ...asked, widgetBlueprintApprovalTicket }), held)
      return {
        blueprint: { ...held, digest: undefined, version, status: 'approved' },
        keepScreen: hasScreens(held),
        notice: t('{0} v{1} approved. Saved as v{2}. Execution approval stays separate.', tr(held.title), held.version, version),
      }
    } catch (error) {
      // Only this server refusal supersedes a displayed snapshot. Keep
      // ordinary connection and preparation errors on their existing path.
      if (!submitted && !(error instanceof Error && error.message.includes('The displayed Blueprint snapshot changed or is not pending review'))) throw error
      if (await stillHere()) return checkApproval(P, held, error, submitted)
    }
  }, pressKey.approval(held))
  if (!result || !(await stillHere())) return
  const { blueprint, notice } = result
  const shown = await P.state.blueprint.set(current => {
    if (!current || !matches(current)) return current
    return blueprint.confirmUrl ? { ...current, confirmUrl: blueprint.confirmUrl } : blueprint
  })
  if (!shown || !isSame(shown, blueprint) || shown.status !== blueprint.status || shown.digest !== blueprint.digest) return
  if (!notice || await P.state.screen.get() !== 'blueprint' || !(await isCurrent(P, selection))) return
  // The exact receipt records a status-only revision. Keep its running page and
  // controls. A changed snapshot or an unverified receipt must reload instead.
  if ('keepScreen' in result && result.keepScreen && prototype && isSame(prototype, held)) {
    prototype.version = shown.version
    await P.state.screens.set(now => now && isSame(now, held) ? { ...now, version: shown.version } : now)
  }
  await P.state.notice.set(() => blueprint.status === 'approved' ? notice : { key: pressKey.approval(blueprint), text: notice })
  const changed = blueprint.version !== held.version
  if (changed && blueprint.status !== 'approved') {
    await resetBlueprintView(P, blueprint)
    await P.top()
  }
  if (changed && await P.state.layers.get()) await loadLayers(P)
  if (blueprint.status === 'approved') P.toast(t('Kana: {0} approved', tr(blueprint.title)))
  // Keep other waiting items, including actions from a newer reply.
  await P.state.review.set(review =>
    review && review.conversationId === selection.conversationId && review.kanaSessionId === selection.kanaSessionId && review.outcomeId === held.outcomeId
      ? { ...review, blueprints: review.blueprints.map(row =>
        row.artifactId === held.artifactId && row.version === held.version && row.status === held.status
          ? { ...row, version: blueprint.version, status: blueprint.status } : row) }
      : review)
}

// ── Delivery ───────────────────────────────────────────────────────────────

export async function loadDelivery(P: Port): Promise<void> {
  const selection = await P.state.selection.get()
  if (!selection) return
  const scope = scopeOf(selection)
  const review = await P.state.review.get()
  const outcomeId = (inScope(scope, review) ? review?.outcomeId : undefined) ?? selection.outcomeId
  if (!outcomeId) {
    await P.state.notice.set(() => t('This session has no Outcome yet.'))
    return
  }
  await step(P, t('Reading delivery'), async () => {
    const outcome = await data(P, 'kanaeru_read_outcome', { outcomeId })
    const tasks = await data(P, 'kanaeru_list_outcome_tasks', { outcomeId, pageSize: 20 })
    const read_ = readDelivery(outcome, tasks, await P.now())
    if (!(await isCurrent(P, scope))) return
    await P.state.delivery.set(() => read_)
  })
}

/** What a refresh reads for the screen in view: latest state first, details on demand. */
export async function refresh(P: Port): Promise<void> {
  const screen = await P.state.screen.get()
  if (screen === 'home' || screen === 'workspaces') return loadWorkspaces(P)
  if (screen === 'sessions') return loadSessions(P)
  if (screen === 'steps') {
    await loadChat(P)
    return loadOverview(P)
  }
  if (screen === 'review') {
    await loadChat(P)
    return loadOverview(P)
  }
  // The Blueprints list became the Outcome tree; a pane kept on it refreshes the tree.
  if (screen === 'blueprints') return loadSessions(P)
  if (screen === 'blueprint') {
    const held = await P.state.blueprint.get()
    return held ? openBlueprint(P, held.artifactId, held.outcomeId) : undefined
  }
  await loadChat(P)
  // A refresh also picks up a reply that stopped being followed.
  await P.state.turn.set(held => (held && needsFollow(held) && held.error ? { ...held, error: undefined } as KanaTurn : held))
  await resumeFollow(P)
}

// Pin every page of the review to the connection that supplied the session.
let layerGeneration = 0
const layerRead = (P: Port, view: { server: string }): ReadLayer =>
  async (tool, args) => payload(await P.mcp(view.server, tool, args), tool)

export async function loadLayers(P: Port): Promise<void> {
  const generation = ++layerGeneration
  const selection = await P.state.selection.get()
  if (!selection?.kanaSessionId || !selection.outcomeId) return
  const { conversationId, kanaSessionId, outcomeId } = selection
  const sessions = await P.state.sessions.get()
  const session = sessions?.conversationId === conversationId && sessions.items.find(s => s.id === kanaSessionId)
  if (!session || session.outcomeId !== outcomeId || !['review', 'planning'].includes(session.sessionType)) {
    if (generation === layerGeneration) await P.state.layers.set(() => null)
    return
  }
  const server = await serverName(P)
  const scope = { conversationId, kanaSessionId, outcomeId, server }
  const prior = await P.state.layers.get()
  const old = prior && sameSession(prior, scope, server) ? prior : null
  const supported = (await P.tools().catch(() => [])).some(tool => {
    const listed = serverOfTool(tool.name, 'kanaeru_read_review')
    return listed === server || listed === server.replace(/[^a-zA-Z0-9_-]/g, '_')
  })
  if (!supported && !P.journeyReviewAvailable && !old) return
  const current = async () => sameSession(scope, await P.state.selection.get(), await serverName(P)) && generation === layerGeneration
  try {
    if (P.journeyReviewAvailable === undefined || !latestReply(await selectedChat(P))) await loadCapability(P)
    const next = await readLayers(layerRead(P, scope), scope, old)
    if (!await current()) return
    next.canDecide = P.journeyReviewAvailable === true
    // A delayed read must not re-enable a snapshot whose decision was recorded.
    const currentView = await P.state.layers.set(held => {
      if (generation !== layerGeneration || (held?.recorded && held.snapshot === next.snapshot && sameSession(held, next, server))) return held
      return held && sameLayer(held, next) ? { ...next, flags: held.flags, inlinePicture: held.inlinePicture } : next
    })
    if (currentView && await current()) await readVisible(P, currentView, generation)
  } catch {
    if (!await current()) return
    if (old) await P.state.layers.set(held => held && sameLayer(held, old) ? { ...held, stale: true } : held)
    else await P.state.notice.set(() => t('Could not load the Journey cards. Refresh the review.'))
  }
}

export async function moveLayer(P: Port, view: Layers, move: LayerMove): Promise<void> {
  if (!sameSession(view, await P.state.selection.get(), await serverName(P))) return
  let generation = 0
  const next = await P.state.layers.set(held => {
    if (!held || !sameLayer(held, view)) return held
    generation = ++layerGeneration
    if (move.screen !== undefined) return { ...held, ...move }
    return { ...held, journeyId: '', gallery: undefined, flags: [], screen: 0, scenarios: undefined,
      page: move.taskId ? 0 : held.page, ...move }
  })
  if (!generation || !next) return
  await P.top()
  await readVisible(P, next, generation)
}

async function readVisible(P: Port, view: Layers, generation: number) {
  if (view.stale || view.tab !== 'tasks') return
  const read = layerRead(P, view)
  const save = (patch: Partial<Layers>) => P.state.layers.set(held =>
    held && generation === layerGeneration && sameLayer(held, view) ? { ...held, ...patch } : held)
  const visible = visibleJourneys(view)
  if (view.journeyId && visible[0] && !view.scenarios) {
    try {
      const scenarios = visible[0].scenarios.length ? await readScenarios(read, view, visible[0]) : []
      await save({ scenarios })
    } catch {
      await save({ stale: true })
      return
    }
  }
  let captions = view.captions
  if (!captions && visible.some(j => j.screens.length) && view.blueprints?.some(bp => bp.artifactType === 'ux-mockup')) {
    captions = await screenCaptions(read, view).catch(() => [])
    await save({ captions })
  }
  // Keep at most two pictures. Off-screen cards load their mockups on demand.
  const previews: Record<string, Preview> = {}
  for (const j of visible) {
    if (generation !== layerGeneration) return
    const id = j.screens[view.screen]
    if (!id || Object.keys(previews).length >= 2) continue
    const key = 'screen-' + id
    const cached = view.previews[key]
    if (cached && (!cached.shot || cached.width) && (cached.lines.length || cached.rows?.length || cached.shot)) previews[key] = cached
    else {
      try {
        const page = await journeyPage(read, view, id, captions ?? [])
        if (generation !== layerGeneration) return
        if (page.changed) {
          await save({ stale: true })
          return
        }
        const { html, lines, runsScripts } = page
        const screen = {
          id: JSON.stringify([view.server, view.conversationId, view.kanaSessionId, view.snapshot, id, runsScripts]),
          title: j.title, html, preview: true, compact: true, staticOnly: !runsScripts,
        }
        const live = await P.live.show(screen, { words: {}, wordsIn: '', isPictured: true }).catch(() => undefined)
        previews[key] = { lines, rows: live?.rows, shot: live?.shot, width: live?.width, height: live?.height }
      } catch {
        previews[key] = { lines: [] }
      }
    }
    await save({ previews: { ...previews } })
  }
}
