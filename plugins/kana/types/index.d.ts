// The Kana mod's state contract: every value its pane, band and status line
// draw from, read through `$.state` and kept across hot reloads. Values that
// hold Kana data carry a shape tag (`Shaped<T>`), so a mod update whose idea
// of a value changed reads an older value as absent instead of misdrawing it.

/**
 * Which part of the Kana flow the pane shows. `review` is the Overview (where
 * the Outcome stands and everything that waits on the person, decisions
 * included), the screen a session opens on; `blueprints` lists the
 * Blueprints and `blueprint` shows the one open; `home`, `workspaces` and
 * `sessions` are where Switch leads. `steps` is a session's own steps (a
 * Planning session first): what Kana is doing, what it did and said in each
 * step, and the step that waits on the person.
 */
export type KanaScreen = 'home' | 'workspaces' | 'sessions' | 'steps' | 'review' | 'blueprints' | 'blueprint'

/** A Kanaeru Workspace (a conversation) as the picker lists it. */
export type KanaWorkspace = {
  conversationId: string
  title: string
  lastActivityAt: string
}

export type InboxCard = { conversationId: string; kanaSessionId: string; questionId: string; question: string; session: string }
export type KanaWorkspaces = {
  inbox?: { cards: InboxCard[]; checked: number; shown: number; more: boolean }
  token?: string
  items: KanaWorkspace[]
  total: number
  hasMore: boolean
  readAt: number
}

export type KanaStepStatus = 'pending' | 'active' | 'waiting' | 'open' | 'done' | 'skipped' | 'failed'

/** One step of a lifecycle session, as Kana recorded it (client-core/session-steps). */
export type KanaStep = {
  id: string
  title: string
  group: string
  status: KanaStepStatus
  estimateSeconds?: number
  actualSeconds?: number
}

/** A session's steps and the one Kana is on. */
export type KanaSessionSteps = { currentStepId?: string; steps: KanaStep[] }

/** One lifecycle session of a Workspace (vision, planning, review, execution...). */
export type KanaTarget = { effort?: string; contextPercent?: number; machineId: string; runtimeType: string; model?: string }
export type KanaChoice = KanaTarget & { name: string; models: string[] }
export type SourceKind = { connectorId?: string; connectorType: string; itemType: string; label: string; live: boolean }
export type SourceItem = { connectorId?: string; connectorType: string; itemType: string; url: string; title?: string; externalId?: string; providerAccountId?: string; contextMode: 'snapshot' | 'live' }
export type SourceMenu = {
  id: string
  session?: { conversationId: string; kanaSessionId: string }
  draft?: string
  unavailable?: string[]
  choices: SourceKind[]
  existing: string[]
  selected?: SourceKind
  items: SourceItem[]
  query: string
  cursor?: string
  candidate?: SourceItem
}
export type KanaComposer = ({ unavailable?: string[]; reselect?: boolean } & (
  | { kind: 'new'; titleKey?: string; goalKey?: string; submittedLocale?: string; sources: SourceItem[]; id: string; choices: KanaChoice[]; title: string; goal: string; choice?: number; model?: string }
  | { kind: 'switch'; conversationId: string; kanaSessionId: string; sessionType: string; current: KanaTarget; choices: KanaChoice[]; switchStatus: 'ready' | 'server' | 'connection' | 'unsupported'
      id: string; canMove: boolean; checking?: boolean; next?: KanaChoice
      handoff?: { sourceRuntimeId: string | null; summary: string; degraded: boolean; accepted?: boolean } }))

export type KanaSession = {
  taskId?: string
  taskSlug?: string
  taskLabel?: string
  runtime?: KanaTarget
  id: string
  title: string
  sessionType: string
  status: string
  outcomeId?: string
  outcomeName?: string
  /** The kind of session a Koa took over from: `vision`, `refinement`, or one in an Outcome. */
  sourceSessionType?: string
  /** Present once Kana tracks this session's steps. */
  steps?: KanaSessionSteps
  /** When the session started, ISO 8601. Absent in a list kept before it was read. */
  startedAt?: string
  /** When the session finished, ISO 8601. Absent while it runs. */
  completedAt?: string
}

