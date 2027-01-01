import { terminalDiagram } from './terminal-picture'
import { layerView } from './layer-view'
import { decideJourney } from './journey-decision'
import { layerBlueprints, sameSession, sameLayer, taskOf, type LayerMove } from './layers'
import { atom, read, update } from 'claude-code'
import type { ElementTable, EngineInterface, Register } from 'claude-code'

import type {
  SourceMenu,
  KanaBlueprint,
  KanaBlueprintRow,
  KanaChat,
  KanaComposer,
  KanaTarget,
  KanaDelivery,
  KanaGap,
  KanaHumanAction,
  KanaOverviewOutcome,
  KanaPicks,
  KanaReview,
  KanaRound,
  KanaScreen,
  KanaScreens,
  KanaSession,
  KanaStep,
  KanaTurn,
  KanaTaskJourneys,
} from '../types'
import { busyMachineHint, isInFlight, pendingMessage } from './kana'
import * as K from './client'
import type { Port } from './client'
import {
  STATUS_COLOR,
  STATUS_MARK,
  statusWord,
  groupRail,
  hasStepScreen,
  TALK_STEP_ID,
  noProgress,
  sessionInView,
  chooseOpen,
  chosenOpen,
  currentStep,
  followReply,
  looseStep,
  reveal,
  newestStepId,
  stepOfMessage,
  stepLook,
  stepTime,
  stepsView,
  wordsByStep,
  settleFinished,
  handedOff,
  settleTalk,
  allWords,
  looseWords,
  sessionTime,
  replyClocks,
  sessionClocks,
} from './steps'
import { cardsFirst, diagramView, drawingView, zoomControls } from './drawing'
import { liveScreens } from './live'
import { BROWSERS, browserArgs } from './screens'
import { isTheme, palette, borderOnAnyGround, codeOnAnyGround, onAnyGround } from './ground'
import { BACK_TO_JAPANESE, chosenLanguage, decisionTitle, setLanguage, t, tr } from './text'
import { apart, hasWanted, inOneLanguage, isTranslated, sayHeading, restoreTranslations, say, sayMarkdown, showOriginal, textKey, translateWanted } from './translate'
import type { RailGroup, StepWords } from './steps'
import {
  HUMAN_ONLY_TOOLS,
  artifactTypeLabel,
  blueprintSections,
  blueprintsOfType,
  blueprintSummary,
  canApproveBlueprint,
  canDecide,
  claudeChatLink,
  deliveryProgress,
  gateLabel,
  isHumanOnlyToolName,
  isQuestionAnswered,
  messagePreview,
  questionSource, latestReply,
  matchWorkspaces,
  pages,
  PHASES,
  phaseLabel,
  phaseRail,
  tabsBeside,
  workspaceMap,
  statusLine,
  statusPill,
  taskGroups,
  TERMINAL,
  text,
  waitingOnYou,
  readableReply,
} from './kana'

// Every value the pane draws from, kept in `$.state` so a hot reload keeps
// it. Bump a shape tag when that value's fields change.
const screenAtom = atom({ plugin: 'kana', key: 'screen' } as const, 'home')
// The screen an open Blueprint came from, so Back returns there.
const blueprintFromAtom = atom({ plugin: 'kana', key: 'blueprintFrom' } as const, 'sessions')
const connectionAtom = atom({ plugin: 'kana', key: 'connection' } as const, '')
const serverAtom = atom({ plugin: 'kana', key: 'server' } as const, '')
const themeAtom = atom({ plugin: 'kana', key: 'theme' } as const, 'default')
const noticeAtom = atom({ plugin: 'kana', key: 'actionNotice' } as const, '')
const busyAtom = atom({ plugin: 'kana', key: 'busy' } as const, '')
const capabilityAtom = atom({ plugin: 'kana', key: 'capability' } as const, '')
const sourcesAtom = atom({ plugin: 'kana', key: 'sources' } as const, null, { shape: 'sources-1' })
const composerAtom = atom({ plugin: 'kana', key: 'composer' } as const, null, { shape: 'composer-2' })
const draftsAtom = atom({ plugin: 'kana', key: 'drafts' } as const, {} as Record<string, string>)
const seenAtom = atom({ plugin: 'kana', key: 'seen' } as const, {} as Record<string, string>)
const filterAtom = atom({ plugin: 'kana', key: 'workspaceFilter' } as const, '')
const pageAtom = atom({ plugin: 'kana', key: 'blueprintPage' } as const, 0)
const sectionAtom = atom({ plugin: 'kana', key: 'blueprintSection' } as const, 0)
const zoomAtom = atom({ plugin: 'kana', key: 'zoom' } as const, 1)
const expandedAtom = atom({ plugin: 'kana', key: 'expanded' } as const, [] as string[])
// How many messages above the newest three each thread shows: a step id, `loose-<step id>` or `overview`.
const olderShownAtom = atom({ plugin: 'kana', key: 'olderShown' } as const, {} as Record<string, number>)
const openStepsAtom = atom({ plugin: 'kana', key: 'openSteps' } as const, [] as string[])
const showEarlierStepsAtom = atom({ plugin: 'kana', key: 'showEarlierSteps' } as const, false)
const showsOriginalAtom = atom({ plugin: 'kana', key: 'showsOriginal' } as const, false)
const translatedAtom = atom({ plugin: 'kana', key: 'translated' } as const, { count: 0, isWorking: false })
const layersAtom = atom({ plugin: 'kana', key: 'layers' } as const, null, { shape: 'layers-1' })
const openTreeAtom = atom({ plugin: 'kana', key: 'openTree' } as const, [] as string[])
const selectionAtom = atom({ plugin: 'kana', key: 'selection' } as const, null, { shape: 'selection-1' })
const workspacesAtom = atom({ plugin: 'kana', key: 'workspaces' } as const, null, { shape: 'workspaces-1' })
// sessions-3: each Outcome carries its tasks and Blueprints for the Outcome tree.
const sessionsAtom = atom({ plugin: 'kana', key: 'sessions' } as const, null, { shape: 'sessions-3' })
const gapsAtom = atom({ plugin: 'kana', key: 'gaps' } as const, null, { shape: 'gaps-1' })
const taskJourneysAtom = atom({ plugin: 'kana', key: 'taskJourneys' } as const, null, { shape: 'task-journeys-1' })
const chatAtom = atom({ plugin: 'kana', key: 'chat' } as const, null, { shape: 'chat-2' })
const turnAtom = atom({ plugin: 'kana', key: 'turn' } as const, null, { shape: 'turn-2' })
const roundAtom = atom({ plugin: 'kana', key: 'round' } as const, null, { shape: 'round-1' })
const picksAtom = atom({ plugin: 'kana', key: 'picks' } as const, null, { shape: 'picks-3' })
const reviewAtom = atom({ plugin: 'kana', key: 'review' } as const, null, { shape: 'review-1' })
// Earlier panes kept an approval digest on outlines. Reopen those views after a reload.
const blueprintAtom = atom({ plugin: 'kana', key: 'blueprint' } as const, null, { shape: 'blueprint-3' })
const groupAtom = atom({ plugin: 'kana', key: 'blueprintGroup' } as const, 0)
const screensAtom = atom({ plugin: 'kana', key: 'screens' } as const, null, { shape: 'screens-3' })
const showsCardsAtom = atom({ plugin: 'kana', key: 'showsCards' } as const, false)
/** The language the held reads were worded in: they outlive the reload that changes it. */
const wordsInAtom = atom({ plugin: 'kana', key: 'wordsIn' } as const, '')
/** Presses on their way to Kana, by their key: each is sent once and drawn as sending. */
const sendingAtom = atom({ plugin: 'kana', key: 'sending' } as const, [] as string[])
const deliveryAtom = atom({ plugin: 'kana', key: 'delivery' } as const, null, { shape: 'delivery-1' })
const TITLE = 'Kana'
/** This mod's name in its manifest, as `next.origin.plugin` reads it. */
const PLUGIN = 'kana'
/** Messages drawn at first: the newest, so the pane paints at once. */
const RECENT = 4
/** Where a prompt counts as the person's own Enter for "@kana". */
const PERSON_ORIGINS: readonly string[] = ['composer', 'bridge', 'sdk']
const POLL_MS = 90_000
const REVIEW_MS = 15_000

let poll: { cancel: () => void } | undefined
let reviewPoll: { cancel: () => void } | undefined
/**
 * The engine calls the flow in client.ts may make, built from `session.start`'s
 * `$` (its closures outlive that dispatch, as its timers do). A reload runs
 * `session.start` again and builds it anew.
 */
let port: Port | undefined
let icon: string | undefined
/** Translates what the last drawing asked for; built beside `port`. */
let translate: (() => void) | undefined
/** The presses on their way, as the drawing under way read them. */
let inFlight: readonly string[] = []
/** A press, a field or a command running one step of the flow. */
const act = (work: (P: Port) => Promise<unknown>) => async () => {
  if (port) await work(port)
}
/** Opens, or closes again, a long message or a step's older messages in place. */
const toggleExpanded = (id: string) =>
  act(P => P.state.expanded.set(ids => (ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id].slice(-20))))
/** Shows the next older messages of a thread above the ones in view. */
const showOlder = (thread: string) => act(P => P.state.olderShown.set(shown => ({ ...shown, [thread]: (shown[thread] ?? 0) + OLDER_STEP })))
/** Between two asks for a scroll the pane refused: a few frames of a redraw. */
const SCROLL_RETRY_MS = 100
const go = (screen: KanaScreen, load?: (P: Port) => Promise<void>) =>
  act(async P => {
    await K.show(P, screen)
    if (load) await load(P)
  })

/** Commands may list decisions. Only a button in the pane may record one. */
async function decisions(P: Port): Promise<string> {
  await K.loadReview(P)
  let partialSearch = false
  // `/kana <workspace>` picks no session, and decisions belong to one: look
  // through the workspace's own sessions, then each Outcome's current one,
  // and open the first that holds a decision.
  if (!(await P.state.selection.get())?.kanaSessionId) {
    await K.loadSessions(P)
    const map = workspaceMap((await P.state.sessions.get())?.items ?? [])
    for (const sessionId of [...map.shared.map(tab => tab.sessionId), ...map.outcomes.map(outcome => outcome.currentId).filter(Boolean)]) {
      await K.chooseSession(P, sessionId)
      const review = await P.state.review.get()
      if (waitingOnYou(review, null).length) break
      if (review?.partialDecisions) partialSearch = true
    }
  }
  const review = await P.state.review.get()
  const selection = await P.state.selection.get()
  const held = review && selection && review.conversationId === selection.conversationId && review.kanaSessionId === selection.kanaSessionId ? review : null
  const open = (held?.actions ?? []).filter(canDecide)
  const reviewLines = waitingOnYou(held, null).filter(item => item.kind === 'blueprint').map(item => item.actionLabel)
  const notes = [
    (partialSearch || held?.partialDecisions) && t('The decision list is incomplete. Refresh the review to check again.'),
    held?.partialBlueprints && t('The Blueprint list is incomplete. Refresh or check the Outcome in Kana.'),
  ].filter(Boolean)
  if (notes.length && !open.length && !reviewLines.length) return notes.join('\n')
  if (notes.length) reviewLines.push(notes.join('\n'))
  if (!held || (!open.length && !reviewLines.length)) return t("{0}.\nNothing waits on you to decide right now.", statusLine(selection, held, await P.state.turn.get()))
  if (open.length && !K.canPrepare(await P.state.capability.get(), 'action')) {
    const link = K.reviewUrl(K.webOrigin(await K.serverName(P)), held)
    return [...reviewLines, open.map(action => decisionTitle(action.title, say)).join('\n'), t('Open this workspace in Kana to review. Then run /kana refresh.'), link].filter(Boolean).join('\n')
  }
  const list = open.map((action, index) => `${index + 1}. ${decisionTitle(action.title, say)} [${tr(action.buttonLabel)}]\n${sayMarkdown(action.review.slice(0, 4_000))}`).join('\n\n')
  return t("Waiting on you:\n\n{0}\n\nOpen the Kana pane to review and approve.", [...reviewLines, list].filter(Boolean).join('\n\n'))
}

function guideRows() {
  return [
    [t('Vision'), t('Set the goal and agree on a roadmap.')],
    [t('Refinement'), t('Change priorities or split work anytime.')],
    [t('Planning & Review'), t('Check tasks and Blueprints for each Outcome.')],
    [t('Execution'), t('Follow the work you approved.')],
    [t('Delivery & Retro'), t('Check results and decide what to improve.')],
  ] as const
}

function sessionGuide() {
  return [t('Your workspace sessions'), ...guideRows().map(row => row.join(' · '))].join('\n')
}

function guidePanel({ Box, Text }: Els) {
  return (
    <Box key="session-guide" flexDirection="column" borderStyle="round" borderColor="suggestion" paddingX={1}>
      <Text bold>{t('Your workspace sessions')}</Text>
      {guideRows().map(([name, detail], i) => (
        <Text key={'guide-' + i}><Text bold color="suggestion">{name}</Text>{'  '}{detail}</Text>
      ))}
    </Box>
  )
}

function firstVisionHint({ Text }: Els, session: KanaSession | undefined | null, chat: KanaChat | null) {
  if (session?.sessionType !== 'vision' || session.status !== 'active' || !chat || chat.hasEarlier || chat.messages.length > 2) return null
  return <Text key="first-vision">{t('Start with your goal here. Use Refinement anytime to change the roadmap.')}</Text>
}

function sourcesView(els: Els, menu: SourceMenu, busy: string, notice: string, destination: string, web: string) {
  const { Box, Text, Button, Input, Link } = els
  const { selected, candidate } = menu
  const back = act(P => P.state.sources.set(old => old?.id !== menu.id ? old :
    { ...old, id: K.draftId(), selected: candidate ? selected : undefined, candidate: undefined }))
  return (
    <Box flexDirection="column" gap={1}>
      <Box flexDirection="row" justifyContent="space-between">
        <Text bold>{t('Sources')} · {destination}</Text>
        <Button key="close-sources" label={t('Close')} onPress={act(P => P.state.sources.set(() => null))} />
      </Box>
      <Box flexDirection="row" flexWrap="wrap" gap={1}>
        {web && <Link key="connections" label={t('Manage connections')} href={web + '/chat/settings' + (menu.session ? '?conversationId=' + encodeURIComponent(menu.session.conversationId) : '')} />}
        {!busy && <Button key="reload-sources" label={t('Check sources')} onPress={act(P => K.openSources(P, menu.session))} />}
        {selected && !candidate && !busy && <Button key="retry-search" label={t('Retry search')} onPress={act(P => K.browseSources(P, menu, selected, menu.query))} />}
      </Box>
      {selected && <Button key="sources-back" label={'‹ ' + selected.label} onPress={back} />}
      {busy && <Text>{busy}</Text>}
      {notice && <Text color="warning">{notice}</Text>}
      <Box flexDirection="column" overflowY="scroll" gap={1}>
        {!selected ? (
          <Box flexDirection="column">
            {menu.unavailable?.map((status, i) => <Text color="warning" key={'unavailable-' + i}>{status}</Text>)}
            {menu.existing.map((title, i) => <Text key={'attached-' + i}>· {title}</Text>)}
            {!menu.choices.length && <Text>{t('Connect a service in Kana to add sources.')}</Text>}
            {menu.choices.map((choice, i) => <Button key={'provider-' + i} label={choice.label}
              onPress={act(P => K.browseSources(P, menu, choice, ''))} />)}
          </Box>
        ) : candidate ? (
          <Box flexDirection="column" gap={1}>
            <Text bold>{candidate.title || candidate.itemType}</Text>
            <Text>{candidate.url}</Text>
            <Text>{candidate.contextMode === 'live' ? t('Live updates will be recorded in Kana.') : t('Snapshot only')}</Text>
            {selected.live && <Button key="source-mode" label={candidate.contextMode === 'live' ? t('Use snapshot') : t('Use live updates')}
              onPress={act(P => K.validateSource(P, menu, { ...candidate, contextMode: candidate.contextMode === 'live' ? 'snapshot' : 'live' }))} />}
            {!busy && <Button key="add-source" label={menu.session ? t('Attach to this session') : t('Add to Vision')}
              onPress={act(P => K.addSource(P, menu))} />}
          </Box>
        ) : (
          <Box flexDirection="column">
            <Input key="source-query" label={t('Search')} placeholder={t('Name or HTTPS URL')} submitLabel={t('find')}
              onSubmit={query => void act(P => K.browseSources(P, menu, selected, query))()} />
            {!busy && selected.connectorId && !menu.items.length && <Text dimColor>{t('No matching sources.')}</Text>}
            {menu.items.map((item, i) => <Button key={'source-' + i} label={item.title || item.url}
              onPress={act(P => K.validateSource(P, menu, item))} />)}
            {menu.cursor && <Button key="next-sources" label={t('More sources')} onPress={act(P => K.browseSources(P, menu, selected, menu.query, menu.cursor))} />}
          </Box>
        )}
      </Box>
    </Box>
  )
}

