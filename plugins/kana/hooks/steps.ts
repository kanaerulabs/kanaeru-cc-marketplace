// A lifecycle session's own steps, read into what the pane draws: the steps
// by group, the earlier finished ones folded, the step Kana is on, and what
// Kana said in each step. Pure: no `$` and no state, so the pane and the
// tests share it.
//
// The steps, their names and groups come from Kana (`kanaeru_list_sessions`
// carries each session's `sessionSteps`, kept by client-core/session-steps).
// What kind of work each step is, and its one-line hint, is presentation the
// web app and the Claude chat card keep beside that catalog
// (client-core/session-steps `presentation` and `pipelineAgents`); it is
// copied here, as this mod is installed without the monorepo.

import type { KanaChat, KanaMessage, KanaSelection, KanaSession, KanaSessionSteps, KanaSessions, KanaStep, KanaStepStatus } from '../types'
import { t } from './text'
import type { TextKey } from './text'

// Defined here, not in kana.ts, which reads sessions through this module.
export type Json = Record<string, unknown>
export const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value)
export const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
export const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** A Blueprint reviewer works inside its parent session. Keep future public phases visible. */
export const internalReview = (type: unknown) => text(type) === 'artifact-review'

/** Sessions Kana tracks steps for, in the order an Outcome runs them. */
export const TRACKED_SESSIONS: readonly string[] = ['planning', 'review', 'task-planning', 'task-execution', 'pr-babysitter', 'retro']
/** Sessions with no steps of their own: the pane draws their talk as one step. */
export const TALK_SESSIONS: readonly string[] = ['vision', 'refinement', 'koa']
/** The sessions whose steps the pane draws as their own screen: every kind Kana runs. */
export const STEP_SESSIONS: readonly string[] = [...TRACKED_SESSIONS, ...TALK_SESSIONS]

export const hasStepScreen = (session: Pick<KanaSession, 'sessionType' | 'steps'> | undefined) =>
  Boolean(session && STEP_SESSIONS.includes(session.sessionType) && session.steps?.steps.length)

/**
 * The session in view, with its steps. The steps come with the session's own
 * messages: the list of sessions leaves them out, as a workspace's steps all
 * together are too large to read in one answer. A list that still carries
 * them is used while the messages have none. With no list read, the session
 * is drawn from the selection, so its steps show without the list.
 */
export function sessionInView(
  selection: KanaSelection | null | undefined,
  sessions: KanaSessions | null | undefined,
  chat: KanaChat | null | undefined,
): KanaSession | undefined {
  const id = selection?.kanaSessionId
  if (!selection || !id || internalReview(selection.sessionType)) return undefined
  const listed = sessions?.conversationId === selection.conversationId ? sessions.items.find(item => item.id === id) : undefined
  if (internalReview(listed?.sessionType)) return undefined
  const session: KanaSession = listed ?? {
    id,
    title: selection.sessionTitle || 'Session',
    sessionType: selection.sessionType || 'session',
    status: 'unknown',
    ...(selection.outcomeId ? { outcomeId: selection.outcomeId } : {}),
    ...(selection.outcomeName ? { outcomeName: selection.outcomeName } : {}),
  }
  const own = chat && chat.conversationId === selection.conversationId && chat.kanaSessionId === id ? chat.steps : undefined
  const steps = own ?? session.steps
  return steps === session.steps ? session : { ...session, steps }
}

export type StepKind = 'lookup' | 'write' | 'blueprint' | 'check' | 'you' | 'build' | 'test' | 'review' | 'pr' | 'deploy' | 'measure' | 'handoff'

