import type { ElementTable, EngineInterface } from 'claude-code'
import type { KanaBlueprintRow, KanaGap } from '../types'
import { journeyFlow, progress, prose } from './journey-flow'
import { journeyPicture } from './journey-picture'
import { artifactTypeLabel } from './kana'
import { journeysApproved, canConfirmList, canApproveJourney, taskOf, visibleJourneys, type Journey, type Layers, type LayerMove } from './layers'
import { text, type Json } from './steps'
import { t } from './text'
import { apart, say } from './translate'
import { pressKey, type Port } from './client'
import { loadLayerPicture, pictureRows } from './layer-picture'
import { cardsFirst, diagramView, drawingView } from './drawing'
import { terminalDiagram } from './terminal-picture'

type Els = ReturnType<EngineInterface['ui']['resolve']>
type Press = () => Promise<void>
export type Controls = {
  act: (work: (P: Port) => Promise<unknown>) => Press
  issue: (key: string) => unknown
  pictureTypes: readonly string[]
  width: number; surface: string; pictures: boolean; saving: boolean
  move: (to: LayerMove) => Press
  decide: (j: Journey, action: 'review-list' | 'approve' | 'send-back', note?: string) => Press
  flag: (id: string) => Press
  expanded: readonly string[]
  toggle: (key: string) => Press
  refresh: Press; needsListRefresh: boolean
  gaps: KanaGap[]; gap: (item: KanaGap, index: number) => unknown
  blueprints: KanaBlueprintRow[]; blueprint: (bp: KanaBlueprintRow, prefix?: string, total?: number) => unknown
}

function holdText(h: Json, olderServer: boolean) {
  if (h.kind === 'question') return say(text(h.text)) || t('Answer the open question first.')
  if (h.kind === 'breakdown') return t('Review the Task breakdown first.')
  if (h.kind === 'not-in-review') return t('This Task is outside review.')
  if (h.kind === 'being-written') return olderServer ? t('Open the Task decision or refresh the review.') : t('Kana is still preparing this Journey.')
  if (h.kind === 'blueprint-not-ready' && Array.isArray(h.blueprints))
    return t('Waiting for {0}', h.blueprints.map(x => artifactTypeLabel(text(x))).join(', '))
  return t('Not yet possible.')
}