async function drawKana($: EngineInterface, els: Els, surface: string, view: { bodyColumns: number; placement?: string }) {
  // Reading it draws the pane again as translations land.
  const translated = await read($, translatedAtom)
  const isOriginal = await read($, showsOriginalAtom)
  showOriginal(isOriginal)
  inFlight = await read($, sendingAtom)
  const { Box, Text, Button, Markdown, Link, Progress } = els
  const Svg = surface === 'terminal' ? undefined : (els as ElementTable<'desktop'>).Svg
  // A phone app that draws no fields gets an empty box for an Input, so a
  // phone also shows the command that does the same.
  const isPhone = surface === 'mobile'
  const server = await read($, serverAtom)
  const web = K.webOrigin(server)
  const screen = await read($, screenAtom)
  const selection = screen === 'workspaces' || screen === 'home' ? null : await read($, selectionAtom)
  const busy = await read($, busyAtom)
  // Anything held for another workspace or session than the one in view is
  // drawn as absent, however late its read landed.
  const ofSelection = <T extends { conversationId: string; kanaSessionId?: string }>(held: T | null): T | null =>
    held && selection && held.conversationId === selection.conversationId &&
    (held.kanaSessionId === undefined || held.kanaSessionId === selection.kanaSessionId)
      ? held
      : null
  const review = ofSelection(await read($, reviewAtom))
  const capability = await read($, capabilityAtom)
  const reviewUrl = K.reviewUrl(web, selection)
  const decisionLink = K.canPrepare(capability, 'action') ? undefined : reviewUrl
  const turn = visibleTurn(ofSelection(await read($, turnAtom)), await $.clock.now())
  const heldNotice = await read($, noticeAtom)
  const turnError = turn?.status === 'not_sent' && turn.error
  const message = K.noticeText(heldNotice)
  const notice = [turnError !== message && turnError, message].filter(Boolean).join('\n')
  // Keep the full notice in the header when a stale card disappears. Also
  // show it at the control that failed, even deep in a scrolled review.
  if (typeof heldNotice !== 'string' && !inFlight.includes(heldNotice.key))
    els = { ...els, issue: heldNotice }
  const chat = ofSelection(await read($, chatAtom))
  // Kana is working on a reply: a turn this pane started that has not
  // finished, or one of her messages still being written.
  const replying = Boolean(turn?.messageId && !TERMINAL.has(turn.status)) ||
    (chat?.messages ?? []).some(message => message.sender === 'kana' && (message.status === 'streaming' || message.status === 'pending'))
  // Only the session's newest, unanswered Kana reply has a live round.
  const reply = questionSource(chat)
  const heldRound = ofSelection(await read($, roundAtom))
  const picks = await read($, picksAtom)
  const round = heldRound && reply && heldRound.messageId === reply.id ? heldRound : null
  const outcomeId = review?.outcomeId ?? selection?.outcomeId
  const heldDelivery = await read($, deliveryAtom)
  const delivery = heldDelivery && outcomeId && heldDelivery.outcomeId === outcomeId ? heldDelivery : null
  const heldBlueprint = await read($, blueprintAtom)
  // The session in view, with the steps its own messages reported.
  const heldSessions = await read($, sessionsAtom)
  const session = sessionInView(selection, heldSessions, chat)
  const hasSteps = hasStepScreen(session)
  const width = Math.max(24, view.bodyColumns)
  const isNarrow = isPhone || width < 64
  // Kana's picture is drawn as soon as a Blueprint opens where it fits.
  const drawsPicture = Boolean(Svg) && (surface === 'desktop' || width >= PICTURE_MIN_COLUMNS)
  // A mockup's screens are made on this computer: for its own app or its terminal.
  const showsScreens = surface === 'terminal' || (surface === 'desktop' && drawsPicture)

  if (view.placement === 'widget') {
    return (
      <Box flexDirection="column">
        <Text bold>{say(selection?.outcomeName ?? '') || say(selection?.workspaceTitle ?? '') || 'Kana'}</Text>
        <Text dimColor>{busy || statusLine(selection, review, turn)}</Text>
      </Box>
    )
  }

  // On the desktop a press that also changes the screen asks before the new
  // rows are drawn, and the scroll is refused: ask again until they are there.
  // A reload mid-wait ends it: there is nothing left to scroll.
  const scrollTo = (to: { key: string } | 'end') =>
    reveal(
      () => $.ui.scroll({ in: 'kana', to, ...(to === 'end' ? {} : { block: 'start' as const }) }),
      () => $.clock.sleep(SCROLL_RETRY_MS),
    ).catch(() => undefined)
  // Focus waits for the card to mount. Never focus an answer or approval:
  // Enter on the destination must not record a decision.
  const revealCard = async (key: string) => {
    await $.ui.focus({ requestId: 'kana', key: 'top-' + key }).catch(() => undefined)
    await scrollTo({ key })
  }
  const drawOpened = async (P: Port, artifactId: string) => {
    if ((await P.state.blueprint.get())?.artifactId !== artifactId || await P.state.screen.get() !== 'blueprint') return
    // Focus waits for Back to mount. The pane otherwise keeps the last screen’s scroll offset.
    await $.ui.focus({ requestId: 'kana', key: 'back' }).catch(() => undefined)
    await P.top()
    await drawPicture(P, artifactId, { drawsPicture, showsScreens })
  }
  const expanded = await read($, expandedAtom)
  const olderShown = await read($, olderShownAtom)
  const openBlueprint = (artifactId: string) =>
    act(async P => {
      await K.openBlueprint(P, artifactId)
      await drawOpened(P, artifactId)
    })
  const refresh = act(async P => {
    await P.state.notice.set(() => '')
    await K.refresh(P)
    const held = await P.state.blueprint.get()
    if (held) await drawOpened(P, held.artifactId)
  })
  const openSession = (sessionId: string) => act(P => K.chooseSession(P, sessionId))
  const toOutcomes = go('sessions', K.loadSessions)

  // ── The header: where you are, what waits on you, the session's tabs ──
  // The workspace's Outcomes and its own sessions are the pane's home; an
  // Outcome opens on its sessions as tabs, PR Care inside its task's tab.
  // `blueprints` was the Blueprints list, now the Outcome tree on this home.
  // An open Blueprint holds the pane even with no session picked: the Outcome tree opens it from the home.
  const atHome = screen !== 'blueprint' && (!selection?.kanaSessionId || screen === 'sessions' || screen === 'blueprints')
  const phase = review?.phase ?? delivery?.phase
  const rail = phaseRail(phase)
  const sessionHeading = () => {
    const where = !selection ? 'Kana' : atHome ? say(selection.workspaceTitle) : [say(selection.workspaceTitle), say(selection.outcomeName ?? '')].filter(Boolean).join(' › ')
    const sub = !selection
      ? t('Pick a workspace to follow')
      : atHome
        ? t('Pick an Outcome or a workspace session')
        : [
          phase ? rail.label : '',
          // A Blueprint opened from the Outcome tree is in no session.
          selection.kanaSessionId ? t('{0} session · {1}', tr(selection.sessionType ?? 'session'), say((selection.sessionTitle ?? '').replace(/\*\*([^*]+)\*\*/g, '$1'))) : tr('Blueprint'),
          // Her reply lands under its step when she finishes.
          turn?.messageId && !TERMINAL.has(turn.status) ? t('Kana is replying') : '',
        ].filter(Boolean).join('  ·  ')
    return { where, sub }
  }
  const { where, sub } = sessionHeading()
  // Everything that waits on the person is counted; the bar leads with the
  // first of it this screen does not already hold in view.
  const heldGaps = await read($, gapsAtom)
  const heldLayers = await read($, layersAtom)
  const layers = heldLayers && sameSession(heldLayers, selection, K.activeServer(server)) &&
    (!review?.outcomeId || review.outcomeId === heldLayers.outcomeId) ? heldLayers : null
  const move = (to: LayerMove) => act(async P => {
    if (!layers) return
    await K.moveLayer(P, layers, to)
    await $.ui.focus({ requestId: 'kana', key: (to.gallery ?? layers.gallery) ? 'close-gallery' :
      to.gallery === '' ? 'expand-' + layers.gallery :
      to.journeyId ? 'journey-back' : 'layer-' + (to.tab ?? layers.tab) }).catch(() => undefined)
    // The Desktop host can keep the old scroll offset after a deep link.
    // Reveal the task by its mounted key after the new contents are ready.
    if (to.taskId && to.tab === 'tasks') await scrollTo({ key: 'layer-task' })
    else await P.top()
  })
  const jumpToTask = (action: KanaHumanAction) => {
    if (action.action !== 'review-task-journeys') return
    if (!layers && port?.journeyReviewAvailable) return act(async P => {
      await K.loadOverview(P)
      await P.top()
    })
    if (!layers?.canDecide || action.outcomeId !== layers.outcomeId) return
    const task = layers.tasks.find(item => item.id === action.targetId)
    return act(async P => {
      if (!task || layers.stale) {
        await K.loadOverview(P)
        await P.top()
        return
      }
      await K.show(P, hasSteps ? 'steps' : 'review')
      const first = task.journeys.findIndex(j => j.state !== 'approved')
      await move({ tab: 'tasks', taskId: task.id, page: Math.max(0, Math.floor(first / 2)) })()
    })
  }
  const pendingActions = () => {
    const outcomeInView = review?.outcomeId ?? selection?.outcomeId
    const gapsInView = heldGaps && selection && heldGaps.conversationId === selection.conversationId && outcomeInView ? heldGaps.byOutcome[outcomeInView] ?? [] : []
    const allWaiting = waitingOnYou(review, round, gapsInView)
    const waiting = allWaiting.filter(item =>
      !(screen === 'blueprint' && item.kind === 'blueprint' && item.artifactId === heldBlueprint?.artifactId))
    const first = waiting[0]
    // The press opens the step that holds what waits, even one the person folded.
    const openAsks = async (P: Port) => {
      if (!session?.steps) return
      const steps = stepsNow(session, chat, review, replying, listed)
      const home = asksStep(steps, chat, round, review)
      if (home) await P.state.openSteps.set(choices => chooseOpen(choices, home.id, true))
    }
    const lead = first
      ? first.kind === 'gap'
        ? act(async P => {
          if (layers && layers.outcomeId === first.outcomeId && (screen === 'steps' || screen === 'review')) await move({ tab: 'questions' })()
          else await K.showGaps(P, first.outcomeId!)
          await revealCard(`gap-${gapsInView[0]!.gapId}`)
        })
        : first.kind === 'round'
        ? act(async P => {
          await K.show(P, hasSteps ? 'steps' : 'review')
          await openAsks(P)
          await revealCard('round')
        })
        : first.kind === 'blueprint'
          ? openBlueprint(first.artifactId!)
          : act(async P => {
            await K.show(P, hasSteps ? 'steps' : 'review')
            await openAsks(P)
            const action = review?.actions.find(item => `decision-${item.action}-${item.targetId}` === first.key)
            const openTask = action && jumpToTask(action)
            if (openTask) return openTask()
            if (action) await revealCard(`a-${action.action}-${action.targetId}`)
          })
      : undefined
    return { first, allWaiting, lead }
  }
  const { first, allWaiting, lead } = pendingActions()
  const leadLabel = first?.kind === 'blueprint' && inFlight.includes(K.pressKey.open(first.artifactId!))
    ? `${t('Opening the Blueprint')}…` : first?.actionLabel ?? ''
  const listed = heldSessions && selection && heldSessions.conversationId === selection.conversationId ? heldSessions.items : []
  const map = workspaceMap(listed, heldSessions && selection && heldSessions.conversationId === selection.conversationId ? heldSessions.outcomes ?? [] : [])
  const sessionTabs = () => {
    const tabs = atHome ? [] : tabsBeside(map, session)
    const onTab = tabs.find(tab => session && tab.sessionIds.includes(session.id))
    const statusOf = (sessionId: string) => listed.find(item => item.id === sessionId)?.status ?? ''
    const actions = (
      <Box key="actions" flexDirection="row" gap={1} flexShrink={0}>
        {chosenLanguage() === 'ja' && translated.isWorking && !isOriginal ? <Text key="translating" dimColor>{t('Translating…')}</Text> : null}
        {chosenLanguage() === 'ja' && selection ? (
          <Button key="translation" label={isOriginal ? BACK_TO_JAPANESE : t('Show in English')} dimColor onPress={async () => {
            await update($, showsOriginalAtom, () => !isOriginal)
            showOriginal(!isOriginal)
            port?.after(0, () => void (port && K.reword(port).catch(() => undefined)))
          }} />
        ) : null}
        <Button key="refresh" label={t('Refresh')} hotkey="r" dimColor onPress={refresh} />
      </Box>
    )
    return { tabs, onTab, statusOf, actions }
  }
  const { tabs, onTab, statusOf, actions } = sessionTabs()
  const tabButton = (key: string, label: string, status: string, isOn: boolean, onPress: () => Promise<void>, hotkey?: string) => {
    const look = STOP_LOOK(status)
    const here = isOn && (screen === 'steps' || screen === 'review')
    return (
      <Button key={key} plain label={`${label}, ${look.word}`} {...(hotkey ? { hotkey } : {})} onPress={onPress}>
        <Text color={look.color} {...(look.color ? {} : { dimColor: true })}>{look.mark}</Text>
        {' '}
        {here
          ? <Text backgroundColor="suggestion" color="inverseText" bold> {label} </Text>
          : <Text {...(isOn ? { bold: true, underline: true } : look.color ? {} : { dimColor: true })}>{label}</Text>}
      </Button>
    )
  }
  const sessionHeader = () => {
    const openHere = hasSteps ? go('steps', K.loadChat) : go('review', K.loadOverview)
    const careSplit = onTab?.careId && onTab.sessionIds.some(id => id !== onTab.careId) ? onTab : undefined
    const header = (
      <Box key="header" flexDirection="column" gap={1}>
        <Box flexDirection="row" justifyContent="space-between" gap={1}>
          <Box flexDirection="column" flexShrink={1}>
            <Text bold wrap="truncate-end">{where}</Text>
            <Text dimColor wrap="truncate-end">{sub}</Text>
          </Box>
          {!isNarrow && actions}
        </Box>
        {!atHome && first && lead && (
          <Box key="waiting" flexDirection="column" borderStyle="round" borderColor="warning" paddingX={1}>
            <Text wrap="truncate-end">
              <Text bold color="warning">{allWaiting.length > 1 ? t('Waiting on you · {0}', allWaiting.length) : t('Waiting on you')}</Text>
              {'  '}{first.title}<Text dimColor> · {first.detail}</Text>
            </Text>
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              <Button key="waiting-primary" label={leadLabel} variant="primary" onPress={lead} />
              {allWaiting.length > 1 && !hasSteps && screen !== 'review' && (
                <Button key="waiting-all" label={t('All {0} on Overview', allWaiting.length)} dimColor onPress={go('review', K.loadOverview)} />
              )}
            </Box>
          </Box>
        )}
        {(!atHome || isNarrow) && (
          <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" gap={1}>
            {!atHome && selection && (
              <Box key="tabs" flexDirection="row" flexWrap="wrap" columnGap={2} rowGap={0}>
                <Button key="to-outcomes" plain label={t('Back to {0}', say(selection.workspaceTitle))} hotkey="0" onPress={toOutcomes}>
                  <Text dimColor>‹ {say(selection.workspaceTitle)}</Text>
                </Button>
                {tabs.map((tab, index) =>
                  tabButton(`tab-${tab.sessionIds[0]}`, tab.label, tab.status, tab === onTab, tab === onTab ? openHere : openSession(tab.sessionId), index < 9 ? String(index + 1) : undefined))}
              </Box>
            )}
            {isNarrow && actions}
          </Box>
        )}
        {!atHome && (screen === 'steps' || screen === 'review') && firstVisionHint(els, session, chat)}
        {careSplit && session && (
          <Box key="care" flexDirection="row" flexWrap="wrap" columnGap={2}>
            <Text dimColor>{t('In this task')}</Text>
            {tabButton('task-work', t('Task work'), statusOf(careSplit.sessionId === careSplit.careId ? '' : careSplit.sessionId), session.id !== careSplit.careId,
              session.id !== careSplit.careId ? openHere : openSession(careSplit.sessionId), 'w')}
            {tabButton('task-care', t('PR Care'), statusOf(careSplit.careId!), session.id === careSplit.careId,
              session.id === careSplit.careId ? openHere : openSession(careSplit.careId!), 'c')}
          </Box>
        )}
        {busy && screen !== 'blueprint' ? <Progress label={busy} /> : null}
        {notice ? <Text color="warning">{notice}</Text> : null}
        {review?.partialDecisions && !busy && <Text color="warning">{t('The decision list is incomplete. Refresh the review to check again.')}</Text>}
        {review?.partialBlueprints && !busy && <Text color="warning">{t('The Blueprint list is incomplete. Refresh or check the Outcome in Kana.')}</Text>}
      </Box>
    )
    return header
  }
  const header = sessionHeader()

  // Approval can change the graph. Reopen only a Journey still in the same
  // Task, using its new scenarios and holds.
  const returnToLayer = (bp: KanaBlueprint, from: KanaScreen) => {
    const origin = bp.layerReturn
    if (!origin || !layers || layers.outcomeId !== bp.outcomeId || (from !== 'steps' && from !== 'review')) return
    const { journeyId, snapshot } = origin
    if (journeyId && (origin.taskId !== layers.taskId || !taskOf(layers)?.journeys.some(j => j.id === journeyId))) return
    const changed = layers.snapshot !== snapshot
    const key = changed ? (journeyId ? 'journey-back' : 'layer-' + layers.tab) : origin.key
    return {
      label: journeyId ? t('‹ Back to the Journey') : layers.tab === 'outcome' ? t('‹ Back to the Outcome') : t('‹ Back'),
      press: act(async P => {
        await K.show(P, from)
        if (changed && journeyId) await K.moveLayer(P, layers, { journeyId })
        await $.ui.focus({ requestId: 'kana', key }).catch(() => undefined)
        await scrollTo({ key })
      }),
    }
  }

  const renderScreen = async () => {
    let top: unknown = null
    let body: unknown = null

    if (screen === 'home' || screen === 'workspaces' || !selection) {
      const workspaces = await read($, workspacesAtom)
      const filter = await read($, filterAtom)
      const shown = matchWorkspaces(workspaces?.items ?? [], filter).slice(0, 12)
      top = (
        <Box key="pick-head" flexDirection="column">
          <Box flexDirection="row" gap={1}>
            <Text bold>{t('Pick a workspace')}</Text>
            <Button key="new-workspace" label={t('New workspace')} onPress={act(P => K.pickTarget(P, ''))} />
          </Box>
          {Boolean(workspaces?.items.length) && <Button key="inbox" label={t('Inbox')} onPress={act(K.loadInbox)} />}
          <els.Input key="filter" label={t('Name')} placeholder={t('Type part of its name')} value={filter} submitLabel={t('find')}
            onInput={value => void act(P => P.state.workspaceFilter.set(() => value))()}
            onSubmit={value => void act(P => P.state.workspaceFilter.set(() => value))()} />
          {isPhone && <Text dimColor>{t('Or type /kana and the workspace name.')}</Text>}
        </Box>
      )
      body = (
        <Box flexDirection="column">
          {!busy && !workspaces?.items.length && <Box flexDirection="column" gap={1}>
            <Text dimColor>{t('New to Kana? Run /kana setup to check sign-in and machines.')}</Text>
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              {web && <Link key="kana-sign-in" href={web + '/login'} label={t('Sign in to Kana')} />}
              {web && <Link key="kana-connect" href={web + '/machine-connect'} label={t('Connect a machine')} />}
            </Box>
            {guidePanel(els)}
          </Box>}
          {!workspaces && !busy && <Button key="load-workspaces" label={t('Show my workspaces')} variant="primary" onPress={act(P => K.loadWorkspaces(P))} />}
          {workspaces?.inbox && <Box flexDirection="column" borderStyle="round">
            <Text bold>{t('{0} pending · {1} workspaces checked', workspaces.inbox.cards.length, workspaces.inbox.checked)}</Text>
            {workspaces.inbox.cards.slice(0, workspaces.inbox.shown).map((card, index) => (
              <Button plain key={'inbox-' + index} onPress={act(P => K.openInboxCard(P, card, workspaces.token))}>
                <Text bold>{workspaces.items.find(item => item.conversationId === card.conversationId)?.title} · {tr(card.session)}</Text> {card.question}
              </Button>
            ))}
            {workspaces.inbox.shown < workspaces.inbox.cards.length && <Button key="more-inbox" label={t('Show more questions')}
              onPress={act(P => P.state.workspaces.set(old => old?.inbox ? { ...old, inbox: { ...old.inbox, shown: old.inbox.shown + 4 } } : old))} />}
            {workspaces.inbox.more && <Text dimColor>{t('Load more workspaces to check the rest.')}</Text>}
          </Box>}
          {shown.map(item => (
            <Button key={`ws-${item.conversationId}`} plain onPress={act(P => K.chooseWorkspace(P, item))}>
              {item.conversationId === selection?.conversationId ? '● ' : '○ '}{say(item.title)} <Text dimColor>{item.lastActivityAt.slice(0, 10)}</Text>
            </Button>
          ))}
          {workspaces && workspaces.items.length > 0 && shown.length === 0 && <Text dimColor>{t(workspaces.hasMore ? 'No workspace has that in its name among those read so far.' : 'No workspace has that in its name.')}</Text>}
          {workspaces?.hasMore && <Button key="more-workspaces" label={t('Read more ({0} of {1})', workspaces.items.length, workspaces.total)} onPress={act(P => K.loadWorkspaces(P, true))} />}
        </Box>
      )
    } else if (atHome) {
      // One count runs through the workspace's sessions, then its Outcomes.
      const hotkeyAt = (index: number) => (index < 9 ? String(index + 1) : undefined)
      const known = ofSelection(heldSessions) ? heldSessions!.outcomes ?? [] : []
      const overviewOf = (outcomeId: string) => known.find(item => item.outcomeId === outcomeId)
      const tree_: TreeView = {
        open: new Set(await read($, openTreeAtom)),
        journeys: (await read($, taskJourneysAtom)) ?? {},
        toggle: (node, task) => act(P => K.toggleTree(P, node, task)),
        openBlueprint: (artifactId, outcomeId) => act(async P => {
          await K.openBlueprint(P, artifactId, outcomeId)
          await drawOpened(P, artifactId)
        }),
        gaps: heldGaps && selection && heldGaps.conversationId === selection.conversationId ? heldGaps.byOutcome : {},
        answer: (gap, words) => act(P => K.answerGap(P, gap.outcomeId, gap.gapId, words)),
      }
      top = (
        <Box key="home-head" flexDirection="row" flexWrap="wrap" justifyContent="flex-end" gap={1}>
          {web && <Link key="workspace-web" label={t('Open roadmap in Kana')} href={web + '/chat/' + encodeURIComponent(selection.conversationId)} />}
          <Button key="switch-workspace" label={t('Change workspace')} dimColor onPress={go('workspaces', K.loadWorkspaces)} />
        </Box>
      )
      body = (
        <Box flexDirection="column" gap={1}>
          {!ofSelection(heldSessions) && !busy && <Button key="load-sessions" label={t('Show the Outcomes')} variant="primary" onPress={act(P => K.loadSessions(P))} />}
          {map.shared.length > 0 && (
            <Box key="shared" flexDirection="column">
              <Text bold>{t('Workspace')}</Text>
              <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
                {map.shared.map((tab, index) =>
                  tabButton(`shared-${tab.sessionIds[0]}`, tab.label, tab.status, Boolean(session && tab.sessionIds.includes(session.id)), openSession(tab.sessionId), hotkeyAt(index)))}
              </Box>
            </Box>
          )}
          {ofSelection(heldSessions) && (
            <Box key="outcomes" flexDirection="column">
              <Text bold>{t('Outcomes')} <Text dimColor>· {map.outcomes.length}</Text></Text>
              {map.outcomes.length === 0 && guidePanel(els)}
              {map.outcomes.map((outcome, index) => {
                // Not started: no session to open, so a line, not a button.
                const tree = outcomeTree(els, overviewOf(outcome.outcomeId), tree_)
                if (!outcome.currentId)
                  return (
                    <Box key={`node-${outcome.outcomeId}`} flexDirection="column">
                      <Box key={`waiting-${outcome.outcomeId}`} flexDirection="row" gap={1}>
                        <Text dimColor>○</Text>
                        <Box flexDirection="column" flexShrink={1}>
                          <Text wrap="truncate-end">{say(outcome.name)}</Text>
                          <Text dimColor wrap="truncate-end">{phaseLabel(outcome.status)}{t(' · no session yet')}</Text>
                        </Box>
                      </Box>
                      {tree as never}
                    </Box>
                  )
                const look = STOP_LOOK(outcome.status)
                const now = outcome.tabs.find(tab => tab.sessionIds.includes(outcome.currentId))
                const isOn = session?.outcomeId === outcome.outcomeId
                const hotkey = hotkeyAt(map.shared.length + index)
                return (
                  <Box key={`node-${outcome.outcomeId}`} flexDirection="column">
                    <Button key={`outcome-${outcome.outcomeId}`} plain label={`${say(outcome.name)}, ${look.word}`} {...(hotkey ? { hotkey } : {})} onPress={openSession(outcome.currentId)}>
                      <Box flexDirection="row" gap={1}>
                        <Text color={look.color} {...(look.color ? {} : { dimColor: true })}>{look.mark}</Text>
                        <Box flexDirection="column" flexShrink={1}>
                          <Text bold={isOn} wrap="truncate-end">{say(outcome.name)}</Text>
                          <Text dimColor wrap="truncate-end">{outcome.tabs.map(tab => tab.label.replace(`${t('Task')} · `, '')).join(' · ')}{now ? t('  ·  now {0}', now.label) : ''}</Text>
                        </Box>
                      </Box>
                    </Button>
                    {tree as never}
                  </Box>
                )
              })}
            </Box>
          )}
        </Box>
      )
    } else if (screen === 'steps' && hasSteps) {
      body = sessionStepsView(els, {
        session: session!,
        jumpToTask,
        decisionLink,
        sessions: listed,
        chat,
        review,
        round,
        picks,
        openSteps: await read($, openStepsAtom),
        showEarlier: await read($, showEarlierStepsAtom),
        expanded,
        olderShown,
        replying,
        openBlueprint,
      })
    } else if (screen === 'blueprint') {
      if (heldBlueprint) {
        const from = await read($, blueprintFromAtom)
        const back = returnToLayer(heldBlueprint, from)
        const view = blueprintView(els, Svg, heldBlueprint, {
          page: await read($, pageAtom),
          section: await read($, sectionAtom),
          zoom: await read($, zoomAtom),
          group: await read($, groupAtom),
          screens: await read($, screensAtom),
          decisionLink: K.canPrepare(capability, 'blueprint') ? undefined : reviewUrl,
          selection,
          columns: width,
          isPhone,
          drawsPicture,
          showsScreens: true,
          showsCards: await read($, showsCardsAtom),
          from, back,
        })
        top = view.top
        body = view.body
      } else body = <Text dimColor>{t('No Blueprint open.')}</Text>
    } else {
      // The Overview; also where a screen this version no longer has lands.
      body = overviewView(els, {
        review,
        round: round ? roundView(els, round, picks) : null,
        hasRound: Boolean(round),
        delivery,
        chat,
        rail,
        busy,
        jumpToTask,
        decisionLink,
        selection,
        expanded,
        olderShown,
        replying,
        openBlueprint,
      })
    }
    return { top, body }
  }
  const composer = await read($, composerAtom)
  const sources = await read($, sourcesAtom)
  if (sources) {
    const destination = () => {
      if (sources.session && selection?.kanaSessionId === sources.session.kanaSessionId && selection.conversationId === sources.session.conversationId)
        return [selection.workspaceTitle, selection.sessionTitle].filter(Boolean).join(' · ')
      if (composer?.kind === 'new' && sources.draft === composer.id) return composer.title || t('New workspace')
      return null
    }
    const title = destination()
    if (title) return sourcesView(els, sources, busy, notice, title, web)
  }
  const cancel = act(P => P.state.composer.set(old => old?.kind === 'new' && old.submittedLocale ? old : null))
  const newWorkspace = (draft: Extract<typeof composer, { kind: 'new' }>) => {
    const locked = inFlight.includes('create-workspace')
    if (draft.submittedLocale) return (
      <Box flexDirection="column" gap={1}>
        <Text bold>{draft.title}</Text>
        {locked ? <Text>{t('Starting Vision')}</Text> : <Box flexDirection="column" gap={1}>
          {notice && <Text color="warning">{notice}</Text>}
          <Text>{t('This workspace may already exist. Retry the same request or check your workspaces before starting another.')}</Text>
          <Button key="retry-workspace" label={t('Retry the same request')} variant="primary" onPress={act(P => K.createWorkspace(P, draft))} />
          <Button key="discard-workspace" label={t('Stop retrying and check workspaces')} onPress={act(async P => {
            await P.state.composer.set(() => null)
            await K.show(P, 'workspaces')
            await K.loadWorkspaces(P)
          })} />
        </Box>}
      </Box>
    )
    const edit = (patch: Partial<Pick<typeof draft, 'title' | 'goal' | 'choice' | 'model' | 'sources' | 'reselect' | 'titleKey' | 'goalKey'>>) =>
      act(P => P.state.composer.set(old => old?.kind === 'new' && !old.submittedLocale && !locked ? { ...old, ...patch, id: K.draftId() } : old))
    const target = draft.choice === undefined ? undefined : draft.choices[draft.choice]
    return (
      <Box flexDirection="column" gap={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text bold>{t('New workspace')}</Text>
          {!locked && <Button key="cancel-new" label={t('Cancel')} onPress={cancel} />}
        </Box>
        <Box key="workspace-form" flexDirection="column" overflowY="scroll" gap={1}>
          {guidePanel(els)}
          <els.Input key={draft.titleKey ?? 'new-title'} label={t('Vision title')} value={draft.title} placeholder={t('Enter your workspace name')} submitLabel={t('save')}
            onInput={title => void edit({ title })()} onSubmit={title => void edit({ title, titleKey: 'new-title-' + K.draftId() })()} />
          <els.Input key={draft.goalKey ?? 'new-goal'} rows={3} label={t('Vision description')} value={draft.goal} placeholder={t('What would you like to do?')} submitLabel={t('save')}
            onInput={goal => void edit({ goal })()} onSubmit={goal => void edit({ goal, goalKey: 'new-goal-' + K.draftId() })()} />
          <Text dimColor>{t('Kana starts the conversation with this description.')}</Text>
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            {!locked && draft.sources.length < 30 && <Button key="add-context" label={'+ ' + t('Sources')} onPress={act(P => K.openSources(P))} />}
            {draft.sources.map((item, i) => <Button key={'remove-source-' + i} label={'× ' + (item.title || item.url) + ' · ' + item.contextMode}
              onPress={edit({ sources: draft.sources.filter((_, n) => n !== i) })} />)}
          </Box>
          <Box key="machines" flexDirection="column" gap={1}>
            {draft.choices.length > 0 && <Button key="auto-target" label={(target ? '' : '● ') + t('Automatic agent selection')}
              onPress={edit({ choice: undefined, model: undefined, reselect: false })} />}
            {!draft.choices.length && <Text>{t('No runtime is ready. Connect a machine in Kana, then run /kana setup again.')}</Text>}
            <Box flexDirection="row" flexWrap="wrap" gap={1}>
              {!locked && !busy && <Button key="recheck" label={t('Recheck machines')} onPress={act(P => K.recheck(P, draft))} />}
              {web && <Link key="connect-machine" href={web + '/machine-connect'} label={t('Wake or connect')} />}
            </Box>
            {draft.unavailable?.map((line, index) => <Text key={'offline-' + index} dimColor>{line}</Text>)}
            {[...new Set(draft.choices.map(item => item.machineId))].map((id, i) => (
              <Box key={'machine-' + i} flexDirection="column">
                <Text bold>{draft.choices.find(item => item.machineId === id)?.name}</Text>
                <Box flexDirection="row" flexWrap="wrap" gap={1}>
                  {draft.choices.map((item, choice) => item.machineId === id &&
                    <Button key={'target-' + choice} label={(choice === draft.choice ? '● ' : '') + item.runtimeType}
                      onPress={edit({ choice, model: undefined, reselect: false })} />)}
                </Box>
              </Box>
            ))}
            {target && <Box flexDirection="column">
              <Text bold>{t('Model')}</Text>
              <Box flexDirection="row" flexWrap="wrap" gap={1}>
                {['', ...target.models].map((model, i) => <Button key={'model-' + i}
                  label={((draft.model || '') === model ? '● ' : '') + (model || t('Default'))} onPress={edit({ model })} />)}
              </Box>
            </Box>}
          </Box>
        </Box>
        {notice && <Text color="warning">{notice}</Text>}
        {target && <Text>{[target.name, target.runtimeType, draft.model].filter(Boolean).join(' · ')}</Text>}
        {locked ? <Text>{t('Starting Vision')}</Text> : draft.reselect
          ? <Text color="warning">{t('Your selection is unavailable. Choose an agent again.')}</Text> : K.canCreate(draft)
          ? <Button key="create-workspace" label={t('Create workspace and start Vision')} variant="primary" onPress={act(P => K.createWorkspace(P, draft))} />
          : <Text dimColor>{t('Enter a Vision title (up to 500 characters) and description (up to 20,000).')}</Text>}
      </Box>
    )
  }
  if (composer?.kind === 'new') return newWorkspace(composer)
  const drafts = await read($, draftsAtom)
  const seen = await read($, seenAtom)
  const runtimePicker = (picker: Extract<KanaComposer, { kind: 'switch' }>, current: KanaTarget) => {
    if (picker.switchStatus !== 'ready') return <Box flexDirection="column">
      <Text>{picker.switchStatus === 'connection'
        ? t('This connection cannot switch runtimes. Check your Kana account in /mcp.')
        : picker.switchStatus === 'unsupported'
          ? t('This session type does not support switching on this server.')
          : t('This Kana server needs an update to switch runtimes here. You can keep using the current runtime.')}</Text>
      {!busy && <Button key="check-runtime" label={t('Check again')} onPress={act(P => K.recheck(P, picker))} />}
    </Box>
    if (picker.handoff) return <Box flexDirection="column">
      <Text color={picker.handoff.degraded ? 'warning' : undefined}>{picker.handoff.summary}</Text>
      {picker.handoff.degraded && !picker.handoff.accepted &&
        <Button key="confirm-restore" label={t('Continue with available history')} onPress={act(async P => {
          await P.state.composer.set(old => old?.kind === 'switch' && old.id === picker.id && old.handoff
            ? { ...old, handoff: { ...old.handoff, accepted: true } } : old)
          await P.state.notice.set(() => '')
        })} />}
    </Box>
    if (picker.next) return null
    return <Box flexDirection="column">
      {!picker.choices.some(item => item.machineId === current.machineId) &&
        <Text color="warning">{picker.choices.length ? t('The current machine is unavailable. Choose a machine below.') : t('No runtime is ready on this machine.')}</Text>}
      {[...new Set(picker.choices.map(item => item.machineId))].map(id => (
        <Box key={'machine-' + id} flexDirection="column">
          <Text bold>{picker.choices.find(item => item.machineId === id)?.name}</Text>
          <Box flexDirection="row" flexWrap="wrap" gap={1}>
            {picker.choices.map((item, i) => item.machineId === id &&
              <Button key={'runtime-' + i}
                label={(id === current.machineId && item.runtimeType === current.runtimeType ? '● ' : '') + item.runtimeType}
                onPress={act(P => K.selectTarget(P, picker, item))} />)}
          </Box>
        </Box>
      ))}
      {!busy && <Button key="check-runtime" label={t('Recheck machines')} onPress={act(P => K.recheck(P, picker))} />}
      {picker.sessionType !== 'vision' && <Text dimColor>{t('This session stays on its current machine.')}</Text>}
      {picker.choices.length === 1 && picker.choices[0]?.machineId === current.machineId && picker.choices[0].runtimeType === current.runtimeType &&
        <Text dimColor>{t('Only the current runtime is ready. Connect another runtime, then recheck.')}</Text>}
      {picker.sessionType === 'vision' && !picker.canMove && !web && <Text>{t('Open this session in your Kana app to change machines.')}</Text>}
      {picker.sessionType === 'vision' && !picker.canMove && web && <Link key="open-session" href={web + '/chat/' + encodeURIComponent(picker.conversationId) + '?sessionId=' + encodeURIComponent(picker.kanaSessionId)} label={t('Change machines in this session in Kana')} />}
      {web && <Link key="wake" href={web + '/machine-connect'} label={t('Wake or connect')} />}
    </Box>
  }
  const runtimeControls = () => {
    if (!selection || !session || atHome || (screen !== 'steps' && screen !== 'review')) return null
    const current = session.runtime
    const working = replying || turn?.status === 'sending'
    const blocked = K.runtimeBlock(session, working)
    const thread = K.sessionKey(server, selection.conversationId, session.id)
    // Explain inactive sessions immediately. Keep the disclosure independent
    // of the active session's reply and machine hints.
    const hint = 'runtime-' + session.status + '-' + thread
    const showHint = session.status === 'active' ? expanded.includes(hint) : !expanded.includes(hint)
    const newest = latestReply(chat)
    const unread = newest && seen[thread] !== undefined && seen[thread] !== newest.id
    const jump = act(async P => {
      if (newest) await P.state.seen.set(old => ({ ...old, [thread]: newest.id }))
      if (session && hasSteps) {
        const step = newestWordsStep(stepsNow(session, chat, review, replying, listed), chat)
        if (step) {
          await P.state.openSteps.set(choices => chooseOpen(choices, step.id, true))
          // Earlier messages can fill the viewport even after the step opens.
          const last = chat?.messages.findLast(message => message.text.trim())
          const threadKey = last?.stepId ? step.id : 'loose-' + step.id
          scrollTo({ key: 'said-latest-' + threadKey })
          return
        }
      }
      scrollTo('end')
    })
    const picker = composer && selection.conversationId === composer.conversationId && session.id === composer.kanaSessionId ? composer : null
    const targetBar = (
      <Box flexDirection="column">
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          <Text bold>{tr(session.sessionType)}</Text>
          {current && <Text dimColor>{picker?.next ? picker.next.name + ' · ' + picker.next.runtimeType : [current.runtimeType, current.model].filter(Boolean).join(' · ')}</Text>}
          {current?.effort && !picker?.next && <Text dimColor>{t('Effort {0}', current.effort)}</Text>}
          {current?.contextPercent !== undefined && <Text dimColor>{t('Context {0}%', current.contextPercent)}</Text>}
          <Button key="choose-runtime" label={blocked?.label ?? t('Runtime')}
            onPress={blocked || !current ? toggleExpanded(hint) : act(P => K.pickTarget(P, '', {
              conversationId: selection.conversationId, kanaSessionId: session.id, sessionType: session.sessionType, current,
            }))} />
          {current && <Button key="session-sources" label={t('Sources')} onPress={act(P => K.openSources(P, {
            conversationId: selection.conversationId, kanaSessionId: session.id,
          }))} />}
          {picker && <Button key="cancel-runtime" label={t('Cancel')} onPress={cancel} />}
        </Box>
        {blocked && showHint && <Box flexDirection="column">
          <Text dimColor>{blocked.reason}</Text>
          {!current && !busy && <Button key="runtime-reload" label={t('Refresh')} onPress={act(K.loadSessions)} />}
        </Box>}
        {picker && !blocked && current && runtimePicker(picker, current)}
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {newest && <Button key="latest" label={unread ? t('New reply ↓') : t('Latest')} variant={unread ? 'primary' : undefined} onPress={jump} />}
          {surface === 'desktop' && lead && leadLabel &&
            <Button key="latest-decision" label={leadLabel} onPress={lead} />}
          {web && <Button key="files-toggle" label={t('Files')} onPress={toggleExpanded('files-' + thread)} />}
        </Box>
        {web && expanded.includes('files-' + thread) && <Link key="files" label={t('Attach files in Kana')} href={web + '/chat/' + encodeURIComponent(selection.conversationId) + '?sessionId=' + encodeURIComponent(session.id)} />}
        {current && !isPhone && !working && <els.Input key={'kana-message-' + session.id + (drafts['retry-' + thread] ?? '')} label="@kana" value={drafts[thread] ?? ''} placeholder={t('Message Kana directly')} submitLabel={t('send')}
          onInput={value => void act(P => P.state.drafts.set(old => ({ ...old, [thread]: value })))()}
          onSubmit={message => void act(P => K.sendDraft(P, {
            conversationId: selection.conversationId, kanaSessionId: session.id,
          }, thread, message))()} />}
        {picker?.next && !blocked && !picker.checking && (!picker.handoff?.degraded || picker.handoff.accepted) &&
          <Text color="warning">{t('Your next message will use {0} on {1} with its default model.', picker.next.runtimeType, picker.next.name)}</Text>}
      </Box>
    )
    return targetBar
  }
  const targetBar = runtimeControls()
  const { top, body } = await renderScreen()

  const renderLayer = () => {
    if (!layers || (screen !== 'review' && screen !== 'steps')) return null
    const rows = review?.outcomeId === layers.outcomeId ? review.blueprints : []
    const names = heldSessions?.conversationId === layers.conversationId
      ? heldSessions.outcomes?.find(o => o.outcomeId === layers.outcomeId)?.blueprints ?? [] : []
    return layerView(els, layers, {
      act, pictureTypes: PICTURE_TYPES,
      issue: key => inlineIssue(els, key),
      expanded, toggle: toggleExpanded, width, surface, pictures: drawsPicture, saving: inFlight.includes('journey-review'),
      refresh: act(K.loadOverview), move, needsListRefresh: K.needsListRefresh(layers, review),
      gaps: heldGaps?.conversationId === layers.conversationId ? heldGaps.byOutcome[layers.outcomeId] ?? [] : [],
      gap: (gap, i) => gapCard(els, gap, i, (q, words) => act(P => K.answerGap(P, q.outcomeId, q.gapId, words))),
      blueprints: layerBlueprints(layers, rows, artifactTypeLabel).map(bp => {
        const known = names.find(row => row.artifactId === bp.artifactId && row.artifactType === bp.artifactType)
        return known?.title.includes(' · ') ? { ...bp, title: known.title } : bp
      }),
      blueprint: (bp, prefix, total) => {
        const key = (prefix ?? 'layer-bp-') + bp.artifactId
        return blueprintRow(els, bp, artifactId => act(async P => {
          await K.openBlueprint(P, artifactId, layers.outcomeId, {
            view: layers, key, artifactType: bp.artifactType, version: bp.version,
          })
          await drawOpened(P, artifactId)
        }), key, total)
      },
      flag: id => act(P => P.state.layers.set(held => held && sameLayer(held, layers)
        ? { ...held, flags: held.flags.includes(id) ? held.flags.filter(flag => flag !== id) : [...held.flags, id] } : held)),
      decide: (journey, action, note) => act(async P => {
        const current = await P.state.layers.get()
        if (!current || !sameLayer(current, layers)) return
        const saved = await decideJourney(P, {
          action, outcomeId: layers.outcomeId, journeyId: journey.id, snapshot: layers.snapshot,
          ...(action === 'send-back' && current.flags.length ? { scenarioIds: current.flags } : {}),
          ...(note?.trim() ? { note: note.trim() } : {}),
        })
        if (!saved || !sameSession(layers, await P.state.selection.get(), await K.serverName(P))) return
        P.toast(action === 'approve' ? t('Journey approved.') : action === 'review-list' ? t('Journey list confirmed.') : t('Feedback sent.'))
        await K.loadOverview(P)
        await P.top()
      }),
    })
  }
  const layer = renderLayer()
  // Drawing noted what has no translation yet: fetch it once this is on screen.
  if (hasWanted()) translate?.()
  return (
    <Box flexDirection="column" gap={1}>
      {header}
      {top as never}
      <Box key="body" overflowY="scroll" flexDirection="column" gap={1}>
        {busy && screen === 'blueprint' ? <Progress label={busy} /> : null}
        {layer as never}
        {body as never}
      </Box>
      {turn?.error && (turn.status === 'continuation_failed' || turn.status === 'handoff_required') && (
        <Box key="turn-issue" flexDirection="column">
          <Text color="warning">{turn.error}</Text>
          {turn.status === 'handoff_required' && reviewUrl && <Link href={reviewUrl} label={t('Open this session in Kana')} />}
        </Box>
      )}
      {outgoingView(els, turn, chat) as never}
      {targetBar}
    </Box>
  )
}

/**
 * How the pane asks to open where the session draws.
 *
 * Words with no colour of their own (Kana's Markdown, button labels: neither
 * takes a colour) are drawn in the terminal's own text colour, while the pane's
 * ground follows the Claude theme. A light theme in a dark terminal is then
 * white on white. With no ground painted, both are the terminal's, as Claude's
 * own transcript is, whichever terminal or multiplexer it runs in.
 */
export function paneFor(surfaces: readonly string[]): { id: string; title: string; placement?: 'full'; backgroundColor?: string } {
  const pane = { id: 'kana', title: TITLE }
  if (surfaces.length === 1 && surfaces[0] === 'mobile') return { ...pane, placement: 'full' }
  return surfaces.length > 0 && surfaces.every(surface => surface === 'terminal') ? { ...pane, backgroundColor: 'transparent' } : pane
}

export const register: Register = (on, options) => {
  const url = String(options.mcp_url ?? K.DEFAULT_URL)
  const server = String(options.server ?? 'auto').trim()
  K.configure(server, url)
  let blocked = ''
  const canStore = (key: string) => !K.usesDedicatedUrl() || key === 'terminal-theme'
  setLanguage(String(options.language ?? 'auto'))

  // Hold only our own server during an interactive connection. The host can
  // load MCP independently of hooks, so never put credentials in the URL.
  on('mcp.connect', ($, e, next) => {
    const message = blocked || K.connectionError(url, server, '')
    if (message && e.provider.plugin === PLUGIN && (e.server === 'kanaeru' || e.server === 'plugin:kana:kanaeru'))
      return { value: { isConnected: false, reason: 'failed', message } }
    return next(e)
  })

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'kana',
      description: t('Open Kana: /kana [workspace] · /kana inbox · /kana setup · /kana guide · /kana theme · /kana decide · /kana refresh · /kana link'),
      argumentHint: t('[workspace] | inbox | setup | guide | theme [name] | decide | refresh | link'),
    })
    // Session state survives /reload-plugins. Never replay a draft or a poll on a different endpoint.
    const previous = await read($, connectionAtom) || (await read($, wordsInAtom) ? K.DEFAULT_URL : '')
    blocked = K.connectionError(url, server, previous)
    if (blocked) {
      poll?.cancel()
      reviewPoll?.cancel()
      port = undefined
      $.ui.toast(blocked)
      return next(e)
    }
    await update($, connectionAtom, () => url)
    // Keep unsent Vision and message drafts. A runtime preview and any consent
    // belong to the previous connection and must be requested again.
    await update($, composerAtom, old => old?.kind === 'switch' ? null : old)
    icon = await $.fs.read(`${$.plugin.root}/.claude-plugin/icon.png`, { as: 'bytes' })
      .then(file => file.base64).catch(() => undefined)
    // Only an explicit request to open screens externally creates an HTML file.
    const screensFolder = async () => {
      const own = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA
      return own ? `${own}/screens` : undefined
    }
    const live = liveScreens({
      open: async () => {
        const found = await Promise.all(BROWSERS.map(path => $.fs.stat(path).then(() => path, () => undefined)))
        const browser = found.find(Boolean)
        if (!browser) return undefined
        const { token } = await $.process.open({ argv: browserArgs(browser) })
        return {
          send: text => $.process.send({ token, text }),
          receive: async () => {
            const piece = await $.process.read({ token })
            return 'text' in piece ? piece.text : undefined
          },
          // Its input ended, the browser goes, and its shell takes the profile away after it.
          close: () => $.process.end({ token }),
        }
      },
      after: (ms, work) => $.clock.after(ms, work),
    })
    port = {
      state: {
        screen: { get: () => read($, screenAtom), set: change => update($, screenAtom, change) },
        server: { get: () => read($, serverAtom), set: change => update($, serverAtom, change) },
        notice: { get: () => read($, noticeAtom), set: change => update($, noticeAtom, change) },
        busy: { get: () => read($, busyAtom), set: change => update($, busyAtom, change) },
        capability: { get: () => read($, capabilityAtom), set: change => update($, capabilityAtom, change) },
        sources: { get: () => read($, sourcesAtom), set: change => update($, sourcesAtom, change) },
        composer: { get: () => read($, composerAtom), set: change => update($, composerAtom, change) },
        drafts: { get: () => read($, draftsAtom), set: change => update($, draftsAtom, change) },
        seen: { get: () => read($, seenAtom), set: change => update($, seenAtom, change) },
        workspaceFilter: { get: () => read($, filterAtom), set: change => update($, filterAtom, change) },
        blueprintPage: { get: () => read($, pageAtom), set: change => update($, pageAtom, change) },
        blueprintSection: { get: () => read($, sectionAtom), set: change => update($, sectionAtom, change) },
        zoom: { get: () => read($, zoomAtom), set: change => update($, zoomAtom, change) },
        blueprintGroup: { get: () => read($, groupAtom), set: change => update($, groupAtom, change) },
        showsCards: { get: () => read($, showsCardsAtom), set: change => update($, showsCardsAtom, change) },
        screens: { get: () => read($, screensAtom), set: change => update($, screensAtom, change) },
        expanded: { get: () => read($, expandedAtom), set: change => update($, expandedAtom, change) },
        olderShown: { get: () => read($, olderShownAtom), set: change => update($, olderShownAtom, change) },
        blueprintFrom: { get: () => read($, blueprintFromAtom), set: change => update($, blueprintFromAtom, change) },
        openSteps: { get: () => read($, openStepsAtom), set: change => update($, openStepsAtom, change) },
        showEarlierSteps: { get: () => read($, showEarlierStepsAtom), set: change => update($, showEarlierStepsAtom, change) },
        layers: { get: () => read($, layersAtom), set: change => update($, layersAtom, change) },
        openTree: { get: () => read($, openTreeAtom), set: change => update($, openTreeAtom, change) },
        selection: { get: () => read($, selectionAtom), set: change => update($, selectionAtom, change) },
        workspaces: { get: () => read($, workspacesAtom), set: change => update($, workspacesAtom, change) },
        sessions: { get: () => read($, sessionsAtom), set: change => update($, sessionsAtom, change) },
        chat: { get: () => read($, chatAtom), set: change => update($, chatAtom, change) },
        turn: { get: () => read($, turnAtom), set: change => update($, turnAtom, change) },
        round: { get: () => read($, roundAtom), set: change => update($, roundAtom, change) },
        picks: { get: () => read($, picksAtom), set: change => update($, picksAtom, change) },
        review: { get: () => read($, reviewAtom), set: change => update($, reviewAtom, change) },
        blueprint: { get: () => read($, blueprintAtom), set: change => update($, blueprintAtom, change) },
        delivery: { get: () => read($, deliveryAtom), set: change => update($, deliveryAtom, change) },
        taskJourneys: { get: () => read($, taskJourneysAtom), set: change => update($, taskJourneysAtom, change) },
        gaps: { get: () => read($, gapsAtom), set: change => update($, gapsAtom, change) },
        wordsIn: { get: () => read($, wordsInAtom), set: change => update($, wordsInAtom, change) },
        sending: { get: () => read($, sendingAtom), set: change => update($, sendingAtom, change) },
      },
      // The engine omits app-only tools from the model's list. Only fixed
      // app operations chosen by this pane may use the app channel.
      mcp: (server, tool, args) => (HUMAN_ONLY_TOOLS as readonly string[]).includes(tool) ||
          (tool === 'kanaeru_get_contextual_ui' && args.paneReviews === true)
        ? $.mcp.call(server, tool, args, { asApp: true })
        : $.mcp.call(server, tool, args),
      connectKana: async () => {
        const connection = await $.mcp.connect('kanaeru')
        return connection.isConnected ? connection.server : undefined
      },
      top: () => $.ui.scroll({ in: 'kana', to: 'start' }).catch(() => undefined),
      tools: () => $.tool.list(),
      now: () => $.clock.now(),
      toast: text => $.ui.toast(text),
      notify: (text, options) => $.ui.notify(text, options),
      cancelNotify: key => $.ui.cancelNotify(key),
      storeGet: async key => canStore(key) ? $.store.get(key) : undefined,
      storeSet: async (key, value) => { if (canStore(key)) await $.store.set(key, value) },
      after: (ms, work) => {
        $.clock.after(ms, work)
      },
      live,
      openPage: async (page, name) => {
        const folder = await screensFolder()
        if (!folder) throw new Error(t('Claude Code gave this pane no folder to keep the page in.'))
        await $.fs.write(`${folder}/${name}.html`, page)
        const run = await $.process.run(['/usr/bin/open', `${folder}/${name}.html`])
        if (run.exitCode !== 0) throw new Error(run.stderr.trim().slice(0, 200))
      },
    }
    const P = port
    const savedTheme = await P.storeGet('terminal-theme')
    await update($, themeAtom, () => typeof savedTheme === 'string' && isTheme(savedTheme) ? savedTheme : 'default')
    // A press cut short by a reload is over: its button is the person's again.
    await P.state.sending.set(() => [])
    // A new language is taken up by a reload: "Show in English" pressed before it would hold the old one.
    await update($, showsOriginalAtom, () => false)
    showOriginal(false)
    const redraw = (isWorking: boolean) => update($, translatedAtom, last => ({ count: last.count + 1, isWorking }))
    const T = {
      // The person's own Claude account does the translating, on the smallest model.
      complete: async (request: { system: string; prompt: string; schema: Record<string, unknown> }) => {
        const reply = await $.model.complete({ model: 'haiku', effort: 'low', maxTokens: 16_000, timeoutMs: 120_000, ...request })
        return reply.isAnswered ? reply.text : undefined
      },
      now: P.now,
      storeGet: P.storeGet,
      storeSet: P.storeSet,
      redraw,
    }
    translate = () => P.after(0, () => void translateWanted(T).catch(() => undefined))
    await restoreTranslations(T)
    // A run cut short by a reload left the mark on.
    if ((await read($, translatedAtom)).isWorking) await redraw(false)
    const isReworded = await K.restore(P)
    // Claude Code draws a mod's status as a warning, and the band above the
    // prompt already says it. One left by an earlier version is taken back.
    $.ui.status(undefined)
    // Paint what was kept first; read the newest chat just after the start.
    if (isReworded) $.clock.after(2_000, () => void K.readAgain(P).catch(() => undefined))
    else if ((await read($, selectionAtom))?.kanaSessionId) $.clock.after(2_000, () => void K.catchUp(P))
    // A reply that was being followed when the mod reloaded is followed again.
    await K.resumeFollow(P)
    poll?.cancel()
    try {
      // Latest state stays fresh without the person asking.
      // A failed poll is let go: the next one reads again.
      poll = $.clock.every(POLL_MS, () => void K.poll(P).catch(() => undefined))
    } catch {
      poll = undefined
    }
    reviewPoll?.cancel()
    try {
      let checking = false
      reviewPoll = $.clock.every(REVIEW_MS, async () => {
        if (checking || port !== P) return
        checking = true
        try {
          const panes = await $.ui.panes()
          if (port === P && panes.some(pane => pane.id === 'kana' && pane.isShown && pane.isPlaced))
            await K.pollPendingReview(P)
        } catch {
          // A failed background read must leave the current review in place.
        } finally {
          checking = false
        }
      })
    } catch {
      reviewPoll = undefined
    }
    return next(e)
  })

  // ── The one command: /kana [workspace] | inbox | setup | guide | theme [name] | decide | refresh | link ────
  // Five commands (kana, kana-refresh, kana-decide, kana-link, kana-board)
  // crowded the slash menu; one command with a word after it says the same.

  on('command.run', { command: 'kana' }, async ($, e) => {
    const name = e.args.trim()
    const P = port
    if (!P) return { text: blocked || t('Kana is still starting. Try /kana again in a moment.') }
    const direct = /^send(?:\s+([\s\S]*))?$/i.exec(name)
    if (direct) {
      if (!PERSON_ORIGINS.includes(e.origin?.kind ?? '')) return { text: t('Send this message yourself in the Kana pane.') }
      const result = await K.send(P, direct[1] ?? '', 'prompt')
      return { text: result.isSent && !result.isMoved ? t('Sent to Kana.') : result.text, isTextDisplayOnly: true }
    }
    if (/^guide$/i.test(name)) return { text: sessionGuide(), isTextDisplayOnly: true }
    if (/^setup$/i.test(name)) return { text: [await K.setup(P), sessionGuide()].join('\n\n'), isTextDisplayOnly: true }
    const theme = /^theme(?:\s+(\S+))?$/i.exec(name)
    if (theme) {
      const choice = theme[1]?.toLowerCase()
      if (choice && isTheme(choice) && PERSON_ORIGINS.includes(e.origin?.kind ?? '')) {
        await P.storeSet('terminal-theme', choice)
        await update($, themeAtom, () => choice)
      }
      return { text: t('Terminal theme · {0}\n/kana theme default | tide | iris | matrix', await read($, themeAtom)) }
    }
    if (/^decide$/i.test(name)) return { text: await decisions(P), isTextDisplayOnly: true }
    if (/^decide\s/i.test(name)) return { text: t('Nothing was approved. Open the Kana pane to review and approve.'), isTextDisplayOnly: true }
    if (/^refresh$/i.test(name)) {
      await P.state.notice.set(() => '')
      await K.refresh(P)
      return { text: statusLine(await read($, selectionAtom), await read($, reviewAtom), await read($, turnAtom)) }
    }
    if (/^link$/i.test(name) && K.usesDedicatedUrl()) return { text: t('Open the workspace in your organization’s Kana app.') }
    if (/^link$/i.test(name))
      return { text: t("Open this in Claude chat, where Kana's card can show and approve everything: {0}", claudeChatLink(await read($, selectionAtom))) }
    const placed = await $.ui.open(paneFor(await $.session.surfaces()))
    const draft = await P.state.composer.get()
    if (draft?.kind === 'new' && draft.submittedLocale)
      return { text: t('This workspace may already exist. Retry the same request or check your workspaces before starting another.') }
    const create = /^new(?:\s+(.+))?$/i.exec(name)
    if (create) {
      await K.pickTarget(P, create[1] ?? '')
      return { text: t('Check the Vision description and agent before starting.') }
    }
    await P.state.sources.set(() => null)
    await P.state.composer.set(() => null)
    if (/^inbox$/i.test(name)) {
      await K.show(P, 'workspaces')
      await update($, filterAtom, () => '')
      await P.state.workspaces.set(() => null)
      await K.loadWorkspaces(P)
      await K.loadInbox(P)
      return { text: t('Inbox'), isTextDisplayOnly: true }
    }
    if (name) {
      const found = await K.findWorkspace(P, name)
      if (!found.chosen) {
        await K.show(P, 'workspaces')
        await update($, filterAtom, () => name)
        const list = found.candidates.map(item => `- ${item.title}`).join('\n')
        return { text: found.candidates.length ? t("Several workspaces match \"{0}\". Pick one in the Kana pane, or be more exact:\n{1}", name, list) : t('No workspace is named like "{0}".', name) }
      }
    } else if (!(await read($, selectionAtom))) {
      await K.show(P, 'workspaces')
      void K.loadWorkspaces(P)
    } else {
      void K.refresh(P)
    }
    // A phone draws no pane: what waits on the person comes as text instead.
    if (e.origin?.kind === 'bridge' && (await read($, selectionAtom))) return { text: await decisions(P) }
    const selection = await read($, selectionAtom)
    const line = statusLine(selection, await read($, reviewAtom), await read($, turnAtom))
    return {
      text: placed.isPlaced
        ? t('{0}. The Kana pane is open.', line)
        : t("{0}.\nCheck the Kana pane or type /kana decide to see pending reviews.", line),
    }
  })

  // ── Talk to Kana from the chat box: "@kana <message>" ──────────────────
  // Only the person's own Enter reaches Kana this way (the composer, the
  // Remote Control bridge, or the desktop app's host); a notification, a peer
  // or a plugin's prompt is left alone. The line never reaches the model.

  on('prompt.submit', async ($, e, next) => {
    const addressed = /^@kana\b[:,]?\s*([\s\S]*)$/i.exec(e.text.trim())
    if (!addressed || !PERSON_ORIGINS.includes(e.origin.kind)) return next(e)
    const P = port
    if (!P) return { drop: blocked || t('Kana is still starting. Send it again in a moment.') }
    const sent = await K.send(P, addressed[1] ?? '', 'prompt')
    // A dropped prompt is restored by the terminal after this hook returns.
    // Only clear our own delivered message. The user may already be typing.
    if (sent.isSent && e.origin.kind === 'composer' && !e.attachments?.length) {
      const submitted = e.text
      P.after(100, () => void (async () => {
        if ((await $.prompt.read()).text === submitted) await $.prompt.fill({ text: '', mode: 'replace' })
      })().catch(() => undefined))
    }
    return { drop: sent.isSent && !sent.isMoved ? t('Sent to Kana, not to Claude.') : sent.text }
  }).catch(($, e, next) => next.called || !/^@kana\b/i.test(e.text.trim()) || !PERSON_ORIGINS.includes(e.origin.kind)
    ? next(e) : { drop: t('Check the Kana pane before trying again.') })

  // ── The model never reaches the app-only decision tools ─────────────────

  on('tool.offer', ($, e, next) => (isHumanOnlyToolName(e.tool) ? { isOffered: false } : next(e))).catch(($, e, next) =>
    next.called ? next(e) : { isOffered: !isHumanOnlyToolName(e.tool) },
  )

  // Kana accepts a decision from Claude Code only on a call its engine made
  // for a mod, never on the model's. Another plugin's `$.mcp.call` is such a
  // call too, so only this mod's own presses reach the decision tools; a
  // plugin that relays what the model asks could otherwise carry it there.
  on('mcp.call', ($, e, next) =>
    (HUMAN_ONLY_TOOLS as readonly string[]).includes(e.tool) && next.origin.plugin !== PLUGIN
      ? { deny: 'Kana decisions are made by the person in the Kana pane.' }
      : next(e),
  ).catch(($, e, next) => (next.called ? next(e) : { deny: 'The Kana guard failed, so this call was held back.' }))

  on('tool.call', async ($, e, next) => {
    if (isHumanOnlyToolName(e.tool))
      return { deny: 'Kana decisions are made by the person in the Kana pane, never by the model.' }
    const ran = await next(e)
    // A Kana message the model sent shows up in the pane without waiting for
    // the poll. Nothing here may throw once the tool ran: the call is not
    // answered twice, and a failed refresh never touches the tool's result.
    try {
      if (port && /^mcp__.+__kanaeru_(send_message|answer_question_round|answer_understanding_gap)$/.test(e.tool))
        void K.loadChat(port).catch(() => undefined)
    } catch {
      // The refresh is a convenience; the poll reads the chat anyway.
    }
    return ran
  }).catch(($, e, next) => (next.called ? next(e) : { deny: 'The Kana guard failed, so this call was held back.' }))

  // ── The pane ─────────────────────────────────────────────────────────────

  on('ui.render', { component: 'Pane', requestId: 'kana' }, async ($, e) => blocked ? $.ui.resolve(e).Text({ children: blocked }) : drawKana($, elementsFor($.ui.resolve(e), e.surface, await read($, themeAtom)), e.surface, e.props))

  // A click or a key on a mockup's picture, from the sheet over it. The message comes from code: only numbers in range and short keys are taken.
  const heardOf = { run: -1, n: 0 }
  on('ui.message', async ($, e, next) => {
    const P = port
    if (e.requestId !== 'kana' || e.element !== 'screen-touch' || !P) return next(e)
    const data = e.data as { run?: unknown; heard?: unknown }
    if (typeof data?.run !== 'number' || !Array.isArray(data.heard)) return next(e)
    if (heardOf.run !== data.run) Object.assign(heardOf, { run: data.run, n: 0 })
    const groups = (await read($, blueprintAtom))?.drawing?.groups ?? []
    const id = groups[Math.min(await read($, groupAtom), groups.length - 1)]?.screenId
    for (const one of data.heard as { n?: unknown; x?: unknown; y?: unknown; key?: unknown }[]) {
      if (typeof one?.n !== 'number' || one.n <= heardOf.n) continue
      heardOf.n = one.n
      const isPoint = [one.x, one.y].every(at => typeof at === 'number' && at >= 0 && at <= 1)
      if (id && isPoint) void K.tryScreen(P, id, { kind: 'point', x: one.x as number, y: one.y as number })
      else if (id && typeof one.key === 'string' && one.key.length <= 12) void K.tryScreen(P, id, { kind: 'key', key: one.key })
    }
    return next(e)
  })

  // ── Band and widget-less surfaces ────────────────────────────────────────

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const selection = await read($, selectionAtom)
    if (blocked || !selection || e.props.hasSurvey) return next(e)
    const { Box, Text, Button } = elementsFor($.ui.resolve(e), e.surface, await read($, themeAtom))
    // Reading it draws the band again as translations land; it is drawn with the pane closed too.
    await read($, translatedAtom)
    showOriginal(await read($, showsOriginalAtom))
    const line = statusLine(selection, await read($, reviewAtom), await read($, turnAtom))
    if (hasWanted()) translate?.()
    return (
      <Box flexDirection="row" gap={1}>
        <Text dimColor wrap="truncate-end">{line}</Text>
        <Button key="open-kana" label={t('Open')} onPress={() => $.ui.open(paneFor([e.surface]))} />
      </Box>
    )
  })
}