/** Every catalog step, as client-core/session-steps presents it: [kind, hint]. Step ids are unique across sessions. */
const PRESENTATION: Record<string, [StepKind, TextKey]> = {
  rehy: ['lookup', "Loads the outcome, tasks and Blueprints already saved."],
  reqs: ['lookup', "Asks you what the outcome needs and what is out of scope."],
  intent: ['write', "Writes down what the outcome must achieve."],
  tasks: ['write', "Splits the outcome into tasks and the user journeys they deliver."],
  tbg: ['check', "Checks that each task is useful by itself."],
  size: ['check', "Checks that no task or journey is too large to deliver in one go."],
  est: ['write', "Estimates how much work each task is."],
  cite: ['lookup', "Links each task to the code and past decisions it relies on."],
  branch: ['build', "Creates the Git branch that collects this outcome's work."],
  'bp-ux': ['blueprint', "Draws the screens that change."],
  'bp-seq': ['blueprint', "Shows who calls what, in order."],
  'bp-api': ['blueprint', "Defines the requests and responses other code can rely on."],
  'bp-data': ['blueprint', "Defines the tables and fields to store."],
  'bp-dom': ['blueprint', "Names the business concepts and the rules between them."],
  'bp-arch': ['blueprint', "Shows which parts of the system change and how they connect."],
  'bp-sm': ['blueprint', "Lists the states a thing can be in and what moves it between them."],
  'bp-qp': ['blueprint', "Sets the quality targets this outcome must meet."],
  'bp-ts': ['blueprint', "Records the languages, frameworks and services to use."],
  wiki: ['lookup', "Writes notes on the existing code the tasks will touch."],
  census: ['lookup', "Lists the people and systems that take part in this domain."],
  graph: ['lookup', "Publishes a map of how the parts of the code depend on each other."],
  rvw: ['check', "Checks that each Blueprint can be opened and reviewed."],
  overlap: ['check', "Looks for other outcomes that change the same things."],
  conf: ['check', "Checks that each Blueprint is sound and complete."],
  rreq: ['review', "A separate reviewer checks the requirements for gaps."],
  'st-pm': ['check', "Assumes the plan failed and asks what went wrong."],
  'st-zc': ['check', "A reviewer with no background restates the plan to expose gaps."],
  'st-da': ['check', "A reviewer argues against the plan to find its weak points."],
  'st-sb': ['check', "Compares the plan with a best-in-class example."],
  hand: ['handoff', "Passes the finished plan to the review session."],
  align: ['you', "Confirms with you what the outcome is for before anything is approved."],
  sgate: ['check', "Confirms the plan's stress tests still hold for the current plan."],
  prec: ['lookup', "Looks up findings from earlier outcomes that apply here."],
  amut: ['check', "Checks that every acceptance criterion is really tested by some check."],
  tlist: ['you', "Asks you to approve the list of tasks."],
  jrev: ['you', "Asks you to approve the user journeys."],
  jdet: ['you', "Goes through each journey with you, one step at a time."],
  isrev: ['you', "Asks you to confirm the intent spec."],
  bprev: ['you', "Shows you each design Blueprint for approval."],
  gaps: ['you', "Asks you about points Kana could not settle alone."],
  setup: ['build', "Sets up the repository and tools the tasks need."],
  setupr: ['review', "A reviewer checks the project setup."],
  ready: ['check', "Checks that the review tools are connected and working."],
  bdd: ['write', "Writes the acceptance scenarios as features that can be run."],
  'plan-approval': ['you', "Saves your approval of the plan."],
  quiz: ['you', "A few questions to confirm you and Kana read the plan the same way."],
  start: ['handoff', "Waits for you to start the outcome."],
  pred: ['lookup', "Applies what the previous task's retro learned."],
  plan: ['write', "Chooses the steps and agents each task will run."],
  tool: ['check', "Checks that the tools the pipeline needs are installed and working."],
  preview: ['review', "An independent reviewer checks the pipeline plan."],
  bundle: ['write', "Prepares the files and settings each task's runtime starts with."],
  fin: ['handoff', "Hands the planned tasks over so execution can start."],
  dconn: ['check', "Checks that Kana can reach the deployment targets."],
  tready: ['check', "Checks that the build tools and reviewers are ready."],
  wpre: ['lookup', "Checks that the code notes cover the code this task touches."],
  rt: ['build', "Starts a running copy of the app for end-to-end tests."],
  watch: ['pr', "Follows the pull request's checks and review comments."],
  fix: ['build', "Fixes small review findings without asking."],
  evres: ['check', "Closes findings that need no change, with the reason recorded."],
  ask: ['you', "Asks you before acting on findings that change scope or behavior."],
  chk: ['build', "Fixes checks that fail on the pull request."],
  merge: ['pr', "Tells you when the pull request is merged."],
  'deploy-watch': ['deploy', "Follows the deployment after the merge."],
  'deploy-verify': ['deploy', "Checks that the change works where it was deployed."],
  'care-handoff': ['handoff', "Closes PR Care and returns to the task."],
  dur: ['measure', "How long the outcome and each phase took."],
  ttime: ['measure', "How long each task took."],
  perf: ['measure', "How each agent did."],
  cost: ['measure', "What the outcome cost to run."],
  cm: ['measure', "What the commits of this outcome were spent on."],
  debrief: ['you', "Asks you how the outcome went."],
  peh: ['write', "Saves your estimate of the engineering hours this work was worth."],
  agg: ['write', "Combines the findings from every task."],
  syn: ['write', "Summarizes the feedback and saves it."],
  pat: ['write', "Turns repeated findings into lessons for later outcomes."],
  drift: ['check', "Checks whether the result still matches the vision."],
  delta: ['write', "Reviews what this outcome changed in the Blueprints."],
  dver: ['check', "Checks that the approved Blueprint changes are complete."],
  done: ['handoff', "Marks the outcome complete."],
}