export type LayerTab = 'outcome' | 'questions' | 'tasks'
export type LayerScope = { conversationId: string; kanaSessionId: string; outcomeId: string; server: string }
export type Journey = {
  id: string; taskId: string; title: string; state: string; actors: string[]
  requirements: string[]; promises: string[]; screens: string[]; scenarios: string[]
  flow: { id: string; actor: string; text: string }[]; parts: { blueprint: string; total: number }[]; holds: { kind: string; text?: string; blueprints?: string[] }[]; feedback: string; changed: boolean
}
export type ReviewTask = { id: string; title: string; summary: string; inReview?: boolean; listReviewed?: boolean; listReviewReady: boolean; journeys: Journey[] }
export type ReviewQuestion = { id: string; text: string; answer: string; pending: boolean; context: string }
export type ScreenCaption = { id: string; title: string; summary: string; scenarioIds?: string[] }
export type Preview = { rows?: SketchRow[]; lines: string[]; shot?: string; width?: number; height?: number }
export type LayerBlueprint = Pick<KanaBlueprintRow, 'artifactId' | 'artifactType' | 'version'> & { total: number }
export type Layers = LayerScope & {
  inlinePicture?: {
    section: string; artifactId: string; version: number; request: number
    loading?: boolean; picture?: KanaPicture; live?: KanaLive
    drawing?: KanaDrawing; group?: number; zoom?: number; original?: boolean
  }
  blueprints?: LayerBlueprint[]
  snapshot: string; title: string; statement: string; why: string
  promises: { id: string; text: string; journeyIds: string[] }[]; rules: string[]; tasks: ReviewTask[]; questions: ReviewQuestion[]
  tab: LayerTab; taskId: string; journeyId: string; page: number
  scenarios?: { id: string; text: string; flowPointId: string; shownBy: string }[]; previews: Record<string, Preview>
  gallery?: string; captions?: ScreenCaption[]
  flags: string[]; screen: number; stale?: boolean; recorded?: boolean; canDecide?: boolean
}

export type KanaSessions = {
  conversationId: string
  items: KanaSession[]
  /** The workspace's Outcomes from its overview, those with no session yet included. Absent in a list kept before it was read. */
  outcomes?: KanaOverviewOutcome[]
  readAt: number
}

/** A task as the workspace overview names it, before its journeys are read. */
export type KanaOutcomeTask = { taskId: string; name: string; status: string }

/** An Outcome as the workspace overview names it: its tasks and Blueprints come with it. */
export type KanaOverviewOutcome = {
  outcomeId: string
  name: string
  phase: string
  tasks: KanaOutcomeTask[]
  blueprints: KanaBlueprintRow[]
  /** How many of Kana's questions (Understanding Gaps) on this Outcome are open. */
  openGaps: number
}

/** One of Kana's open questions on an Outcome (an Understanding Gap), with her suggested answers. */
export type KanaGap = {
  gapId: string
  outcomeId: string
  question: string
  /** Why Kana asks, as she wrote it. */
  description: string
  /** What the answer changes. */
  context: string
  /** Kana's suggested answers, the `Recommended — ` lead taken off and kept as `isRecommended`. */
  suggestions: { text: string; isRecommended: boolean }[]
  /** `client`: answerable from the pane. Anything else is answered in Kana's chat. */
  answerRoute: string
}

/** The open questions of each Outcome of a workspace, by Outcome id. */
export type KanaGaps = { conversationId: string; byOutcome: Record<string, KanaGap[]>; readAt: number }

/** One journey of a task: what it checks, and the Blueprint types it draws on. */
export type KanaJourney = {
  label: string
  /** Its acceptance criteria (scenarios), the `[J<n>-S<m>]` tag and `@visual` marks taken off. */
  criteria: string[]
  /** Blueprint types (`user-journey`, `ux-mockup`) the journey's specs and feeds name. */
  blueprintTypes: string[]
}

/** A task's journeys, read when the person opens the task in the Outcome tree. */
export type KanaTaskJourneys = {
  outcomeId: string
  taskId: string
  label: string
  journeys: KanaJourney[]
  /** Acceptance criteria tagged with no journey. */
  criteria: string[]
  readAt: number
}

/** What the pane follows. Ids are resolved by name in the pane, never typed. */
export type KanaSelection = {
  conversationId: string
  workspaceTitle: string
  kanaSessionId?: string
  sessionTitle?: string
  sessionType?: string
  outcomeId?: string
  outcomeName?: string
}

export type KanaMessage = {
  id: string
  sender: 'kana' | 'person'
  senderName: string
  text: string
  status: string
  createdAt: string
  /** When the reply finished, ISO 8601. Absent while it streams. */
  completedAt?: string
  /** While Kana writes: when this pane last saw the text change. The server sends no such time. */
  textAt?: number
  /** Present once this reply's question round was answered. */
  answeredQuestionBinding?: string
  /** The session step this message was written in. */
  stepId?: string
  /** Where a reply that ran on into later steps changes step: its text from `at` belongs to `stepId`. */
  stepBreaks?: { stepId: string; at: number }[]
}

export type KanaChat = {
  conversationId: string
  kanaSessionId: string
  messages: KanaMessage[]
  /** The steps Kana reports with this session's messages, once it tracks them. */
  steps?: KanaSessionSteps
  /** True when Kana holds older messages than these: a sum over them is a floor. */
  hasEarlier?: boolean
  /** With `hasEarlier`: the cursor that reads the page before these. */
  earlierCursor?: string
  readAt: number
}

