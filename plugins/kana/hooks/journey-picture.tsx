import { screenshotAlt, terminalPicture } from './terminal-picture'
import type { ElementTable, EngineInterface } from 'claude-code'
import type { Layers, Journey, KanaBlueprintRow } from '../types'
import type { LayerMove } from './layers'
import { SCREEN } from './blueprint-draw'
import { sketchView } from './drawing'
import { t } from './text'
import { say } from './translate'

type Controls = {
  surface: string; pictures: boolean; width: number
  expanded: readonly string[]
  toggle: (key: string) => () => Promise<void>
  move: (to: LayerMove) => () => Promise<void>
  blueprints: KanaBlueprintRow[]
  blueprint: (bp: KanaBlueprintRow, prefix?: string) => unknown
}

export function journeyPicture(els: ReturnType<EngineInterface['ui']['resolve']>, view: Layers, c: Controls, j: Journey) {
  const { Box, Text, Button } = els
  const { Svg } = els as ElementTable<'desktop'>
  const detail = Boolean(view.journeyId)
  const large = Boolean(view.gallery)
  const at = view.screen
  const id = j.screens[at]
  if (!id) return detail ? <Text dimColor>{t('This Journey has no screen.')}</Text> : null
  const screen = view.previews['screen-' + id]
  const ux = c.blueprints.find(bp => bp.artifactType === 'ux-mockup' && bp.phase !== 'baseline')
  const caption = view.captions?.find(p => p.id === id)
  const width = Math.min(large ? SCREEN.width : 520, Math.max(120, (c.width - (large ? 4 : 10)) * 7))
  const sourceWidth = screen?.width || SCREEN.width
  const height = Math.round(width * (screen?.height ?? SCREEN.height) / sourceWidth)
  const hasLayout = Boolean(screen?.rows?.length || screen?.lines.length)
  const native = screen && (c.surface === 'desktop' || c.surface === 'terminal') && terminalPicture(els, screen,
    large ? c.width - 5 : Math.min(90, c.width - 10),
    c.surface === 'terminal' ? screenshotAlt(say(caption?.title || j.title)) : t('The {0} screen', say(caption?.title || j.title)),
    'cover-' + j.id)
  const disclosure = native && c.surface === 'terminal' && hasLayout
    ? JSON.stringify(['screenshot', view.snapshot, j.id, id]) : undefined
  const showImage = !disclosure || c.expanded.includes(disclosure)
  const available = Boolean(native || screen?.lines.length || screen?.rows?.length || (screen?.shot && c.pictures && Svg))
  const picture = () => screen?.shot && c.surface !== 'terminal' && Svg
        ? <Svg width={width} height={height} alt={t('The {0} screen', say(caption?.title || j.title))}
            source={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sourceWidth} ${screen.height}"><image href="${screen.shot}" width="${sourceWidth}" height="${screen.height}"/></svg>`} />
        : screen?.rows?.length ? sketchView(els, { rows: screen.rows.slice(0, large ? undefined : detail ? 12 : 6) }, Math.max(14, c.width - (large ? 5 : 10))) as never
        : screen?.lines.length ? <Text>{screen.lines.slice(0, large ? 20 : detail ? 12 : 6).join('\n')}</Text>
        : <Text dimColor>{screen || view.stale ? (view.canDecide ? t('Preview unavailable') : t('This server does not offer pane previews. Open the UX mockup Blueprint.')) : t('Loading preview…')}</Text>
  return (
    <Box key={'mockup-' + j.id} flexDirection="column" borderStyle="single" paddingX={1}>
      <Box flexDirection="row" flexWrap="wrap" columnGap={1}>
        {large && <Button key="close-gallery" label={t('Close')} onPress={c.move({ gallery: '', screen: detail ? at : 0 })} />}
        <Text bold>{t('UX mockup')} · {at + 1}/{j.screens.length}</Text>
        {large && at > 0 && <Button key="screen-previous" label="‹" onPress={c.move({ screen: at - 1 })} />}
        {large && at + 1 < j.screens.length && <Button key="screen-next" label="›" onPress={c.move({ screen: at + 1 })} />}
        {!large && (available || j.screens.length > 1) &&
          <Button key={'expand-' + j.id} label={t('Enlarge')} onPress={c.move({ gallery: j.id, screen: at })} />}
      </Box>
      {caption?.title && caption.title !== (screen?.rows?.[0]?.parts[0]?.text ?? screen?.lines[0]) && <Text bold>{say(caption.title)}</Text>}
      {(!native || (c.surface === 'terminal' && hasLayout)) && picture() as never}
      {disclosure && <Button key={'screenshot-' + j.id} label={showImage ? t('Hide screenshot') : t('Show screenshot')}
        onPress={c.toggle(disclosure)} />}
      {showImage && native}
      {(detail || large) && caption?.summary && <Text dimColor>{say(caption.summary)}</Text>}
      {screen && !available && ux && c.blueprint(ux, 'mockup-bp-' + j.id + '-') as never}
      {detail && !large && j.screens.length > 1 && j.screens.map((key, i) =>
        <Button key={'open-screen-' + i} plain onPress={c.move({ gallery: j.id, screen: i })}>
          <Text underline={i === at}>{i + 1} · {say(view.captions?.find(p => p.id === key)?.title || t('Untitled screen'))}</Text>
        </Button>)}
    </Box>
  )
}