type Els = ReturnType<EngineInterface['ui']['resolve']> & { issue?: { key: string; text: string } }

function inlineIssue({ Box, Text, issue }: Els, key: string) {
  return issue?.key === key ? <Box key={'issue-' + key}><Text color="warning">{issue.text}</Text></Box> : null
}

/** The surface's elements; a terminal's Text and Button in colours that read on any ground. */
function elementsFor(els: Els, surface: string, theme: string): Els {
  const colors = palette(theme)
  if (surface !== 'terminal') return els
  return {
    ...els,
    Box: props => els.Box(borderOnAnyGround(props, colors)),
    Text: props => els.Text(onAnyGround(props, colors)),
    Markdown: props => els.Markdown({ ...props, text: codeOnAnyGround(props.text) }),
    // A Button takes no colour, and its dim is the theme's: its brackets mark it instead.
    Button: ({ dimColor: _dim, ...props }) => els.Button(props),
  } as Els
}
type Selection = Parameters<typeof claudeChatLink>[0]
type Press = () => Promise<void>

/** The Blueprint kinds Kana draws a picture of. */
const PICTURE_TYPES: readonly string[] = [
  'user-journey', 'domain-model', 'architecture', 'state-machine', 'sequence-diagram',
  'data-model', 'tech-stack', 'intent-spec', 'quality-profile', 'api-contract',
]
/** The narrowest pane, in cells, that draws Kana's picture without being asked. */
const PICTURE_MIN_COLUMNS = 50