/** A message the pane sent and the reply it follows. */
export type KanaTurn = {
  conversationId: string
  kanaSessionId: string
  messageId?: string
  status: string
  text: string
  /** A refused send or unreadable reply no longer holds the composer. */
  error?: string
  previousReplyId?: string
  /** Local preview until this session returns the sent message. */
  outgoing?: { words: string; afterId?: string }
  /** Which send or answer made this turn, so only that call may clear it. */
  claim?: string
  /** When that call claimed the turn. */
  claimedAt?: number
}

export type KanaQuestionOption = { id: string; label: string; description: string }

export type KanaQuestion = {
  id: string
  question: string
  header: string
  multiSelect: boolean
  options: KanaQuestionOption[]
}

/** Kana's prepared question round for one saved reply. */
export type KanaRound = {
  conversationId: string
  kanaSessionId: string
  messageId: string
  binding: string
  questions: KanaQuestion[]
}

/**
 * The person's answer to a round while they write it: the options picked and
 * the words typed, each by question id, and the question on screen (`at`, its
 * index in the round).
 */
export type KanaPicks = {
  binding: string
  picks: Record<string, string[]>
  notes: Record<string, string>
  at: number
  /** The words each answer field opened with: the saved notes when its question was last shown. Never redrawn while the person types. */
  seed: Record<string, string>
  /** Remount the last field after Enter. Older drafts start at zero. */
  saves?: number
}

export type KanaHumanActionKind =
  | 'accept-roadmap-item'
  | 'confirm-chore-scope'
  | 'review-task-breakdown'
  | 'review-task-journeys'
  | 'approve-execution'
  | 'sign-off-local-delivery'
  | 'start-retro'

/** One human gate, with exactly the fields the MCP App card sends back. */
export type KanaHumanAction = {
  confirmUrl?: string
  action: KanaHumanActionKind
  outcomeId: string
  targetId: string
  title: string
  description: string
  buttonLabel: string
  expectedState: string
  displayedReviewDigest?: string
  expectedPolicyVersion?: number
  acceptedChoice?: string
  status: 'pending' | 'blocked'
  disabled: boolean
  disabledReason?: string
  /** What the person reviews before pressing, as lines of Markdown. */
  review: string
}

export type KanaBlueprintRow = {
  artifactId: string
  artifactType: string
  title: string
  version: number
  status: string
  phase?: string
}

/** An Outcome can have Blueprints before a reply supplies its message-bound decisions. */
export type KanaReview = {
  conversationId: string
  kanaSessionId: string
  messageId?: string
  outcomeId?: string
  outcomeName?: string
  phase?: string
  actions: KanaHumanAction[]
  blueprints: KanaBlueprintRow[]
  partialBlueprints?: boolean
  partialDecisions?: boolean
  gates: string[]
  quizRequired: boolean
  readAt: number
}

/** Something seen on a screen: `x` is where it starts across the content, 0 to 1. */
export type SketchPart = {
  kind: 'text' | 'button' | 'field' | 'check' | 'choice'
  text: string
  x: number
  isStrong: boolean
  isCentered?: boolean
  /** The control's number in this look at the screen; absent for words. */
  ref?: number
  label?: string
  options?: string[]
  isOn?: boolean
  /** The control takes no press now. */
  isOff?: boolean
  /** The text was typed by the person, so it is theirs and never translated. */
  isTyped?: boolean
  /** The field takes several lines. */
  isLong?: boolean
  /** One of the prototype's own controls, no part of the design. */
  isExtra?: boolean
}
/** What stands side by side on a screen; `isApart` when space parts it from the row above. */
export type SketchRow = { parts: SketchPart[]; isApart: boolean }
/** One screen as it stands in the browser: what it says and where, its own words, and its picture where the surface draws one. */
export type KanaLive = {
  rows: SketchRow[]
  extras: SketchPart[]
  words: string[]
  /** A `data:` address, '' where none was made. */
  shot: string
  width?: number
  height: number
  /** Names the words the picture was taken in; '' for the screen's own. */
  wordsIn: string
}
/** The mockup's screens opened so far, by screen id. */
export type KanaScreens = { artifactId: string; version: number; live: Record<string, KanaLive>; note: string }

export type KanaPicture = { svg: string; width: number; height: number }

