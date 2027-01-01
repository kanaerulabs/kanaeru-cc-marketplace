import type { EngineInterface } from 'claude-code'
import type { Journey, Layers } from '../types'
import type { Controls } from './layer-view'
import { t } from './text'
import { say } from './translate'

type Els = ReturnType<EngineInterface['ui']['resolve']>
type Scenario = NonNullable<Layers['scenarios']>[number]

// Some plans include literal newline escapes inside Markdown. Keep the words
// inert and remove empty notes before they reach the narrow terminal.
export const prose = (value: string) => value.replace(/\\r\\n|\\n|\r\n/g, '\n')
  .replace(/^\s*#{1,6}\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '• ')
  .replace(/\*\*([^\n]+?)\*\*/g, '$1').replace(/[ \t]+\([,\t ]*\)/g, '').trim()

export const progress = (journeys: (Journey | undefined)[]) =>
  t('Journeys approved {0}/{1}', journeys.filter(j => j?.state === 'approved').length, journeys.length)

export function journeyFlow({ Box, Text, Button }: Els, view: Layers, c: Controls, j: Journey, feedback: boolean) {
  const cases = view.scenarios ?? []
  if (!j.flow.length && !cases.length) return null
  // Desktop clips Button children to one line. Keep each test readable
  // without having to flag it or open the source.
  const scenario = (s: Scenario) => (
    <Box key={'scenario-' + s.id} flexDirection="column">
      <Text wrap="wrap">{cases.indexOf(s) + 1}. {say(prose(s.text))}</Text>
      {feedback && <Button key={'flag-' + s.id} plain onPress={c.flag(s.id)}>
        <Text>{view.flags.includes(s.id) ? '☑ ' + t('Remove flag') : '☐ ' + t('Flag for changes')} · {t('Scenario {0}', cases.indexOf(s) + 1)}</Text>
      </Button>}
    </Box>
  )

  const tests = (at: number | string, here: Scenario[]) => {
    const items = here.filter(s => s.shownBy === 'tests')
    if (!items.length) return null
    const key = JSON.stringify([view.snapshot, j.id, 'tests', at])
    const open = c.expanded.includes(key)
    const flagged = items.some(s => view.flags.includes(s.id))
    return <Box flexDirection="column">
      <Button key={'tests-' + at} plain onPress={c.toggle(key)}>
        <Text dimColor={!flagged}>{open ? '▾ ' : '▸ '}{flagged ? '☑ ' : ''}{t('Test-only scenarios ({0})', items.length)}</Text>
      </Button>
      {open && items.map(scenario)}
    </Box>
  }
  const loose = cases.filter(s => !s.flowPointId || !j.flow.some(p => p.id === s.flowPointId))
  return <Box flexDirection="column" gap={1}>
    <Text bold>{j.flow.length ? t('How it goes') : t('Scenarios')}</Text>
    {j.flow.map((point, i) => {
      const here = cases.filter(s => point.id && s.flowPointId === point.id)
      const seen = here.filter(s => s.shownBy !== 'tests')
      const words = prose(point.text)
      const duplicate = seen.some(s => prose(s.text).toLowerCase() === words.toLowerCase())
      const at = j.screens.length > 1 ? j.screens.findIndex(id =>
        view.captions?.find(p => p.id === id)?.scenarioIds?.some(sid => here.some(s => s.id === sid))) : -1
      return <Box key={'flow-' + i} flexDirection="column">
        <Text bold>{i + 1}. {say(point.actor)}{point.actor && !duplicate ? ' · ' : ''}{!duplicate && say(words)}</Text>
        {at >= 0 && <Button key={'step-screen-' + i} label={t('View screen {0}', at + 1)} onPress={c.move({ gallery: j.id, screen: at })} />}
        {seen.map(scenario)}
        {tests(i, here)}
      </Box>
    })}
    {loose.length > 0 && <Box key="flow-other" flexDirection="column">
      {j.flow.length > 0 && <Text bold>{t('Other scenarios')}</Text>}
      {loose.filter(s => s.shownBy !== 'tests').map(scenario)}
      {tests('other', loose)}
    </Box>}
  </Box>
}