/** The pictures of the Blueprint just opened, read once while it still shows and has none: a mockup's screens, or Kana's own picture. */
async function drawPicture(P: Port, artifactId: string, { drawsPicture, showsScreens }: { drawsPicture: boolean; showsScreens: boolean }): Promise<void> {
  const held = await P.state.blueprint.get()
  if (!held || held.summary || held.artifactId !== artifactId || (await P.state.screen.get()) !== 'blueprint') return
  if (held.drawing?.groups.some(group => group.screenId)) return showsScreens ? K.loadScreen(P, drawsPicture) : undefined
  // A terminal already has a readable diagram when cards are available.
  if (!drawsPicture && held.drawing) return
  if ((!drawsPicture && !showsScreens) || !PICTURE_TYPES.includes(held.artifactType) || held.picture || held.pictureNote) return
  await K.loadPicture(P, !drawsPicture)
}

/** What stands where a pressed button was until Kana has it. */
function sendingLine(els: Els, key: string, label: string): unknown {
  const { Text } = els
  return <Text key={key} dimColor>{label}…</Text>
}

function backToTop({ Button }: Els, key: string) {
  return <Button key={'top-' + key} plain dimColor label={t('↑ Back to top')} onPress={act(P => P.top())} />
}

function visibleTurn(turn: KanaTurn | null, now: number) {
  return turn?.status === 'sending' && !isInFlight(turn, now) ? null : turn
}