/** Pipeline steps are named after their agent; agents whose name does not say what they do. */
const AGENTS: Record<string, [StepKind, TextKey]> = {
  'escalation-judge': ['check', "Decides whether a finding is retried, fixed or brought to you."],
  'final-systems-review': ['review', "Reviews the whole change as one system before the pull request."],
  'inter-task-retro': ['write', "Records what this task taught, for the tasks that follow."],
  'context-sync': ['write', "Brings the tasks and Blueprints in line with what this task changed."],
  'lint-fix': ['build', "Fixes style, formatting and type errors."],
  'complexity-enforcement': ['check', "Blocks functions that are too complex to maintain."],
  'refactor-detect': ['check', "Looks for duplicated, unused and misplaced code."],
  'refactor': ['build', "Cleans up what the structure check found."],
  'security-review': ['review', "Scans the code for security problems."],
  'exploit-probe': ['check', "Looks for ways to attack the changed code."],
  'dast-probe': ['check', "Attacks the running app to find security holes."],
  'exploit-fix': ['build', "Fixes the security holes the probes confirmed."],
  'iac-security-scan': ['check', "Scans the infrastructure code for unsafe settings."],
  'mutation-testing': ['test', "Checks that the tests fail when the code is broken on purpose."],
  'slop-scan-review': ['review', "Looks for careless patterns in generated code."],
  'coderabbit-review': ['review', "An outside review tool reads the change."],
  'greptile-review': ['review', "An outside review tool reads the change."],
  'sonarqube-review': ['review', "An outside review tool reads the change."],
  'release-readiness-review': ['review', "Checks that the change is safe to ship: settings, migrations and rollback."],
  'e2e-validation-review': ['review', "Reviews the whole implementation once the end-to-end tests pass."],
  'preflight-check': ['check', "Checks that the services the tests need are running."],
  'qa-orchestrator': ['check', "Runs the quality checks: lint, complexity, security and reviews."],
  'deployment-setup': ['deploy', "Sets up CI, deployment and monitoring."],
  'unit-test-coverage': ['test', "Adds tests for code the unit tests do not reach yet."],
  'blueprint-conformance': ['check', "Checks that each Blueprint is sound and complete."],
  'pipeline-plan-review': ['review', "An independent reviewer checks the pipeline plan."],
  'bug-analyzer': ['lookup', "Finds the cause of the bug."],
}
const AGENT_FAMILIES: Array<[RegExp, StepKind, TextKey]> = [
  [/-test-review$/, 'review', 'Reviews the tests written for this layer.'],
  [/-review$/, 'review', "Reviews this layer's work before the pipeline moves on."],
  [/-test-(?:generation|coverage)$/, 'test', 'Writes the tests for this layer.'],
  [/-implementation$/, 'build', 'Writes the code for this layer.'],
]

/** The one step a session with no steps of its own is drawn as: [title, kind, hint]. */
const TALK: Record<string, [TextKey, StepKind, TextKey]> = {
  vision: ['Shape the vision', 'write', 'Kana and you agree what the product is for and who it serves.'],
  refinement: ['Refine the roadmap', 'check', 'Kana turns roadmap items into Outcomes ready to plan.'],
  koa: ['Koa runs the work', 'handoff', 'Koa moves the Outcomes on and brings you only the decisions.'],
}
export const TALK_STEP_ID = 'talk'

/** A session with no steps of its own, as one step that holds all its messages. */
export function talkSteps(sessionType: string, status: string): KanaSessionSteps | undefined {
  const talk = TALK[sessionType]
  if (!talk) return undefined
  const stepStatus: KanaStepStatus = status === 'completed' ? 'done' : status === 'failed' ? 'failed' : status === 'waiting' || status === 'needs-reopen' ? 'waiting' : status === 'active' ? 'active' : 'open'
  return { currentStepId: TALK_STEP_ID, steps: [{ id: TALK_STEP_ID, title: talk[0], group: talk[0], status: stepStatus }] }
}

/**
 * Kana keeps a session `active` for as long as it is open, not only while she
 * writes. A session's single talk step is therefore read from its newest
 * message: running only while Kana is writing one, waiting while her newest
 * reply asks something unanswered, otherwise open. Never done: Vision and
 * Refinement stay open for as long as they keep feeding new Outcomes.
 */
