import { once, pressKey, serverName, type Port } from './client'
import { payload, TICKET } from './kana'
import { canConfirmList, canApproveJourney, sameLayer, sameSession, taskOf, visibleJourneys } from './layers'
import { isRecord } from './steps'
import { t } from './text'

type Decision = {
  outcomeId: string; snapshot: string; journeyId: string; action: 'approve' | 'send-back' | 'review-list'
  scenarioIds?: string[]; note?: string
}

// A card decides exactly one displayed Journey. Never fall back to the Task action.
export async function decideJourney(P: Port, request: Decision): Promise<boolean> {
  const view = await P.state.layers.get()
  if (view?.recorded) return false
  let saved = false
  let sent = false
  const failure = async () => {
    if (!view || !sameLayer(await P.state.layers.get(), view)) return
    await P.state.layers.set(held => held && sameLayer(held, view) ? { ...held, stale: true } : held)
    const text = sent
      ? t('Kana did not confirm the decision. Refresh to see whether it was recorded.')
      : t('No decision was sent. Refresh the review. If this happens again, start a new Claude Code session and reopen the same review with /kana.')
    await P.state.notice.set(() => ({ key: pressKey.journey(request.journeyId, view.snapshot), text }))
  }
  const pressed = await once(P, 'journey-review', async () => {
    try {
      if (!view?.canDecide || view.stale || view.tab !== 'tasks' || request.outcomeId !== view.outcomeId ||
        request.snapshot !== view.snapshot) return failure()
      const journey = (request.action === 'review-list' ? taskOf(view)?.journeys : visibleJourneys(view))?.find(j => j.id === request.journeyId)
      if (!journey || (request.action === 'approve' && (taskOf(view)?.listReviewed === false || !canApproveJourney(journey)))) return failure()
      if (request.action === 'review-list' && (view.journeyId || !canConfirmList(taskOf(view)) ||
        taskOf(view)?.journeys[0]?.id !== journey.id)) return failure()
      if (request.action === 'send-back' && (journey.state === 'approved' ||
        (!request.scenarioIds?.length && !request.note?.trim()))) return failure()
      const current = async () => {
        const screen = await P.state.screen.get()
        const latest = await P.state.layers.get()
        return (screen === 'steps' || screen === 'review') && latest?.canDecide && !latest.stale && sameLayer(latest, view) &&
          sameSession(view, await P.state.selection.get(), await serverName(P))
      }
      if (!await current()) return failure()
      const asked = {
        ...request, paneReviews: true, conversationId: view.conversationId, kanaSessionId: view.kanaSessionId,
      }
      const prep = payload(await P.mcp(view.server, 'kanaeru_prepare_review_decision', asked))
      if (prep.kind !== 'kanaeru-review-decision-prepared' || typeof prep.ticket !== 'string' ||
        !TICKET.test(prep.ticket) || Object.entries(asked).some(([key, value]) =>
          JSON.stringify(prep[key]) !== JSON.stringify(value)) || !await current()) return failure()
      sent = true
      const receipt = payload(await P.mcp(view.server, 'kanaeru_submit_review_decision', {
        ...asked, widgetReviewTicket: prep.ticket,
      }))
      if (receipt.kind !== 'kanaeru-review-decision' || receipt.action !== asked.action ||
        receipt.outcomeId !== view.outcomeId || typeof receipt.snapshot !== 'string' ||
        !receipt.snapshot || receipt.snapshot === view.snapshot || !isRecord(receipt.journey) ||
        receipt.journey.id !== journey.id || receipt.journey.taskId !== journey.taskId ||
        (asked.action === 'review-list' ? receipt.listReviewed !== true :
          receipt.journey.state !== (asked.action === 'approve' ? 'approved' : 'sent-back'))) return failure()
      // Retire the old controls before the in-flight guard releases this press.
      await P.state.layers.set(held => held && sameSession(held, view, view.server) && held.snapshot === view.snapshot
        ? { ...held, stale: true, recorded: true } : held)
      saved = true
    } catch {
      await failure()
    }
  }, pressKey.journey(request.journeyId, request.snapshot))
  if (!pressed) await P.state.notice.set(() => t('This decision is already being recorded.'))
  return saved
}