function outgoingView(els: Els, turn: KanaTurn | null, chat: KanaChat | null) {
  const { Box, Text } = els
  if (turn?.status === 'machine_busy' && !turn.messageId)
    return <Text color="warning">{busyMachineHint(turn, chat)}</Text>
  const outgoing = pendingMessage(turn, chat)
  if (!outgoing) return null
  return (
    <Box key="outgoing" flexDirection="column" borderStyle="round" paddingX={1}>
      <Text bold>{t('You')} · {turn?.status === 'sending' ? t('Sending to Kana') : t('Sent to Kana.')}</Text>
      <Text>{outgoing.length > 220 ? outgoing.slice(0, 219) + '…' : outgoing}</Text>
    </Box>
  )
}

function browserReview(els: Els, url: string, key: string) {
  const { Link, Text, Box } = els
  return (
    <Box key={'web-' + key} flexDirection="column">
      {url ? <Link key={'review-' + key} label={t('Review in Kana')} href={url} /> : null}
      <Text dimColor>{t('Review this in Kana with the same account. Then refresh this pane.')}</Text>
    </Box>
  )
}

/** A status as a short coloured pill. */
function pill(els: Els, status: string, key: string): unknown {
  const { Text } = els
  const { label, tone } = statusPill(status)
  return <Text key={key} bold color={tone}>{tone === 'success' ? '✓ ' : tone === 'warning' ? '◉ ' : ''}{label}</Text>
}