export function settleTalk(steps: KanaSessionSteps, chat: KanaChat | null): KanaSessionSteps {
  const talk = steps.steps.length === 1 && steps.steps[0]!.id === TALK_STEP_ID ? steps.steps[0]! : undefined
  if (!talk || talk.status !== 'active' || !chat) return steps
  const newest = chat.messages.at(-1)
  const writing = newest?.sender === 'kana' && (newest.status === 'pending' || newest.status === 'streaming')
  if (writing) return steps
  const asks = newest?.sender === 'kana' && /```kana-question/.test(newest.text) && !newest.answeredQuestionBinding
  return { ...steps, steps: [{ ...talk, status: asks ? 'waiting' : 'open' }] }
}

/** The phases an Outcome reaches only by being started from Review. */
export const STARTED_PHASES = new Set(['execution', 'delivery', 'retro', 'completed'])
/** Review's last step, "Ready to start". */
const START_STEP_ID = 'start'

/** Finalizing starts the task and closes the planning in one go; its server call may take minutes. */
const HANDOFF_MS = 5 * 60_000

/**
 * True when this finished Task planning started a task's own session. Kana's
 * server starts one only after the predecessor feedback is saved, the plan
 * reviewed, the toolchain verified and the bundle frozen, so it proves all of
 * the planning's steps, reported or not. A planning closed because another
 * took over started none, and proves nothing.
 */
export function handedOff(session: KanaSession, sessions: readonly KanaSession[]): boolean {
  if (session.sessionType !== 'task-planning' || session.status !== 'completed' || !session.completedAt || !session.outcomeId) return false
  const closed = Date.parse(session.completedAt)
  return sessions.some(other => {
    if (other.sessionType !== 'task-execution' || other.outcomeId !== session.outcomeId || !other.startedAt) return false
    const before = closed - Date.parse(other.startedAt)
    return before >= 0 && before <= HANDOFF_MS
  })
}

/**
 * Kana can complete a session while a step still reads active or waiting (she
 * ended it without marking the last step). A completed session works on no
 * step, so those settle to done and nothing shows "Kana is on this step".
 *
 * Approving execution closes Review at once, with no turn left for Kana to
 * mark "Ready to start". `outcomePhase` proves the start, so that step settles
 * too. A Task planning that `handedOff` its task had finished every step. Any
 * other pending step was never reported and stays open.
 */
export function settleFinished(steps: KanaSessionSteps, sessionStatus: string, outcomePhase?: string, hasHandedOff = false): KanaSessionSteps {
  if (sessionStatus !== 'completed') return steps
  const started = STARTED_PHASES.has(outcomePhase ?? '')
  const settles = (step: KanaStep) => step.status === 'active' || step.status === 'waiting' || (step.status === 'pending' && (hasHandedOff || (started && step.id === START_STEP_ID)))
  if (!steps.steps.some(settles)) return steps
  const { currentStepId: _current, ...rest } = steps
  return { ...rest, steps: steps.steps.map(step => (settles(step) ? { ...step, status: 'done' as const } : step)) }
}

function known(sessionType: string, step: Pick<KanaStep, 'id' | 'title'>): [StepKind, TextKey] | undefined {
  if (step.id === TALK_STEP_ID) {
    const talk = TALK[sessionType]
    return talk ? [talk[1], talk[2]] : undefined
  }
  if (step.id.startsWith('pipeline:')) {
    const agent = step.title.trim().toLowerCase().replaceAll(' ', '-')
    const family = AGENT_FAMILIES.find(([pattern]) => pattern.test(agent))
    return AGENTS[agent] ?? (family ? [family[1], family[2]] : undefined)
  }
  const id = step.id.startsWith('care:') ? step.id.slice('care:'.length) : step.id
  return Object.hasOwn(PRESENTATION, id) ? PRESENTATION[id] : undefined
}

/** One glyph per kind, drawn on every surface (the terminal draws no SVG). */
const GLYPH: Record<StepKind, string> = {
  lookup: '⌕', write: '✎', blueprint: '◫', check: '◈', you: '●', build: '⌘', test: '⚗', review: '❝', pr: '⑂', deploy: '⇡', measure: '▤', handoff: '⚑',
}

/** Kinds share a colour by family, as the web app draws them: finding out, writing, checking, changing code, your turn. */
const FAMILY: Record<StepKind, string> = {
  lookup: 'suggestion', measure: 'suggestion',
  write: 'merged', blueprint: 'merged',
  check: '#1f8577', test: '#1f8577', review: '#1f8577',
  build: '#d05fb5', pr: '#d05fb5', deploy: '#d05fb5',
  you: 'claude', handoff: 'inactive',
}

export type StepLook = { kind: StepKind; glyph: string; color: string; hint?: string }

export function stepLook(sessionType: string, step: Pick<KanaStep, 'id' | 'group' | 'title'>): StepLook {
  const hit = known(sessionType, step)
  const kind: StepKind = hit?.[0] ?? (step.id.startsWith('pipeline:') ? 'build' : /handoff/i.test(step.group) ? 'handoff' : /check|stress/i.test(step.group) ? 'check' : /blueprint/i.test(step.group) ? 'blueprint' : 'write')
  return { kind, glyph: GLYPH[kind], color: FAMILY[kind], ...(hit ? { hint: t(hit[1]) } : {}) }
}

const STATUSES: readonly KanaStepStatus[] = ['pending', 'active', 'waiting', 'open', 'done', 'skipped', 'failed']
const seconds = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : undefined)

/** A session's `sessionSteps` as Kana's list answers it; undefined when it tracks none. */
export function readSessionSteps(raw: unknown): KanaSessionSteps | undefined {
  if (!isRecord(raw)) return undefined
  // Each Outcome round has a stable opaque group ID. Number the rounds
  // before folding earlier steps so the header and progress rail agree.
  const rounds = new Map<string, number>()
  const groupName = (name: string) => {
    if (!name.startsWith('round:')) return name || 'Steps'
    if (!rounds.has(name)) rounds.set(name, rounds.size + 1)
    return t('Outcome round {0}', rounds.get(name)!)
  }
  const steps = list(raw.steps).filter(isRecord).flatMap((step: Json): KanaStep[] => {
    const id = text(step.id)
    if (!id) return []
    const status = STATUSES.includes(step.status as KanaStepStatus) ? (step.status as KanaStepStatus) : 'pending'
    const estimate = seconds(step.estimateSeconds)
    const actual = seconds(step.actualSeconds)
    return [{
      id,
      title: text(step.title) || id,
      group: groupName(text(step.group)),
      status,
      ...(estimate !== undefined ? { estimateSeconds: estimate } : {}),
      ...(actual !== undefined ? { actualSeconds: actual } : {}),
    }]
  })
  if (!steps.length) return undefined
  const current = text(raw.currentStepId)
  return { ...(current && steps.some(step => step.id === current) ? { currentStepId: current } : {}), steps }
}

/** A message's step and where a reply that ran on changes step, as the message read answers them. */
export function readMessageStep(raw: Json): Pick<KanaMessage, 'stepId' | 'stepBreaks'> {
  const stepId = text(raw.sessionStepId)
  if (!stepId) return {}
  const breaks = list(raw.sessionStepBreaks).filter(isRecord).flatMap(item => {
    const id = text(item.stepId)
    const at = item.at
    return id && typeof at === 'number' && Number.isInteger(at) && at >= 0 ? [{ stepId: id, at }] : []
  })
  return { stepId, ...(breaks.length ? { stepBreaks: breaks.sort((a, b) => a.at - b.at) } : {}) }
}

/** `4m`, `1h 5m`, as the web app writes a step's time. */
export function duration(total: number): string {
  if (total < 60) return t('{0}s', total)
  const minutes = Math.round(total / 60)
  if (minutes < 60) return t('{0}m', minutes)
  const rest = minutes % 60
  const hours = Math.floor(minutes / 60)
  return rest ? t('{0}h {1}m', hours, rest) : t('{0}h', hours)
}

/** What a step row says of its time: spent, spent of the estimate while it runs, or the estimate ahead. */
export function stepTime(step: KanaStep): string {
  const { actualSeconds: actual, estimateSeconds: estimate } = step
  if (step.status === 'active' || step.status === 'waiting')
    return actual !== undefined && estimate !== undefined ? t('{0} of ~{1}', duration(actual), duration(estimate)) : actual !== undefined ? duration(actual) : estimate !== undefined ? t('~{0}', duration(estimate)) : ''
  if (step.status === 'done' || step.status === 'failed') return actual !== undefined ? duration(actual) : ''
  if (step.status === 'pending') return estimate !== undefined ? t('~{0}', duration(estimate)) : ''
  return ''
}

/** The whole session's time so far: every step's time spent, added up. Empty when no step reports any. */
export function sessionTime(steps: readonly KanaStep[]): string {
  const spent = steps.filter(step => step.actualSeconds !== undefined)
  return spent.length ? duration(spent.reduce((sum, step) => sum + step.actualSeconds!, 0)) : ''
}

/**
 * Two clocks for a session: how long Kana spent writing her replies, each from
 * its start to its finish (one still streaming counts to `now`), and how long
 * since the session started. Waiting on the person or on outside work is in
 * the second and not the first. Kana's time ends in `+` when older messages
 * were not read, as it is then only a floor. A finished session's clock stops
 * at `completedAt`: counting on to the read made a Planning that ended hours
 * ago read as still running. The reply that closed it can run on past that, and
 * then ends the clock, so Kana's time is never more than the whole.
 */
export function sessionClocks(startedAt: string | undefined, completedAt: string | undefined, chat: Pick<KanaChat, 'messages' | 'hasEarlier'> | null, now: number): { working?: string; total?: string } {
  const at = (value: string | undefined) => (value ? Date.parse(value) : NaN)
  const replied = (chat?.messages ?? []).map(message => (message.sender === 'kana' ? at(message.completedAt) : NaN)).filter(Number.isFinite)
  const ended = Math.max(at(completedAt), ...replied)
  const stop = Number.isFinite(ended) ? Math.min(ended, now) : now
  const spans = (chat?.messages ?? []).filter(message => message.sender === 'kana').flatMap(message => {
    const start = at(message.createdAt)
    const end = message.status === 'streaming' ? stop : at(message.completedAt)
    return Number.isFinite(start) && Number.isFinite(end) && end >= start ? [end - start] : []
  })
  const begun = at(startedAt)
  return {
    ...(spans.length ? { working: `${duration(Math.round(spans.reduce((sum, ms) => sum + ms, 0) / 1000))}${chat?.hasEarlier ? '+' : ''}` } : {}),
    ...(Number.isFinite(begun) && stop >= begun ? { total: duration(Math.round((stop - begun) / 1000)) } : {}),
  }
}

/** Shorter silences are ordinary: Kana pauses between sentences and quick tools. */
const QUIET_MS = 60_000

/**
 * How long the reply Kana is writing has run, and how long since its text last
 * changed, both as of the last read. Each is empty under a minute.
 */
export function replyClocks(chat: Pick<KanaChat, 'messages' | 'readAt'> | null): { working?: string; quiet?: string } {
  const message = chat?.messages.slice().reverse().find(item => item.sender === 'kana' && (item.status === 'streaming' || item.status === 'pending'))
  if (!chat || !message) return {}
  const since = (from: number | undefined) => {
    const ms = from === undefined ? NaN : chat.readAt - from
    return ms >= QUIET_MS ? duration(Math.floor(ms / 1000)) : undefined
  }
  const working = since(Date.parse(message.createdAt))
  const quiet = since(message.textAt)
  return { ...(working ? { working } : {}), ...(quiet ? { quiet } : {}) }
}

/** The colour of that mark: done green, under way blue, waiting on you in Claude's colour. */
export const STATUS_COLOR: Record<KanaStepStatus, string | undefined> = { pending: undefined, active: 'suggestion', waiting: 'claude', open: undefined, done: 'success', skipped: undefined, failed: 'error' }

/** The mark beside a step's time: how it stands, at a glance. */
export const STATUS_MARK: Record<KanaStepStatus, string> = { pending: '○', active: '◐', waiting: '◉', open: '◌', done: '✓', skipped: '–', failed: '✕' }
export const STATUS_WORD: Record<KanaStepStatus, TextKey> = { pending: 'Upcoming', active: 'Working now', waiting: 'Waiting', open: 'Open', done: 'Done', skipped: 'Skipped', failed: 'Failed' }
/** The same word in the pane's language. Open the state and Open the button are one word in English only. */
export const statusWord = (status: KanaStepStatus) => t(status === 'open' ? 'Open~status' : STATUS_WORD[status])

/** The step Kana is on: the one it reported, else the first that is under way or waits. */
export function currentStep(steps: KanaSessionSteps): KanaStep | undefined {
  return steps.steps.find(step => step.id === steps.currentStepId) ?? steps.steps.find(step => step.status === 'active' || step.status === 'waiting')
}

const SETTLED = new Set<KanaStepStatus>(['done', 'skipped', 'failed'])
/** One settled step folds to a row of its own height, which hides a step and saves nothing. */
const SMALLEST_FOLD = 2

export type StepGroup = { name: string; steps: KanaStep[] }
export type StepsView = {
  /** Earlier finished steps folded into one row; 0 when none are. */
  folded: number
  groups: StepGroup[]
  current?: KanaStep
  done: number
  total: number
  /** Every step is settled: the session is over and nothing folds. */
  isOver: boolean
}

/**
 * The steps as the pane lists them. While the session runs, the unbroken run
 * of settled steps before the current one folds into one row (#6049 in the
 * web app), unless the person opened it, or a step in it holds the newest
 * message or what Kana asks: neither is ever hidden.
 */
export function stepsView(steps: KanaSessionSteps, opts: { showEarlier: boolean; newestStepId?: string; asksStepId?: string }): StepsView {
  const all = steps.steps
  const current = currentStep(steps)
  const at = current ? all.indexOf(current) : -1
  const isOver = all.every(step => SETTLED.has(step.status))
  let folded = 0
  if (!opts.showEarlier && !isOver && at > 0) {
    while (folded < at && SETTLED.has(all[folded]!.status) && all[folded]!.id !== opts.newestStepId && all[folded]!.id !== opts.asksStepId) folded += 1
    if (folded < SMALLEST_FOLD) folded = 0
  }
  const groups: StepGroup[] = []
  for (const step of all.slice(folded)) {
    const last = groups.at(-1)
    if (last && last.name === step.group) last.steps.push(step)
    else groups.push({ name: step.group, steps: [step] })
  }
  return {
    folded,
    groups,
    ...(current ? { current } : {}),
    done: all.filter(step => step.status === 'done' || step.status === 'skipped').length,
    total: all.length,
    isOver,
  }
}

/** Code, links and addresses, where a dot before a capital is not a sentence end. */
const VERBATIM = /```[\s\S]*?(?:```|$)|`[^`\n]*`|\]\([^)\n]*\)|https?:\/\/\S+/g
/** A lower-case word or a closing mark, its full stop, then a capital with no space between. */
const GLUED = /(\b[a-z0-9][a-z0-9'’-]*[)*_"”]*|[)`"”])([.!?])(?=(?:\*\*)?[A-Z][A-Za-z0-9'’-]*[\s,])/g

/**
 * Kana's updates arrive joined with nothing between them ("its plan.Reviewer
 * choices"), so a long turn read as one wall of words. Each update starts its
 * own paragraph. A name that keeps its dot ("Node.js", "System.Console") and
 * anything in code or a link stay whole; an update that ends on a capitalised
 * name stays joined, as it reads the same as such a name.
 */
export function partUpdates(text: string): string {
  const kept: [number, number][] = [...text.matchAll(VERBATIM)].map(match => [match.index, match.index + match[0].length])
  return text.replace(GLUED, (whole, _word: string, _stop: string, at: number) => {
    const end = at + whole.length
    return kept.some(([from, to]) => end > from && end <= to) ? whole : `${whole}\n\n`
  })
}

/** One stretch of a message's words that belongs to a step. */
export type StepWords = { messageId: string; sender: KanaMessage['sender']; senderName: string; createdAt: string; text: string; /** Kana still writes it. */ isWriting?: true }

const isWriting = (message: KanaMessage) => message.sender === 'kana' && (message.status === 'streaming' || message.status === 'pending')

/**
 * What was said in each step: a message under the step it was written in, a
 * reply that ran on into later steps cut at each break so each part sits
 * under its own step. A message with no step recorded is left to the chat.
 */
export function wordsByStep(chat: KanaChat | null): Map<string, StepWords[]> {
  const byStep = new Map<string, StepWords[]>()
  const add = (stepId: string, message: KanaMessage, words: string, isLast = false) => {
    const trimmed = words.trim()
    if (!trimmed) return
    byStep.set(stepId, [...(byStep.get(stepId) ?? []), { messageId: message.id, sender: message.sender, senderName: message.senderName, createdAt: message.createdAt, text: message.sender === 'kana' ? partUpdates(trimmed) : trimmed, ...(isLast && isWriting(message) ? { isWriting: true as const } : {}) }])
  }
  for (const message of chat?.messages ?? []) {
    if (!message.stepId) continue
    const breaks = (message.stepBreaks ?? []).filter(item => item.at <= message.text.length)
    let from = 0
    let stepId = message.stepId
    for (const item of breaks) {
      add(stepId, message, message.text.slice(from, item.at))
      from = item.at
      stepId = item.stepId
    }
    add(stepId, message, message.text.slice(from), true)
  }
  return byStep
}

/**
 * What Kana said in messages that carry no step, oldest first: a session from
 * before Kana marked steps on its messages. The pane shows these under the
 * step it opens, saying they aren't linked, rather than hiding them.
 */
export function looseWords(chat: KanaChat | null): StepWords[] {
  return allWords(chat, message => !message.stepId)
}

/** Whole messages as they are shown, step or no step. */
export function allWords(chat: KanaChat | null, isWanted: (message: KanaMessage) => boolean = () => true): StepWords[] {
  return (chat?.messages ?? [])
    .filter(message => isWanted(message) && message.text.trim())
    .map(message => ({ messageId: message.id, sender: message.sender, senderName: message.senderName, createdAt: message.createdAt, text: message.sender === 'kana' ? partUpdates(message.text.trim()) : message.text.trim(), ...(isWriting(message) ? { isWriting: true as const } : {}) }))
}

/** The step of the session's newest message: kept in view, never folded away. */
export function newestStepId(chat: KanaChat | null): string | undefined {
  const last = [...(chat?.messages ?? [])].reverse().find(message => message.stepId)
  if (!last) return undefined
  return last.stepBreaks?.at(-1)?.stepId ?? last.stepId
}

/**
 * The steps as they stand while Kana writes a reply. She saves her plan's
 * progress in batches, so it can still have an earlier step running while her
 * words come from a later one. The step she writes in is the one she works on; any other running
 * step reads open. A step she already settled keeps its status.
 *
 * With no reply under way she is at work on none of them: a step she left
 * running, to wait on a merge or an approval, reads open.
 */
export function followReply(steps: KanaSessionSteps, chat: KanaChat | null, replying: boolean): KanaSessionSteps {
  const newest = [...(chat?.messages ?? [])].sort((x, y) => x.createdAt.localeCompare(y.createdAt)).at(-1)
  if (!replying && chat) {
    const on = currentStep(steps)
    return { ...steps, ...(on ? { currentStepId: on.id } : {}), steps: steps.steps.map(step => (step.status === 'active' ? { ...step, status: 'open' as const } : step)) }
  }
  if (newest?.sender !== 'kana' || !newest.stepId) return steps
  const at = steps.steps.find(step => step.id === (newest.stepBreaks?.at(-1)?.stepId ?? newest.stepId))
  if (!at || SETTLED.has(at.status)) return steps
  return {
    ...steps,
    currentStepId: at.id,
    steps: steps.steps.map(step =>
      step.id === at.id ? { ...step, status: 'active' as const } : step.status === 'active' ? { ...step, status: 'open' as const } : step),
  }
}

/** The step that holds the end of a message: where the question it asks belongs. */
export function stepOfMessage(steps: KanaSessionSteps, chat: KanaChat | null, messageId: string | undefined): KanaStep | undefined {
  const message = messageId ? chat?.messages.find(item => item.id === messageId) : undefined
  const id = message?.stepBreaks?.at(-1)?.stepId ?? message?.stepId
  return id ? steps.steps.find(step => step.id === id) : undefined
}

/** The step a message with no step shows under: the one Kana is on, else that of her newest linked message, else the first. */
export const looseStep = (steps: KanaSessionSteps, chat: KanaChat | null): KanaStep | undefined =>
  currentStep(steps) ?? steps.steps.find(step => step.id === newestStepId(chat)) ?? steps.steps[0]

/**
 * The steps the person opened or folded themselves, as kept: "+id" or "-id",
 * the newest choice last. A bare id only turned a step from its default, so
 * one they had opened folded shut, with Kana's question inside, once Kana
 * moved on to it.
 */
export const chooseOpen = (choices: string[], id: string, open: boolean): string[] =>
  [...choices.filter(item => item.slice(1) !== id), `${open ? '+' : '-'}${id}`].slice(-24)
export const chosenOpen = (choices: string[], id: string): boolean | undefined =>
  choices.includes(`+${id}`) ? true : choices.includes(`-${id}`) ? false : undefined

/** The session's steps as text: what a surface with no pane and the model read. */
export function stepsText(sessionTitle: string, steps: KanaSessionSteps): string {
  const view = stepsView(steps, { showEarlier: true })
  const lines = [`${sessionTitle} · ${view.done} of ${view.total} steps done${view.current ? ` · now: ${view.current.title} (${STATUS_WORD[view.current.status].toLowerCase()})` : ''}`]
  for (const group of view.groups) {
    lines.push(group.name)
    for (const step of group.steps) lines.push(`  ${STATUS_MARK[step.status]} ${step.title}${stepTime(step) ? ` · ${stepTime(step)}` : ''}`)
  }
  return lines.join('\n')
}

/** One segment of the rail across the top of a session: a group of its steps. */
export type RailGroup = { name: string; done: number; total: number; state: 'done' | 'current' | 'waiting' | 'upcoming' }

/** The session's groups in order, each with how far it got, for the rail. */
export function groupRail(steps: KanaSessionSteps): RailGroup[] {
  const now = currentStep(steps)
  const order: RailGroup[] = []
  for (const step of steps.steps) {
    let group = order.find(item => item.name === step.group)
    if (!group) {
      group = { name: step.group, done: 0, total: 0, state: 'upcoming' }
      order.push(group)
    }
    group.total += 1
    if (step.status === 'done' || step.status === 'skipped') group.done += 1
    if (now && step.id === now.id) group.state = now.status === 'waiting' ? 'waiting' : 'current'
  }
  for (const group of order) if (group.state === 'upcoming' && group.total > 0 && group.done === group.total) group.state = 'done'
  return order
}

/** True when Kana has marked no step at all: every one still upcoming. */
export const noProgress = (steps: KanaSessionSteps): boolean => steps.steps.length > 0 && steps.steps.every(step => step.status === 'pending')

/** Asks, 100 ms apart, before a refused scroll is given up: past any redraw that will come. */
const SCROLL_TRIES = 20

/**
 * Asks for a scroll until the pane takes it. The desktop refuses one to a row
 * it has not drawn yet, which is what a press that also changes the screen asks.
 */
export async function reveal(scroll: () => Promise<{ deny?: string }>, wait: () => Promise<unknown>): Promise<void> {
  for (let tries = 1; (await scroll()).deny && tries < SCROLL_TRIES; tries += 1) await wait()
}