export type DrawnLink = { why: string; to: string; change: string }
export type DrawnCard = {
  /** Kana's own short name for it (`J1-S1`), '' when it has none. */
  tag: string
  title: string
  kind: string
  change: string
  note: string
  rows: string[]
  /** Rows left out of `rows`. */
  moreRows: number
  /** What leaves this card for another than the next one; `to` is '' for the card itself. */
  links: DrawnLink[]
  /** The words on the arrow into the card below; absent where no arrow leads there. */
  arrow?: string[]
  /** The words on the arrow in from the start mark above it. */
  start?: string[]
  /** The card can be the last: an end mark is drawn on it. */
  isEnd: boolean
  inner: DrawnCard[]
}
/** One part of the Blueprint, shown at a time. `flow` runs downwards with arrows; `map` stands side by side where there is room. */
export type DrawnGroup = {
  title: string
  layout: 'flow' | 'map' | 'screen'
  cards: DrawnCard[]
  /** The words on the arrow into the group after this one. */
  arrow?: string
  /** The Kana screen this group shows, for its picture. */
  screenId?: string
  regions?: { title: string; change: string; x: number; y: number; w: number; h: number }[]
}
export type KanaDrawing = {
  groups: DrawnGroup[]
  /** Everything is new, so no card says so. */
  isAllNew: boolean
}

/** One opened Blueprint revision, as displayed for review. */
export type KanaBlueprint = {
  layerReturn?: { key: string; snapshot: string; taskId: string; journeyId: string }
  confirmUrl?: string
  outcomeId: string
  artifactId: string
  artifactType: string
  title: string
  version: number
  status: string
  phase: string
  /** The readable review, Markdown. */
  markdown: string
  /** A read-only fallback when the complete revision did not fit. */
  summary?: true
  /** The server's digest of exactly this snapshot, sent with an approval. */
  digest?: string
  terminalImage?: KanaLive
  picture?: KanaPicture
  pictureNote?: string
  /** The Blueprint as cards and arrows the pane draws itself. */
  drawing?: KanaDrawing
}

export type KanaTask = { name: string; status: string; phase: string }

export type KanaDelivery = {
  outcomeId: string
  name: string
  phase: string
  tasks: KanaTask[]
  totalTasks: number
  readAt: number
}

// Keep plain notices compatible with sessions opened before the update.
export type KanaNotice = string | { key: string; text: string }

declare module 'claude-code' {
  interface PluginState {
    kana: {
      theme: string
      screen: KanaScreen
      server: string
      connection: string
      actionNotice: KanaNotice
      busy: string
      /** What the connection says about app-only human decisions. */
      capability: string
      sources: Shaped<SourceMenu | null>
      composer: Shaped<KanaComposer | null>
      drafts: Record<string, string>
      seen: Record<string, string>
      workspaceFilter: string
      /** The page shown of the open Blueprint section's text. */
      blueprintPage: number
      /** Which section of the open Blueprint's text is open; -1 while all are closed. */
      blueprintSection: number
      /** Which part of the open Blueprint's drawing is shown. */
      blueprintGroup: number
      /** The drawing's cards are open under Kana's own picture. */
      showsCards: boolean
      zoom: number
      screens: Shaped<KanaScreens | null>
      /** Long messages the person opened in full, by message id. */
      expanded: string[]
      /** How many messages above the newest three each thread shows: a step id, `loose-<step id>` or `overview`. */
      olderShown: Record<string, number>
      /** The screen an open Blueprint came from, so its Back returns there. */
      blueprintFrom: KanaScreen
      /** The session steps the person opened (`+<step id>`) or folded (`-<step id>`) themselves; the rest follow Kana. */
      openSteps: string[]
      /** Earlier finished steps are shown in full, not folded into one row. */
      showEarlierSteps: boolean
      /** Kana's words are shown as she wrote them, not translated. */
      showsOriginal: boolean
      /** Changes as translations land, so the pane draws them. */
      translated: { count: number; isWorking: boolean }
      /** The Outcome tree's open nodes: `o-<outcome id>`, `t-<task id>`, `j-<task id>-<index>`, `b-<outcome id>`, `q-<outcome id>` (its questions). */
      openTree: string[]
      layers: Shaped<Layers | null>
      /** The language what is held was read in; '' before the first start. */
      wordsIn: string
      /** Presses on their way to Kana, by key: each is sent once and drawn as sending. */
      sending: string[]
      selection: Shaped<KanaSelection | null>
      workspaces: Shaped<KanaWorkspaces | null>
      sessions: Shaped<KanaSessions | null>
      chat: Shaped<KanaChat | null>
      turn: Shaped<KanaTurn | null>
      round: Shaped<KanaRound | null>
      picks: Shaped<KanaPicks | null>
      review: Shaped<KanaReview | null>
      blueprint: Shaped<KanaBlueprint | null>
      delivery: Shaped<KanaDelivery | null>
      /** Each opened task's journeys, by task id. */
      taskJourneys: Shaped<Record<string, KanaTaskJourneys> | null>
      /** Kana's open questions (Understanding Gaps) of the workspace's Outcomes. */
      gaps: Shaped<KanaGaps | null>
    }
  }
}