/** The Review step where Kana takes up the Blueprints awaiting review (its id in the session's steps). */
const BLUEPRINT_REVIEW_STEP = 'bprev'

/** Rows Kana's question round takes, roughly, so a short pane can put it in the scroll instead. */
function roundRows(round: KanaRound | null): number {
  if (!round) return 0
  return 3 + round.questions.reduce((sum, question) => sum + 1 + (question.options.some(option => option.description) ? question.options.length : Math.ceil(question.options.length / 3)), 0)
}

/**
 * Kana's open question round, one question at a time: a tab per question
 * (marked once answered), the question with its options, a field for the
 * person's own words, and Send once every question has an answer. A question
 * Kana asks with no options is answered by the words alone; beside options the
 * words are optional and reach her as a note.
 */
function roundView(els: Els, round: KanaRound, chosen: KanaPicks | null): unknown {
  const { Box, Text, Button, Input } = els
  if (inFlight.includes(K.pressKey.round(round))) return sendingLine(els, 'round-sending', t('Sending your answers'))
  const picks = chosen?.picks ?? {}
  const notes = chosen?.notes ?? {}
  const at = Math.max(0, Math.min(chosen?.at ?? 0, round.questions.length - 1))
  const question = round.questions[at]!
  const isListed = question.options.some(option => option.description)
  const hasOptions = question.options.length > 0
  const left = round.questions.filter(item => !isQuestionAnswered(item, picks, notes)).length
  const isLast = at === round.questions.length - 1
  const saves = chosen?.saves ?? 0
  const field = isLast && saves ? `saved-${saves}-note-${question.id}` : `note-${question.id}`
  return (
    <Box key="round" flexDirection="column" gap={1} borderStyle="round" borderColor="claude" paddingX={1}>
      <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" columnGap={1}>
        <Text bold color="claude">{round.questions.length > 1 ? t('Kana asks {0} questions', round.questions.length) : t('Kana asks')}</Text>
        {backToTop(els, 'round')}
      </Box>
      {round.questions.length > 1 && (
        <Box key="round-tabs" flexDirection="row" flexWrap="wrap" columnGap={2}>
          {round.questions.map((item, index) => {
            const done = isQuestionAnswered(item, picks, notes)
            const label = say(item.header) || t('Question {0}', index + 1)
            return (
              <Button key={`round-tab-${item.id}`} plain label={`${index + 1} ${label}${done ? t(', answered') : ''}`} onPress={act(P => K.showQuestion(P, index))}>
                {index === at
                  ? <Text backgroundColor="claude" color="inverseText" bold> {index + 1} {label}{done ? ' ✓' : ''} </Text>
                  : <Text {...(done ? { color: 'success' } : { dimColor: true })}>{index + 1} {label}{done ? ' ✓' : ''}</Text>}
              </Button>
            )
          })}
        </Box>
      )}
      <Box key={`q-${question.id}`} flexDirection="column" gap={1}>
        <Text bold>{question.header ? `${say(question.header)}: ` : ''}{say(question.question)}{question.multiSelect ? <Text dimColor>{t(' · pick any')}</Text> : null}</Text>
        {hasOptions && (
          <Box flexDirection={isListed ? 'column' : 'row'} flexWrap="wrap" columnGap={2}>
            {question.options.map(option => {
              const isPicked = (picks[question.id] ?? []).includes(option.id)
              return (
                <Button key={`o-${question.id}-${option.id}`} plain onPress={act(P => K.pick(P, question.id, option.id))}>
                  {isPicked ? '● ' : '○ '}{say(option.label)}{option.description ? <Text dimColor> {say(option.description)}</Text> : null}
                </Button>
              )
            })}
          </Box>
        )}
        <Input key={field} label={hasOptions ? t('Your own words (optional)') : t('Your answer')}
          placeholder={hasOptions ? t('Add a note for Kana') : t('Type your answer')} value={chosen?.seed[question.id] ?? ''}
          submitLabel={t(isLast ? 'save' : 'next')}
          onInput={value => void act(P => K.note(P, round, at, saves, value))()}
          onSubmit={value => void act(P => K.note(P, round, at, saves, value, true))()} />
      </Box>
      {inlineIssue(els, K.pressKey.round(round))}
      <Box key="round-actions" flexDirection="row" flexWrap="wrap" gap={1}>
        {!isLast && <Button key="round-next" label={t('Next question')} onPress={act(P => K.showQuestion(P, at + 1))} />}
        {left === 0
          ? <Button key="answer" label={t('Send my answers')} variant="primary" onPress={act(P => K.answerRound(P))} />
          : <Text key="answer-waits" dimColor>{left === 1 ? t('1 question still needs an answer before you can send.') : t('{0} questions still need an answer before you can send.', left)}</Text>}
      </Box>
    </Box>
  )
}

/** On what the person approves, while it is shown translated. */
function translatedNote(els: Els, key: string, original: string): unknown {
  const { Text } = els
  return !isTranslated(original)
    ? null
    : <Text key={key} dimColor>{t("Translated by Claude. What you decide on is Kana's original: use Show in English to read it.")}</Text>
}

/** One decision on its own card: the press sits by its title, what it approves under it. */
function decisionCard(els: Els, review: KanaReview, action: KanaHumanAction, index: number, decisionLink?: string, openTask?: Press): unknown {
  const { Box, Text, Button, Markdown, Link } = els
  const messageId = review.messageId
  if (!messageId || !canDecide(action)) {
    return (
      <Box key={`a-${action.action}-${action.targetId}`} flexDirection="column">
        <Text>
          <Text dimColor>○ </Text>{decisionTitle(action.title, say)}
          <Text dimColor> · {action.status === 'blocked' ? (action.disabledReason ? t('Not yet possible: {0}', say(action.disabledReason)) : t('Not yet possible.')) : t('Kana did not show this decision for review.')}</Text>
        </Text>
      </Box>
    )
  }
  const key = K.pressKey.decision(action)
  if (openTask) return (
    <Button key={'review-' + action.targetId} label={t('Review Journeys')} onPress={openTask} />
  )
  return (
    <Box key={`a-${action.action}-${action.targetId}`} flexDirection="column" gap={1} borderStyle="round" borderColor="warning" paddingX={1}>
      <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" gap={1}>
        <Text bold>{decisionTitle(action.title, say)}</Text>
        {backToTop(els, `a-${action.action}-${action.targetId}`)}
        {/* Bound to the decision as drawn: its key names it and its digest,
            and the press sends exactly what this card shows. */}
        {decisionLink !== undefined ? browserReview(els, decisionLink, key) : inFlight.includes(key)
          ? (sendingLine(els, `${key}-sending`, t('Preparing: {0}', tr(action.buttonLabel))) as never)
          : action.confirmUrl ? <Button key={'refresh-' + key} label={t('Refresh review')} onPress={act(K.loadReview)} />
          : <Button key={key} label={tr(action.buttonLabel)} variant="primary"
              onPress={act(P => K.decide(P, { source: { conversationId: review.conversationId, kanaSessionId: review.kanaSessionId, messageId }, action }))} />}
      </Box>
      {inlineIssue(els, key)}
      {action.confirmUrl && <Link key={'confirm-' + key} href={action.confirmUrl} label={t('Review and confirm in your browser')} />}
      {decisionLink === undefined && <Text dimColor>{action.confirmUrl ? t('Nothing recorded yet. Refresh after confirming.') : t('Review the details before approving.')}</Text>}
      {translatedNote(els, 'decision-translated', action.review) as never}
      {pages(action.review).map((part, i) => <Markdown key={`ar-${index}-${i}`} text={sayMarkdown(part)} />)}
    </Box>
  )
}

/** A Blueprint as one row: its name and revision, its status pill, the press that opens it. */
type TreeView = {
  open: ReadonlySet<string>
  journeys: Record<string, KanaTaskJourneys>
  toggle: (node: string, task?: { outcomeId: string; taskId: string }) => Press
  openBlueprint: (artifactId: string, outcomeId: string) => Press
  /** Kana's open questions, by Outcome id. */
  gaps: Record<string, KanaGap[]>
  answer: (gap: KanaGap, words: string) => Press
}

const plural = (count: number, one: 'question' | 'task' | 'scenario' | 'Blueprint') => t(count === 1 ? `{0} ${one}` : `{0} ${one}s`, count)

/**
 * An Outcome's tree under its row on the home: its tasks, each task's
 * journeys, each journey's scenarios and the Blueprints it draws on, and
 * the Outcome's Blueprints in all. Each Blueprint opens the reader.
 */
function outcomeTree(els: Els, outcome: KanaOverviewOutcome | undefined, view: TreeView): unknown {
  const { Box, Text, Button } = els
  const gaps = outcome ? view.gaps[outcome.outcomeId] ?? [] : []
  if (!outcome || (!outcome.tasks.length && !outcome.blueprints.length && !gaps.length)) return null
  const node = `o-${outcome.outcomeId}`
  const gapNode = `q-${outcome.outcomeId}`
  const gapsOpen = view.open.has(gapNode)
  const isOpen = view.open.has(node)
  const twisty = (open: boolean) => (open ? '▾' : '▸')
  const summary = [outcome.tasks.length ? plural(outcome.tasks.length, 'task') : '', outcome.blueprints.length ? plural(outcome.blueprints.length, 'Blueprint') : ''].filter(Boolean).join(' · ')
  const bpOf = (artifactId: string) => view.openBlueprint(artifactId, outcome.outcomeId)
  const allNode = `b-${outcome.outcomeId}`
  return (
    <Box key={`tree-${outcome.outcomeId}`} flexDirection="column" paddingLeft={2}>
      {gaps.length > 0 && (
        <Button key={`tree-${gapNode}`} plain label={t("{0} Kana's {1} on {2}", gapsOpen ? t('Close') : t('Open'), plural(gaps.length, 'question'), say(outcome.name))} onPress={view.toggle(gapNode)}>
          <Text color="warning" bold>{gapsOpen ? '▾' : '▸'} ◉ {t(gaps.length === 1 ? '{0} question waits on you' : '{0} questions wait on you', gaps.length)}</Text>
        </Button>
      )}
      {gapsOpen && gaps.map((gap, index) => gapCard(els, gap, index, view.answer) as never)}
      <Button key={`tree-${node}`} plain label={t('{0} {1}: {2}', isOpen ? t('Close') : t('Open'), say(outcome.name), summary)} onPress={view.toggle(node)}>
        <Text dimColor>{twisty(isOpen)} {summary}</Text>
      </Button>
      {isOpen && (
        <Box flexDirection="column" paddingLeft={2}>
          {outcome.tasks.map(task => {
            const taskNode = `t-${task.taskId}`
            const taskOpen = view.open.has(taskNode)
            const taskRead = view.journeys[task.taskId]
            const look = STOP_LOOK(task.status)
            return (
              <Box key={`task-${task.taskId}`} flexDirection="column">
                <Button key={`tree-${taskNode}`} plain label={t('{0} task {1}, {2}', taskOpen ? t('Close') : t('Open'), say(task.name), tr(task.status))} onPress={view.toggle(taskNode, { outcomeId: outcome.outcomeId, taskId: task.taskId })}>
                  {twisty(taskOpen)} {taskRead?.label ? `${taskRead.label} ` : ''}{say(task.name)}{'  '}<Text color={look.color} {...(look.color ? {} : { dimColor: true })}>{phaseLabel(task.status)}</Text>
                </Button>
                {taskOpen && taskRead && (
                  <Box flexDirection="column" paddingLeft={2}>
                    {taskRead.journeys.length === 0 && <Text dimColor>{t('No journey yet.')}</Text>}
                    {taskRead.journeys.map((journey, index) => {
                      const journeyNode = `j-${task.taskId}-${index}`
                      const journeyOpen = view.open.has(journeyNode)
                      return (
                        <Box key={`journey-${task.taskId}-${index}`} flexDirection="column">
                          <Button key={`tree-${journeyNode}`} plain label={t('{0} journey {1}: {2}', journeyOpen ? t('Close') : t('Open'), index + 1, say(journey.label))} onPress={view.toggle(journeyNode)}>
                            {twisty(journeyOpen)} J{index + 1} {say(journey.label)}{'  '}<Text dimColor>{plural(journey.criteria.length, 'scenario')}{journey.blueprintTypes.length ? ` · ${plural(journey.blueprintTypes.length, 'Blueprint')}` : ''}</Text>
                          </Button>
                          {journeyOpen && (
                            <Box flexDirection="column" paddingLeft={2}>
                              {journey.criteria.map((line, at) => <Text key={`ac-${task.taskId}-${index}-${at}`}>S{at + 1}. {say(line)}</Text>)}
                              {journey.criteria.length === 0 && <Text dimColor>{t('No scenario yet.')}</Text>}
                              {journey.blueprintTypes.map(type => {
                                const found = blueprintsOfType(outcome.blueprints, type)[0]
                                return found
                                  ? blueprintRow(els, found, bpOf, `bp-${found.artifactId}-${task.taskId}-${index}`) as never
                                  : <Text key={`bp-missing-${task.taskId}-${index}-${type}`} dimColor>{artifactTypeLabel(type)}{t(' · not written yet')}</Text>
                              })}
                            </Box>
                          )}
                        </Box>
                      )
                    })}
                    {taskRead.criteria.length > 0 && (
                      <Box flexDirection="column">
                        <Text dimColor>{t('Other acceptance criteria')}</Text>
                        {taskRead.criteria.map((line, at) => <Text key={`ac-${task.taskId}-x-${at}`}>• {say(line)}</Text>)}
                      </Box>
                    )}
                  </Box>
                )}
              </Box>
            )
          })}
          {outcome.blueprints.length > 0 && (
            <Box key={`all-bp-${outcome.outcomeId}`} flexDirection="column">
              <Button key={`tree-${allNode}`} plain label={t('{0} all Blueprints of {1}', view.open.has(allNode) ? t('Close') : t('Open'), say(outcome.name))} onPress={view.toggle(allNode)}>
                {twisty(view.open.has(allNode))}{t(' All Blueprints ')}<Text dimColor>· {outcome.blueprints.length}</Text>
              </Button>
              {view.open.has(allNode) && (
                <Box flexDirection="column" paddingLeft={2}>
                  {byWaiting(outcome.blueprints).map(bp => blueprintRow(els, bp, bpOf, `bp-${bp.artifactId}-all`) as never)}
                </Box>
              )}
            </Box>
          )}
        </Box>
      )}
    </Box>
  )
}

/**
 * One of Kana's questions: what she asks and why, her suggested answers as
 * presses (her pick first), and a field for the person's own words.
 */
function gapCard(els: Els, gap: KanaGap, index: number, answer: (gap: KanaGap, words: string) => Press): unknown {
  const { Box, Text, Button, Input } = els
  const picks = [...gap.suggestions].sort((a, b) => Number(b.isRecommended) - Number(a.isRecommended))
  return (
    <Box key={`gap-${gap.gapId}`} flexDirection="column" gap={1} borderStyle="round" borderColor="warning" paddingX={1}>
      <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" columnGap={1}>
        <Text bold>{index + 1}. {say(gap.question)}</Text>
        {backToTop(els, `gap-${gap.gapId}`)}
      </Box>
      {gap.description ? <Text dimColor>{say(gap.description)}</Text> : null}
      {gap.context ? <Text dimColor>{t('What it changes: ')}{say(gap.context)}</Text> : null}
      {inlineIssue(els, K.pressKey.gap(gap.outcomeId, gap.gapId))}
      {inFlight.includes(K.pressKey.gap(gap.outcomeId, gap.gapId))
        ? (sendingLine(els, `gap-sending-${gap.gapId}`, t('Sending your answer to Kana')) as never)
        : gap.answerRoute === 'client'
        ? (
          <Box flexDirection="column">
            {picks.map((pick, at) => (
              <Button key={`gap-${gap.gapId}-${at}`} label={pick.isRecommended ? t('{0} (Kana recommends)', say(pick.text)) : say(pick.text)}
                {...(pick.isRecommended ? { variant: 'primary' as const } : {})} onPress={answer(gap, pick.text)} />
            ))}
            <Input key={`gap-own-${gap.gapId}`} label={t('Or your own answer')} placeholder={t('Type it and press Enter')} submitLabel={t('answer')}
              onSubmit={value => answer(gap, value)()} />
          </Box>
        )
        : <Text dimColor>{t('Kana takes this one in her chat: answer with @kana.')}</Text>}
    </Box>
  )
}