export function layerView(els: Els, view: Layers, c: Controls) {
  const { Box, Text, Button, Input } = els
  const task = taskOf(view)
  const index = task ? view.tasks.indexOf(task) : -1
  const previous = view.tasks[index - 1]
  const next = view.tasks[index + 1]
  const detail = Boolean(view.journeyId)
  const write = view.canDecide && !view.stale && !c.saving
  const listKey = JSON.stringify([view.snapshot, view.taskId, 'list'])
  const fullList = c.expanded.includes(listKey) || (task && task.journeys.length <= 2 &&
    task.journeys.every(j => j.title.length < c.width - 6 && !prose(j.title).includes('\n')))
  const questions = view.questions.filter(q => !c.gaps.some(g => g.gapId === q.id))
  const fold = (id: string, content: string, title = '') => {
    const value = prose(content)
    if (!value) return null
    const key = JSON.stringify([view.snapshot, view.taskId, view.journeyId, id])
    const short = Math.max(18, c.width - 9)
    const full = c.expanded.includes(key) || (!value.includes('\n') && value.length <= short)
    return (
      <Box key={'fold-' + id} flexDirection="column">
        {title && <Text bold>{title}</Text>}
        {full ? <Text>{say(value)}</Text> : id !== 'task' && <Text dimColor wrap="truncate-end">{say(value.split('\n')[0]!.slice(0, short))}…</Text>}
        {(value.includes('\n') || value.length > short) &&
          <Button key={'details-' + id} dimColor label={full ? t('Hide details') : t('Show details')} onPress={c.toggle(key)} />}
      </Box>
    )
  }
  const section = (id: string, title: string, lines: string[]) => fold(id, lines.join('\n'), title)
  const promiseList = (promises: Layers['promises'], current?: Journey) => {
    if (!promises.length) return null
    const byId = new Map(view.tasks.flatMap(task => task.journeys).map(j => [j.id, j]))
    return <Box flexDirection="column">
      <Text bold>{current ? t('Why this Journey') : t('Promises')}</Text>
      {promises.map(p => {
        const linked = p.journeyIds.map(id => byId.get(id))
        const others = current ? linked.flatMap(j => j && j.id !== current.id ? [say(prose(j.title))] : []) : []
        return <Box key={'promise-' + p.id} flexDirection="column">
          {fold('promise-' + p.id, p.text)}
          {linked.length > 0 && linked.every(Boolean) && <Text dimColor>{progress(linked)}</Text>}
          {others.length > 0 && <Text dimColor>{t('Also depends on {0}', others.join(', '))}</Text>}
        </Box>
      })}
    </Box>
  }
  const preview = (j: Journey) => journeyPicture(els, view, c, j)
  const enlarged = view.gallery && visibleJourneys(view)[0]
  if (enlarged) return preview(enlarged)
  const chips = (type: string, total: number) =>
    c.blueprints.filter(bp => bp.artifactType === type).map(bp => c.blueprint(bp, undefined, total) as never)
  const underHood = (j?: Journey) => {
    const files = j ? c.blueprints.filter(bp => !['intent-spec', 'ux-mockup', 'user-journey'].includes(bp.artifactType) &&
      j.parts?.some(p => p.blueprint === bp.artifactType)) : c.blueprints
    if (!files.length) return null
    const key = JSON.stringify([view.snapshot, view.outcomeId, j?.id, 'blueprints'])
    const open = c.expanded.includes(key)
    const terminal = c.surface === 'terminal'
    const Svg = terminal ? undefined : (els as ElementTable<'desktop'>).Svg
    const rows = terminal || Svg ? pictureRows(view, files, c.pictureTypes) : []
    const cached = view.inlinePicture?.section === key ? view.inlinePicture : undefined
    const selected = rows.findIndex(row => row.artifactId === cached?.artifactId && row.version === cached.version)
    const at = Math.max(0, selected)
    const bp = rows[at]
    const match = selected >= 0 ? cached : undefined
    const show = (row: KanaBlueprintRow) => c.act(P => loadLayerPicture(P, view, key, row, terminal))
    const toggle = async () => {
      await c.toggle(key)()
      if (!open && bp && !match?.picture) await show(bp)()
    }
    const draw = () => {
      if (!bp) return null
      const alt = t('{0} picture', say(bp.title))
      const columns = Math.max(1, c.width - 8)
      if (!match) return null
      if (terminal && !match.drawing && match.picture) return terminalDiagram(els, match.picture, match.live, columns, alt, 'layer-picture-terminal')
      const update = (change: Pick<typeof match, 'group' | 'zoom' | 'original'>) => c.act(P =>
        P.state.layers.set(row => row?.inlinePicture?.request === match.request
          ? { ...row, inlinePicture: { ...row.inlinePicture, ...change } } : row))
      const { picture, drawing } = match
      const cards = drawing && (terminal || (picture && cardsFirst(bp.artifactType, picture.width, columns)))
        ? apart(() => drawingView(els, drawing, { columns, at: match.group ?? 0, onGroup: group => update({ group }) })) : null
      const image = Svg && picture ? diagramView(els, Svg, picture, alt, match.zoom ?? 1, zoom => update({ zoom }),
        cards ? { open: !!match.original, toggle: update({ original: !match.original }) } : undefined) : null
      return cards ? <Box flexDirection="column">{cards as never}{image}</Box> : image
    }
    return (
      <Box flexDirection="column">
        <Button key="layer-hood" plain onPress={toggle}>
          <Text bold>{open ? '▾ ' : '▸ '}{t('Under the hood')} · {files.length}</Text>
        </Button>
        {open && bp && <Box flexDirection="column">
          <Text bold>{say(bp.title)} · v{bp.version}</Text>
          {match?.loading ? <Text dimColor>{t('Loading preview…')}</Text> : draw() ?? <Box flexWrap="wrap">
            <Text dimColor>{t('Preview unavailable')}</Text>
            <Button key="layer-picture-retry" label={t('Retry preview')} onPress={show(bp)} />
          </Box>}
          {rows.length > 1 && <Box flexDirection="row" flexWrap="wrap" gap={1}>
            <Button key="layer-picture-prev" label={t('Previous')} onPress={show(rows[(at + rows.length - 1) % rows.length]!)} />
            <Text>{at + 1}/{rows.length}</Text>
            <Button key="layer-picture-next" label={t('Next')} onPress={show(rows[(at + 1) % rows.length]!)} />
          </Box>}
        </Box>}
        {open && <Text dimColor>{t('Open a Blueprint to review and approve it separately.')}</Text>}
        {open && files.map(bp => {
          const total = j ? j.parts.find(part => part.blueprint === bp.artifactType)?.total :
            bp.artifactType === 'user-journey' ? view.tasks.reduce((n, task) => n + task.journeys.length, 0) :
            view.blueprints?.find(row => row.artifactId === bp.artifactId)?.total
          return c.blueprint(bp, undefined, total) as never
        })}
      </Box>
    )
  }
  const card = (j: Journey) => {
    const promises = view.promises.filter(p => j.promises.includes(p.id))
    const needsList = view.canDecide && canConfirmList(task) && j.state !== 'approved'
    const feedback = write && detail && view.scenarios && j.state !== 'approved' && !j.holds.some(h => h.kind === 'not-in-review')
    return (
      <Box key={'journey-' + j.id} borderStyle="round" paddingX={1} flexDirection="column" gap={1}>
        <Box flexDirection="column">
          <Text bold wrap={detail ? 'wrap' : 'truncate-end'}>{say(prose(j.title).replace(/\n/g, ' '))}</Text>
          <Text wrap="truncate-end" color={j.state === 'approved' ? 'success' : 'warning'}>
            {j.state === 'approved' ? t('Approved') : needsList ? t('Confirm the Journey list first.') : j.state === 'held' ? t('On hold') : j.state === 'sent-back' ? t('Sent back') : j.changed ? t('Changed since approval') : t('Waiting')}
            {j.actors.length ? ' · ' + say(j.actors.join(', ')) : ''}
          </Text>
        </Box>
        {!detail && <Button key={'inside-' + j.id} label={t('Look inside')} onPress={c.move({ journeyId: j.id })} />}
        {detail && section('requirements', t('Requirements'), j.requirements)}
        {j.feedback && fold('feedback-' + j.id, j.feedback, t('Sent back'))}
        {j.holds.filter(hold => !(needsList && hold.kind === 'being-written')).slice(0, detail ? undefined : 1).map((hold, i) =>
          <Text key={'hold-' + j.id + i} wrap={detail ? 'wrap' : 'truncate-end'} color="warning">{prose(holdText(hold, !view.canDecide))}</Text>)}
        {j.holds.some(h => h.kind === 'question') && <Button key={'questions-' + j.id} label={t('Questions')} onPress={c.move({ tab: 'questions' })} />}
        {detail && promiseList(promises, j)}
        {detail && promises.length > 0 && chips('intent-spec', promises.length)}
        {detail && <Text bold>{t('What it looks like')}</Text>}
        {detail && j.screens.length > 0 && chips('ux-mockup', j.screens.length)}
        {preview(j)}
        {detail && journeyFlow(els, view, c, j, !!feedback)}
        {detail && j.flow.length > 0 && chips('user-journey', 1)}
        {detail && underHood(j)}
        <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
          {write && task?.listReviewed !== false && canApproveJourney(j) && !view.flags.length &&
            <Button key={'approve-' + j.id + '-' + view.snapshot} variant="primary" label={t('Approve')} onPress={c.decide(j, 'approve')} />}
        </Box>
        {c.issue(pressKey.journey(j.id, view.snapshot)) as never}
        {feedback && <Input key={'feedback-' + j.id + view.snapshot} label={t('Suggest changes')} placeholder={t('What should be different?')}
          submitLabel={t('Send back')} onSubmit={note => c.decide(j, 'send-back', note)()} />}
        {feedback && !!view.flags.length && <Button key="send-flags" label={t('Send flagged scenarios back')} onPress={c.decide(j, 'send-back')} />}
      </Box>
    )
  }
  return (
    <Box key="layers" flexDirection="column" gap={1}>
      <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
        {(['outcome', 'questions', 'tasks'] as const).map(tab => (
          <Button key={'layer-' + tab} plain onPress={c.move({ tab })}>
            <Text bold={tab === view.tab} underline={tab === view.tab} dimColor={tab !== view.tab}>
              {tab === 'outcome' ? t('Outcome') : tab === 'questions' ? t('Questions') + ' ' + (c.gaps.length + questions.filter(q => q.pending).length) : t('Tasks') + ' ' + view.tasks.length}
            </Text>
          </Button>
        ))}
      </Box>
      {view.recorded ? <Text color="success">{t('Decision saved.')}</Text>
        : view.stale && <Text color="warning">{t('The review changed. Refresh before deciding.')}</Text>}
      {view.stale && <Button key="layers-refresh" label={t('Refresh review')} onPress={c.refresh} />}
      {c.saving && <Text>{t('Recording your decision…')}</Text>}
      {view.tab === 'outcome' ? (
        <Box flexDirection="column" gap={1}>
          <Text bold wrap="truncate-end">{say(prose(view.title))}</Text>
          {prose(view.statement) !== prose(view.title) && fold('outcome', view.statement)}
          {prose(view.why) !== prose(view.statement) && prose(view.why) !== prose(view.title) && fold('purpose', view.why)}
          {promiseList(view.promises)}
          {section('rules', t('Rules and trade-offs'), view.rules)}
          {underHood()}
        </Box>
      ) : view.tab === 'questions' ? (
        <Box flexDirection="column" gap={1}>
          {!c.gaps.length && !questions.length && <Text dimColor>{t('No questions yet.')}</Text>}
          {c.gaps.map((gap, i) => c.gap(gap, i) as never)}
          {questions.map(q => <Box key={'question-' + q.id} flexDirection="column">
            <Text bold>{say(q.text)}</Text>
            {q.context && <Text dimColor>{say(q.context)}</Text>}
            <Text>{q.pending ? t('Kana takes this one in her chat: answer with @kana.') : say(q.answer)}</Text>
          </Box>)}
        </Box>
      ) : !task ? <Text dimColor>{t('No Tasks yet.')}</Text> : (
        <Box key="layer-task" flexDirection="column" gap={1}>
          <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
            {detail && <Button key="journey-back" label={t('‹ Back')} onPress={c.move({ journeyId: '' })} />}
            {!detail && previous && <Button key="task-previous" label="‹" onPress={c.move({ taskId: previous.id })} />}
            <Text bold>{t('Task {0} of {1}', index + 1, view.tasks.length)}</Text>
            {!detail && next && <Button key="task-next" label="›" onPress={c.move({ taskId: next.id })} />}
          </Box>
          <Text bold wrap="truncate-end">{say(prose(task.title))}</Text>
          {!!task.journeys.length && <Text dimColor>{progress(task.journeys)}</Text>}
          {!detail && prose(task.summary) !== prose(task.title) && fold('task', task.summary)}
          {!detail && write && c.needsListRefresh && <Box flexDirection="column">
            <Text color="warning">{t('This Task is still in review. Refresh first. If the list stays closed, ask @kana to reopen only this Task’s Journey list and keep the approvals.')}</Text>
            <Button key="refresh-task-list" label={t('Refresh review')} onPress={c.refresh} />
          </Box>}
          {!detail && canConfirmList(task) && task.journeys[0] && write &&
            <Box flexDirection="column">
              <Text>{journeysApproved(task) ? t('Your Journey approvals still count. Confirm the list again to finish this Task review.')
                : t('Confirm the list first. Approve each Journey separately.')}</Text>
              {fullList ? <Box flexDirection="column">
                {task.journeys.map(j => <Text key={'list-' + j.id}>· {say(prose(j.title))}</Text>)}
                <Button key={'confirm-list-' + task.id + '-' + view.snapshot} label={t('Confirm Journey list')} onPress={c.decide(task.journeys[0], 'review-list')} />
              </Box> : <Button key="show-list" label={t('Check Journey list ({0})', task.journeys.length)} onPress={c.toggle(listKey)} />}
            </Box>}
          {!detail && task.listReviewed === false && !canConfirmList(task) && view.canDecide &&
            <Text color="warning">{t('Clear the holds on every Journey before confirming this list.')}</Text>}
          {!task.journeys.length && <Text dimColor>{t('No Journeys yet.')}</Text>}
          {visibleJourneys(view).map(card)}
          {!detail && task.journeys.length > 2 && <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
            {view.page > 0 && <Button key="journeys-previous" label={t('‹ Previous Journeys')} onPress={c.move({ page: view.page - 1 })} />}
            {(view.page + 1) * 2 < task.journeys.length && <Button key="journeys-next" label={t('Next Journeys ›')} onPress={c.move({ page: view.page + 1 })} />}
          </Box>}
        </Box>
      )}
    </Box>
  )
}