function blueprintRow(els: Els, bp: KanaBlueprintRow, openBlueprint: (artifactId: string) => Press, key = `bp-${bp.artifactId}`, total?: number): unknown {
  const { Button, Text } = els
  const { label, tone } = statusPill(bp.status)
  return (
    <Button key={key} plain onPress={openBlueprint(bp.artifactId)}>
      {say(bp.title)}{total ? ' · ' + total : ''}{bp.version ? ' v' + bp.version : ''}{'  '}{inFlight.includes(K.pressKey.open(bp.artifactId))
        ? <Text dimColor>{t('Opening the Blueprint')}…</Text>
        : bp.status && <Text bold color={tone}>{tone === 'success' ? '✓ ' : tone === 'warning' ? '◉ ' : ''}{label}</Text>}
      {bp.phase === 'baseline' ? <Text dimColor>{t(' · baseline')}</Text> : null}
    </Button>
  )
}

/** Waiting Blueprints first, then the rest in the order Kana gave. */
const byWaiting = (blueprints: readonly KanaBlueprintRow[]) =>
  [...blueprints.filter(bp => bp.status === 'pending-review'), ...blueprints.filter(bp => bp.status !== 'pending-review')]

/** The Overview: where the Outcome stands, what waits on the person, the Blueprints, and the conversation. */
/** `planning` as a person reads it: Planning. */
function sessionName(session: KanaSession): string {
  const type = session.sessionType.replace(/[-_]+/g, ' ')
  return type ? tr(type[0]!.toUpperCase() + type.slice(1)) : t('Session')
}

/**
 * A session's own steps (a Planning session first): how far it is, the step
 * Kana is on, every step by its group with the earlier finished ones folded,
 * and under a step what Kana said in it. The step that waits on the person
 * holds the question or decision itself, so it is answered where it is read.
 */
/** How a session in the row stands, as Kana's web app marks it. */
const STOP_LOOK = (status: string): { mark: string; color: string | undefined; word: string } =>
  status === 'completed' ? { mark: '✓', color: 'success', word: t('done') }
    : status === 'active' ? { mark: '●', color: 'suggestion', word: t('open') }
      : status === 'needs-reopen' ? { mark: '⏸', color: 'warning', word: t('paused, resumes when you write') }
        : status === 'failed' ? { mark: '✗', color: 'error', word: t('failed') }
          : { mark: '○', color: undefined, word: tr(status) }

/**
 * Who said what, as bubbles: Kana's in her colour, the person's as "You",
 * oldest first: the newest three, plus the older ones the person asked for.
 */
const NEWEST_SHOWN = 3
const OLDER_STEP = 5
function saidView(els: Els, key: string, parts: readonly StepWords[], older: number, expanded: readonly string[]): unknown[] {
  const { Box, Text, Button, Markdown } = els
  const ordered = [...parts].sort((x, y) => x.createdAt.localeCompare(y.createdAt))
  return ordered.slice(-(NEWEST_SHOWN + older)).map((part, index) => {
    const full = readableReply(part.text).text.slice(0, 20_000)
    const cut = expanded.includes(part.messageId) ? { text: full, hidden: 0 } : messagePreview(full)
    const tone = part.sender === 'kana' ? 'claude' : 'suggestion'
    return (
      <Box key={part === ordered.at(-1) ? 'said-latest-' + key : `said-${key}-${part.messageId}-${index}`} flexDirection="column" borderStyle="round" borderColor={tone} borderDimColor paddingX={1}>
        <Text><Text bold color={tone}>{part.sender === 'kana' ? part.senderName || 'Kana' : t('You')}</Text><Text dimColor> · {part.createdAt.slice(0, 16).replace('T', ' ')}</Text></Text>
        <Markdown key={`said-md-${key}-${part.messageId}-${index}`} text={sayMarkdown(cut.text, part.isWriting && cut.hidden === 0)} />
        {cut.hidden > 0 ? <Button key={`said-more-${key}-${part.messageId}-${index}`} label={t(cut.hidden === 1 ? 'Show all ({0} more line)' : 'Show all ({0} more lines)', cut.hidden)} dimColor onPress={toggleExpanded(part.messageId)} /> : null}
      </Box>
    )
  })
}

/** Under the newest message while Kana works on her reply. */
/** Kana's face and a short line, the way the Kana UI marks her at work. */
function kanaLine(els: Els, key: string, text: string): unknown {
  const { Box, Image, Text } = els
  return (
    <Box key={key} flexDirection="row" gap={1} alignItems="center">
      {icon && <Image source={{ png: icon }} columns={2} rows={1} alt="" />}
      <Text color="claude">{text}</Text>
    </Box>
  )
}

/** With how long the reply has run and, once its text stops growing, for how long. */
function workingLine(els: Els, key: string, chat: KanaChat | null): unknown {
  const { Box, Text } = els
  const { working, quiet } = replyClocks(chat)
  const line = kanaLine(els, `working-${key}`, t('Kana is working…{0}', working ? t(' · {0} on this reply', working) : ''))
  if (!quiet) return line
  return (
    <Box key={`working-quiet-${key}`} flexDirection="column">
      {line as never}
      <Text dimColor>{t("No new text for {0}. Kana's turn is still open; tools and helpers don't show here.", quiet)}</Text>
    </Box>
  )
}

/**
 * While Kana holds messages older than the pane has read, a press reads the
 * page before them. Kana pages a session's messages by size, so a long
 * session's earlier talk is reached only this way.
 */
function earlierButton(els: Els, chat: KanaChat | null): unknown {
  const { Button } = els
  return chat?.earlierCursor ? <Button key="chat-earlier" label={t('Load earlier messages')} dimColor onPress={act(K.loadEarlier)} /> : null
}

/** Above a thread's messages while older ones are hidden: each press shows the next few. */
function olderButton(els: Els, thread: string, count: number, older: number): unknown {
  const { Button } = els
  const hidden = count - NEWEST_SHOWN - older
  if (hidden <= 0) return null
  const next = Math.min(OLDER_STEP, hidden)
  const label = hidden > next
    ? t(next === 1 ? 'Show {0} older message ({1} more)' : 'Show {0} older messages ({1} more)', next, hidden)
    : t(next === 1 ? 'Show {0} older message' : 'Show {0} older messages', next)
  return <Button key={`said-older-${thread}`} label={label} dimColor onPress={showOlder(thread)} />
}

/** The session's steps as the pane shows them: settled where the server lags, and following Kana's reply. */
function stepsNow(session: KanaSession, chat: KanaChat | null, review: KanaReview | null, replying: boolean, sessions: readonly KanaSession[]) {
  const outcomePhase = review?.outcomeId === session.outcomeId ? review?.phase : undefined
  return followReply(settleFinished(settleTalk(session.steps!, chat), session.status, outcomePhase, handedOff(session, sessions)), chat, replying)
}

/** The step Kana's question and decisions sit under: the one whose message asked, else the one she is on. */
const asksStep = (steps: ReturnType<typeof stepsNow>, chat: KanaChat | null, round: KanaRound | null, review: KanaReview | null) =>
  stepOfMessage(steps, chat, round?.messageId ?? (review?.actions.some(canDecide) ? review.messageId : undefined))
  ?? (looseWords(chat).length ? looseStep(steps, chat) : currentStep(steps))

// A pending Kana reply can have no words yet. Keep the last visible message
// open even when it belongs to a completed step and the next step is idle.
function newestWordsStep(steps: ReturnType<typeof stepsNow>, chat: KanaChat | null) {
  const newest = [...(chat?.messages ?? [])].reverse().find(message => message.text.trim())
  if (!newest) return undefined
  return stepOfMessage(steps, chat, newest.id) ?? looseStep(steps, chat)
}

function sessionStepsView(els: Els, view: {
  jumpToTask: (action: KanaHumanAction) => Press | undefined
  decisionLink?: string
  session: KanaSession
  /** The workspace's sessions, which show whether a Task planning started its task. */
  sessions: readonly KanaSession[]
  chat: KanaChat | null
  review: KanaReview | null
  round: KanaRound | null
  picks: KanaPicks | null
  openSteps: string[]
  showEarlier: boolean
  expanded: string[]
  olderShown: Record<string, number>
  /** Kana is working on a reply: drawn under the newest message. */
  replying: boolean
  openBlueprint: (artifactId: string) => Press
}): unknown {
  const { Box, Text, Button, Progress } = els
  const isExpanded = (id: string) => view.expanded.includes(id)
  const steps = stepsNow(view.session, view.chat, view.review, view.replying, view.sessions)
  const words = wordsByStep(view.chat)
  const decisions = view.review ? view.review.actions.filter(canDecide) : []
  // This session's own question round and decisions sit under the step whose
  // message asked, whatever status the server gives it: Kana asks at steps it
  // still reports as pending, and the pane shows one screen at a time, so the
  // Overview is no place to send the person to act on this session.
  const hasAsks = Boolean(view.round) || decisions.length > 0
  const asksHome = asksStep(steps, view.chat, view.round, view.review)
  const shown = stepsView(steps, { showEarlier: view.showEarlier, newestStepId: newestStepId(view.chat), asksStepId: hasAsks ? asksHome?.id : undefined })
  const rail = groupRail(steps)
  const unmarked = noProgress(steps)
  const current = shown.current
  // A blocked Start belongs to the waiting step, even when Kana's last reply
  // belongs to the quiz. Keep it out of the list of actionable decisions.
  const blockedStart = view.session.sessionType === 'review' && current?.id === 'start' &&
    current.status === 'waiting' && view.review?.phase === 'review'
    ? view.review.actions.find(action => action.action === 'approve-execution' &&
      action.outcomeId === view.session.outcomeId && action.status === 'blocked')
    : undefined
  // Messages with no step (a session from before Kana marked steps) sit under
  // the step Kana is on, else the step of her newest message, else the first.
  const loose = looseWords(view.chat)
  const looseHome = loose.length ? looseStep(steps, view.chat) : undefined
  const focus = current ?? looseHome
  // The step in focus reads open, and the ones that hold Kana's reply in
  // progress or something waiting; the person's own press on a step wins.
  const isOpen = (id: string) => chosenOpen(view.openSteps, id) ??
    (id === focus?.id || id === workingHome?.id || id === wordsHome?.id || (hasAsks && id === asksHome?.id) || (waitingBlueprints.length > 0 && id === blueprintHome?.id))
  const groupColor = (name: string) => {
    const first = steps.steps.find(step => step.group === name)
    return first ? stepLook(view.session.sessionType, first).color : undefined
  }
  const toggle = (id: string) => act(P => P.state.openSteps.set(choices => chooseOpen(choices, id, !isOpen(id))))
  // The Outcome's proposed Blueprints sit under the step where Kana takes them
  // up: waiting ones first, then the reviewed ones with their status, so the
  // step never goes blank once the person approves them. A session with no
  // such step shows only the waiting ones, under the step Kana is on. The step
  // reads open while any waits, so the rows show without a press.
  const proposed = byWaiting((view.review?.blueprints ?? []).filter(bp => bp.phase !== 'baseline'))
  const waitingBlueprints = proposed.filter(bp => bp.status === 'pending-review')
  const reviewStep = steps.steps.find(step => step.id === BLUEPRINT_REVIEW_STEP)
  const listedBlueprints = reviewStep ? proposed : waitingBlueprints
  const blueprintHome = listedBlueprints.length ? (reviewStep ?? asksHome) : undefined
  // A step reads waiting when Kana yields for the person or for outside work
  // alike, so waiting alone never says she asked something.
  const asks = { round: view.round, decisions }
  const currentLook = current ? stepLook(view.session.sessionType, current) : undefined
  // Kana's own working time and the session's whole time, as of the last read.
  const clocks = view.chat ? sessionClocks(view.session.startedAt, view.session.completedAt, view.chat, view.chat.readAt) : {}
  const clockLine = [clocks.working && t('Kana working {0}', clocks.working), clocks.total && t('{0} in all', clocks.total)].filter(Boolean).join(' · ')

  // A coloured chip: the kind of step, or how it stands.
  const chip = (key: string, words: string, tone: string | undefined) =>
    tone ? <Text key={key} backgroundColor={tone} color="inverseText"> {words} </Text> : <Text key={key} dimColor> {words} </Text>

  const olderOf = (thread: string) => view.olderShown[thread] ?? 0
  const thread = (key: string, parts: StepWords[]) => [olderButton(els, key, parts.length, olderOf(key)), ...saidView(els, key, parts, olderOf(key), view.expanded)]
  const newestHome = newestWordsStep(steps, view.chat)
  const wordsHome = view.replying || !current || newestHome?.status === 'done' ? newestHome : undefined
  // Once that step is finished and another runs, Kana is at work there, with nothing said yet.
  const hasMovedOn = current?.status === 'active' && (wordsHome?.status === 'done' || wordsHome?.status === 'skipped')
  const workingHome = view.replying ? ((hasMovedOn ? undefined : wordsHome) ?? current ?? looseHome) : undefined

  const row = (step: KanaStep) => {
    const look = stepLook(view.session.sessionType, step)
    const time = stepTime(step)
    const open = isOpen(step.id)
    const own = (words.get(step.id) ?? []).length
    const holdsLoose = step.id === looseHome?.id
    const count = own + (holdsLoose ? loose.length : 0)
    const isQuiet = step.status === 'pending' || step.status === 'skipped'
    const isNow = step.id === current?.id
    const holdsAsks = step.id === asksHome?.id
    const holdsBlueprints = step.id === blueprintHome?.id
    const under = step.status === 'active' ? t('Working now') : step.status === 'waiting' ? t('Waiting') : isQuiet && look.hint ? look.hint : ''
    const card = (
      <Button key={`step-press-${step.id}`} plain label={`${say(step.title)}, ${statusWord(step.status)}`} onPress={toggle(step.id)}>
        <Box flexDirection="row" gap={1} {...(isNow ? { borderStyle: 'round', borderColor: step.status === 'waiting' ? 'claude' : 'suggestion', paddingX: 1 } : { paddingX: 1 })}>
          {chip(`tile-${step.id}`, look.glyph, look.color)}
          <Box flexDirection="column" flexGrow={1} flexShrink={1}>
            <Text wrap="truncate-end" {...(isNow || holdsLoose ? { bold: true } : {})}>{say(step.title)}</Text>
            {under ? <Text wrap="truncate-end" color={step.status === 'active' ? 'suggestion' : step.status === 'waiting' ? 'claude' : undefined} {...(isQuiet ? { dimColor: true } : {})}>{under}</Text> : null}
          </Box>
          <Text dimColor>{count && !open ? t('{0} msg  ', count) : ''}{time}</Text>
          <Text color={STATUS_COLOR[step.status]} {...(STATUS_COLOR[step.status] ? {} : { dimColor: true })}>{STATUS_MARK[step.status]}</Text>
        </Box>
      </Button>
    )
    if (!open) return card
    return (
      <Box key={`step-${step.id}`} flexDirection="column" gap={1}>
        {card}
        <Box key={`step-open-${step.id}`} flexDirection="column" gap={1} paddingLeft={4} paddingRight={1}>
          {isNow && blockedStart && view.review ? (
            <Box key="start-blocked" flexDirection="column" borderStyle="round" borderColor="warning" paddingX={1}>
              {/\bquizPassed\b/.test(blockedStart.disabledReason ?? '') ? (
                <Text>{t('The quiz result still needs confirmation. After passing, open Start Outcome in Kana. Check the result and runtime before starting. Then refresh this pane.')}</Text>
              ) : null}
              {decisionCard(els, view.review, blockedStart, 0) as never}
            </Box>
          ) : null}
          {thread(step.id, words.get(step.id) ?? []) as never}
          {holdsLoose && step.id !== TALK_STEP_ID ? <Text key={`loose-note-${step.id}`} dimColor>{t(loose.length === 1 ? "Kana didn't link this message to a step, so it shows here." : "Kana didn't link these messages to a step, so the newest show here.")}</Text> : null}
          {holdsLoose ? (thread(`loose-${step.id}`, loose) as never) : null}
          {step.id === workingHome?.id ? (workingLine(els, step.id, view.chat) as never) : null}
          {isNow && step.status === 'open' && step.id !== TALK_STEP_ID ? <Text key={`at-rest-${step.id}`} dimColor>{t("Kana isn't replying right now. This step is still open.")}</Text> : null}
          {holdsBlueprints ? (
            <Box key={`step-bps-${step.id}`} flexDirection="column">
              {waitingBlueprints.length
                ? <Text bold color="warning">{waitingBlueprints.length === 1 ? t('Blueprint awaiting your review') : t('{0} Blueprints awaiting your review', waitingBlueprints.length)}</Text>
                : <Text bold>{t('Blueprints reviewed')}</Text>}
              {listedBlueprints.map(bp => blueprintRow(els, bp, view.openBlueprint, `step-bp-${bp.artifactId}`) as never)}
            </Box>
          ) : null}
          {!count && !isNow && !holdsBlueprints ? <Text dimColor>{isQuiet ? t('Not started yet.') : t('Kana kept no message for this step.')}</Text> : null}
          {holdsAsks && asks.round ? (roundView(els, asks.round, view.picks) as never) : null}
          {holdsAsks && view.review ? (asks.decisions.map((action, index) => decisionCard(els, view.review!, action, index, view.decisionLink, view.jumpToTask(action))) as never) : null}
        </Box>
      </Box>
    )
  }

  const railTone = (group: RailGroup) => (group.state === 'waiting' ? 'claude' : group.state === 'current' ? 'suggestion' : group.state === 'done' ? 'success' : undefined)

  return (
    <Box key="steps" flexDirection="column" gap={1}>
      <Box key="steps-head" flexDirection="column" borderStyle="round" borderColor="promptBorder" paddingX={1}>
        <Box flexDirection="row" justifyContent="space-between">
          <Text bold>{sessionName(view.session)}</Text>
          <Text dimColor>{unmarked ? t('{0} steps', shown.total) : t('{0} of {1} steps done', shown.done, shown.total)}</Text>
        </Box>
        <Box key="steps-rail" flexDirection="row" flexWrap="wrap" columnGap={1} rowGap={0} marginTop={1}>
          {rail.map((group, index) => (
            <Text key={`rail-${index}`} {...(railTone(group) ? { backgroundColor: railTone(group), color: 'inverseText' } : { color: groupColor(group.name) })}>
              {' '}{say(group.name)} {group.done}/{group.total}{' '}
            </Text>
          ))}
        </Box>
        {current && currentLook ? (
          <Box flexDirection="row" gap={1} marginTop={1}>
            {chip('now-tile', currentLook.glyph, currentLook.color)}
            <Text wrap="truncate-end" bold>{say(current.title)}</Text>
            {chip('now-state', statusWord(current.status), STATUS_COLOR[current.status])}
          </Box>
        ) : shown.isOver ? <Text dimColor>{t('Every step of this session is finished.')}</Text>
          : unmarked ? <Text dimColor>{t("Kana hasn't marked progress on these steps yet, so all of them show as upcoming.")}</Text> : null}
        {!unmarked ? <Progress label={t('Steps done')} value={shown.done} max={Math.max(1, shown.total)} valueText={t('{0} of {1}{2}', shown.done, shown.total, sessionTime(steps.steps) ? ` · ${sessionTime(steps.steps)}` : '')} /> : null}
        {clockLine ? <Text key="steps-clock" dimColor>{clockLine}</Text> : null}
        {earlierButton(els, view.chat) as never}
      </Box>
      {shown.folded > 0 ? (
        <Button key="steps-earlier" plain label={t('Show {0} earlier steps', shown.folded)} onPress={act(P => P.state.showEarlierSteps.set(() => true))}>
          <Text color="success">✓</Text> {t('{0} earlier steps done', shown.folded)} <Text dimColor>{t('· show')}</Text>
        </Button>
      ) : view.showEarlier && !shown.isOver ? (
        <Button key="steps-fold" label={t('Hide earlier steps')} dimColor onPress={act(P => P.state.showEarlierSteps.set(() => false))} />
      ) : null}
      {shown.groups.map((group, index) => {
        const whole = rail.find(item => item.name === group.name)
        return (
          <Box key={`steps-group-${index}-${group.name}`} flexDirection="column">
            <Box flexDirection="row" justifyContent="space-between" paddingX={1}>
              <Text bold color={groupColor(group.name)}>{say(group.name).toUpperCase()}</Text>
              {whole ? <Text dimColor>{t('{0} of {1}', whole.done, whole.total)}</Text> : null}
            </Box>
            {group.steps.map(row)}
          </Box>
        )
      })}
    </Box>
  )
}

function overviewView(els: Els, view: {
  review: KanaReview | null
  /** Kana's open question round, drawn to answer in place. */
  round: unknown
  hasRound: boolean
  delivery: KanaDelivery | null
  chat: KanaChat | null
  rail: ReturnType<typeof phaseRail>
  busy: string
  jumpToTask: (action: KanaHumanAction) => Press | undefined
  decisionLink?: string
  selection: Selection
  expanded: string[]
  olderShown: Record<string, number>
  replying: boolean
  openBlueprint: (artifactId: string) => Press
}): unknown {
  const { Box, Text, Button, Markdown, Link, Progress } = els
  const { review, delivery, chat, rail } = view
  // A session with no steps keeps its whole conversation here.
  const said = allWords(chat)
  const progress = delivery ? deliveryProgress(delivery) : undefined
  const waiting = waitingOnYou(review, null)
  const count = waiting.length + (view.hasRound ? 1 : 0)
  const rows = waiting.filter(item => item.kind === 'blueprint')
  const decidable = (review?.actions ?? []).filter(canDecide)
  const others = (review?.actions ?? []).filter(action => !canDecide(action))
  return (
    <Box flexDirection="column" gap={1}>
      <Box key="standing" flexDirection="column">
        <Text>
          <Text dimColor>{t('Phase')}  </Text>{rail.at >= 0 ? `${rail.dots}  ` : ''}<Text bold>{rail.label}</Text>
        </Text>
        {progress && progress.total > 0 ? (
          <Progress label={t('Tasks done')} value={progress.done} max={progress.total} valueText={progress.text} />
        ) : delivery ? (
          <Text dimColor>{delivery.tasks.length ? t('All tasks shown are deferred.') : t('No tasks yet.')}</Text>
        ) : null}
        {review && review.gates.length > 0 && (
          <Text>
            <Text dimColor>{t('Before execution  ')}</Text>{review.gates.map(gateLabel).join(' · ')}
          </Text>
        )}
        {review?.quizRequired && <Text dimColor>{t('The understanding check is the quiz Kana runs with you in the chat.')}</Text>}
      </Box>

      {!review && !view.busy && <Button key="load-review" label={t('Read what waits on you')} variant="primary" onPress={act(P => K.loadOverview(P))} />}
      {(review || view.hasRound) && (
        <Box key="waiting-list" flexDirection="column" gap={1}>
          <Text bold>{t('Waiting on you')}{count ? ` (${count})` : ''}</Text>
          {count === 0 && !review?.partialDecisions && !review?.partialBlueprints && <Text dimColor>{t('Nothing waits on you right now.')}</Text>}
          {view.round as never}
          {rows.map(item => (
            <Box key={`wait-${item.key}`} flexDirection="row" flexWrap="wrap" justifyContent="space-between" columnGap={1}>
              <Text wrap="truncate-end"><Text color="warning">◉ </Text>{item.title}<Text dimColor> · {item.detail}</Text></Text>
              <Button key={`go-${item.key}`} label={inFlight.includes(K.pressKey.open(item.artifactId!)) ? `${t('Opening the Blueprint')}…` : t('Review')} onPress={view.openBlueprint(item.artifactId!)} />
            </Box>
          ))}
          {review && decidable.map((action, index) => decisionCard(els, review, action, index, view.decisionLink, view.jumpToTask(action)) as never)}
          {review && others.map((action, index) => decisionCard(els, review, action, decidable.length + index) as never)}
        </Box>
      )}

      {review && (
        <Box key="blueprints" flexDirection="column">
          <Text bold>{t('Blueprints ({0})', review.blueprints.length)}</Text>
          {!review.partialBlueprints && review.blueprints.length === 0 && <Text dimColor>{t("Kana's newest reply names no Blueprint.")}</Text>}
          {byWaiting(review.blueprints).map(bp => blueprintRow(els, bp, view.openBlueprint) as never)}
        </Box>
      )}

      {said.length > 0 && (
        <Box key="said" flexDirection="column" gap={1}>
          <Text bold>{t('Conversation')}</Text>
          {earlierButton(els, chat) as never}
          {olderButton(els, 'overview', said.length, view.olderShown.overview ?? 0) as never}
          {saidView(els, 'overview', said, view.olderShown.overview ?? 0, view.expanded) as never}
          {view.replying ? (workingLine(els, 'overview', chat) as never) : null}
        </Box>
      )}
      {review && !K.usesDedicatedUrl() && <Link key="chat-link" href={claudeChatLink(view.selection)} label={t('Open this review in Claude chat')} />}
    </Box>
  )
}

/**
 * One Blueprint revision: its head pinned (title, status, what it holds and
 * the decision), then the diagram and the text in sections underneath.
 */
function blueprintView(
  els: Els,
  Svg: ElementTable<'desktop'>['Svg'] | undefined,
  bp: KanaBlueprint,
  view: {
    page: number
    section: number
    zoom: number
    /** Which part of the drawing is shown. */
    group: number
    screens: KanaScreens | null
    decisionLink?: string
    selection: Selection
    columns: number
    isPhone: boolean
    drawsPicture: boolean
    showsScreens: boolean
    showsCards: boolean
    /** The screen the Blueprint was opened from. */
    from: KanaScreen
    back?: { label: string; press: Press }
  },
): { top: unknown; body: unknown } {
  const { Box, Text, Button, Markdown, Link, Input } = els
  const zoomTo = (zoom: number) => act(P => P.state.zoom.set(() => zoom))
  const sections = blueprintSections(bp.markdown)
  const open = view.section >= 0 && view.section < sections.length ? view.section : -1
  const isPictured = PICTURE_TYPES.includes(bp.artifactType)
  const drawing = bp.drawing
  const screens = view.screens && view.screens.artifactId === bp.artifactId && view.screens.version === bp.version ? view.screens : null
  const hasScreens = !bp.summary && Boolean(drawing?.groups.some(group => group.screenId))
  const part = drawing?.groups[Math.min(view.group, drawing.groups.length - 1)]
  const shown = hasScreens ? part?.screenId : undefined
  const needsRestart = Boolean(shown && screens?.live[shown] && view.showsScreens && !K.hasPrototype(bp))
  const live = shown && !needsRestart ? screens?.live[shown] : undefined
  if (Svg && live?.shot && shown) {
    // The words on the picture are drawn into it, so a translation that has landed is a new picture.
    const words = Object.fromEntries(apart(() => live.words.map(word => [word, say(word)] as const)).filter(([word, said]) => word !== said))
    const wordsIn = Object.keys(words).length ? textKey(JSON.stringify(words)) : ''
    if (wordsIn !== live.wordsIn) port?.after(0, () => void (port && K.dressScreen(port, shown, words, wordsIn)))
  }
  const leadsWithPicture = Boolean(bp.picture && Svg && (!drawing || !cardsFirst(bp.artifactType, bp.picture.width, view.columns)))
  const toggle = act(P => P.state.showsCards.set(is => !is))
  const picture = bp.picture && Svg ? diagramView(els, Svg, bp.picture, t('{0} picture', tr(bp.title)), view.zoom, zoomTo,
    drawing && !leadsWithPicture && view.drawsPicture ? { open: view.showsCards, toggle } : undefined) : null
  const top = (
    <Box key="bp-head" flexDirection="column" borderStyle="round" paddingX={1}>
      <Box flexDirection="row" flexWrap="wrap" justifyContent="space-between" columnGap={1}>
        <Text bold wrap="truncate-end">{say(bp.title)} v{bp.version}</Text>
        {pill(els, bp.status, 'bp-status') as never}
      </Box>
      <Text dimColor>{blueprintSummary(bp)}</Text>
      {canApproveBlueprint(bp) ? (translatedNote(els, 'bp-translated', bp.markdown) as never) : null}
      <Box flexDirection="row" flexWrap="wrap" gap={1}>
        {view.back ? <Button key="back" label={view.back.label} dimColor onPress={view.back.press} />
          : view.from === 'steps' || view.from === 'review'
          ? <Button key="back" label={t('‹ Back to the session')} dimColor onPress={go(view.from, view.from === 'steps' ? K.loadChat : K.loadOverview)} />
          : <Button key="back" label={t('‹ Outcomes')} dimColor onPress={go('sessions', K.loadSessions)} />}
        {canApproveBlueprint(bp) && view.decisionLink !== undefined ? browserReview(els, view.decisionLink, 'blueprint') : canApproveBlueprint(bp) && inFlight.includes(K.pressKey.approval(bp)) ? (
          sendingLine(els, 'approve-bp-sending', t('Preparing {0} v{1}', say(bp.title), bp.version)) as never
        ) : canApproveBlueprint(bp) ? (
          bp.confirmUrl ? <Button key="refresh-blueprint" label={t('Refresh review')} onPress={act(P => K.openBlueprint(P, bp.artifactId, bp.outcomeId))} /> :
          <Button key={`approve-bp-v${bp.version}-${(bp.digest ?? '').slice(0, 12)}`} label={t('Approve v{0}', bp.version)} variant="primary" onPress={act(P => K.approveBlueprint(P, bp, view.selection))} />
        ) : bp.summary ? (
          <Text color="warning">{t('Read-only summary. Open the full Blueprint in Kanaeru to approve it.')}</Text>
        ) : bp.status === 'unknown' ? (
          <Text color="warning">{t('Refresh to check approval')}</Text>
        ) : (
          <Text dimColor>{bp.status === 'approved' ? t('Approved.') : t('This revision is not awaiting your review.')}</Text>
        )}
      </Box>
      {inlineIssue(els, K.pressKey.approval(bp))}
      {bp.confirmUrl && canApproveBlueprint(bp) && <Text>{t('Nothing recorded yet. Refresh after confirming.')}</Text>}
      {bp.confirmUrl && canApproveBlueprint(bp) && <Link key="confirm-blueprint" href={bp.confirmUrl} label={t('Confirm v{0} in your browser, then refresh here', bp.version)} />}
    </Box>
  )
  const renderContent = () => {
    const body = (
      <Box flexDirection="column" gap={1}>
        <Box key="ask" flexDirection="column">
          {view.selection?.kanaSessionId && view.selection.outcomeId === bp.outcomeId
            ? <Input key={`ask-kana-${bp.artifactId}-v${bp.version}`} label={t('Request changes or ask Kana')} placeholder={part && !leadsWithPicture ? t('What should change on "{0}", or a question', say(part.title)) : t('What should change, or a question')} submitLabel={t('send')}
            onSubmit={words => void (port && K.askAbout(port, bp, view.selection, part && !leadsWithPicture ? part.title : '', words))} />
            : <Text dimColor>{t('Open a session for this Outcome to ask about the Blueprint.')}</Text>}
        </Box>
        {leadsWithPicture ? picture : null}
        {needsRestart && <Button key="restart-preview" label={t('Restart preview')} onPress={act(P => K.loadScreen(P, view.drawsPicture))} />}
        {hasScreens && live?.shot && Svg ? zoomControls(els, view.zoom, zoomTo) : null}
        {leadsWithPicture && drawing ? (
          <Button key="cards" plain onPress={toggle}>{view.showsCards ? '▾ ' : '▸ '}{t('The same as cards')}</Button>
        ) : null}
        {drawing && (!leadsWithPicture || view.showsCards) ? (inOneLanguage(() => drawingView(els, drawing, {
          at: view.group,
          columns: view.columns,
          onGroup: index => act(async P => {
            await P.state.blueprintGroup.set(() => index)
            if (hasScreens && view.showsScreens) await K.loadScreen(P, view.drawsPicture)
          }),
          live,
          terminal: !Svg,
          screenshot: { open: view.showsCards, toggle },
          zoom: view.zoom,
          onTry: async (what, isShown = false) => {
            if (port && shown) await K.tryScreen(port, shown, what, isShown)
          },
        })) as never) : null}
        {!leadsWithPicture ? picture : null}
        {!Svg && !drawing && bp.picture ? terminalDiagram(els, bp.picture, bp.terminalImage, view.columns - 2, bp.title, 'bp-picture')
          : isPictured && !Svg && !drawing ? <Text dimColor>{t("Kana's picture of this Blueprint shows in the desktop app and on the phone; the terminal draws its text.")}</Text>
          : isPictured && Svg && !bp.picture && !bp.pictureNote ? <Button key="picture" label={t("Show Kana's own picture")} onPress={act(P => K.loadPicture(P))} />
          : null}
        {hasScreens && screens?.note ? <Text dimColor>{screens.note}</Text> : null}
        {shown && !view.isPhone ? <Button key="open-screens" label={t('Open the working screens in your browser')} dimColor onPress={act(P => K.openScreens(P))} /> : null}
        {bp.pictureNote ? <Text dimColor>{bp.pictureNote}</Text> : null}
        <Box key="sections" flexDirection="column">
          {sections.map((section, index) => {
            const isOpen = index === open
            const split = isOpen ? pages(section.body) : []
            const at = Math.min(Math.max(0, view.page), Math.max(0, split.length - 1))
            const lines = section.body.split('\n').filter(line => line.trim()).length
            return (
              <Box key={`section-${index}`} flexDirection="column">
                <Button key={`bp-section-${index}`} plain onPress={act(async P => {
                  await P.state.blueprintPage.set(() => 0)
                  await P.state.blueprintSection.set(() => (isOpen ? -1 : index))
                })}>
                  {isOpen ? '▾ ' : '▸ '}{sayHeading(section.title)} <Text dimColor>{t(lines === 1 ? '{0} line' : '{0} lines', lines)}</Text>
                </Button>
                {isOpen && <Markdown key={`bp-page-${index}-${at}`} text={sayMarkdown(split[at] ?? '') || t('_Nothing more in this section._')} />}
                {isOpen && split.length > 1 && (
                  <Box flexDirection="row" gap={1}>
                    <Button key="page-prev" label={t('Previous')} onPress={act(P => P.state.blueprintPage.set(() => Math.max(0, at - 1)))} />
                    <Text dimColor>{t('Part {0} of {1}', at + 1, split.length)}</Text>
                    <Button key="page-next" label={t('Next')} onPress={act(P => P.state.blueprintPage.set(() => Math.min(split.length - 1, at + 1)))} />
                  </Box>
                )}
              </Box>
            )
          })}
        </Box>
        {/* A terminal spells the whole address out, four lines of it; /kana link prints one when wanted. */}
        {Svg && !K.usesDedicatedUrl() ? <Link key="bp-chat-link" href={claudeChatLink(view.selection, `review the ${bp.title} Blueprint`)} label={t('Open in Claude chat')} /> : null}
      </Box>
    )
    return body
  }
  const body = renderContent()
  return { top, body }
}
