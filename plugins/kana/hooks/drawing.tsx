import { wordPicture } from './picture-words'
import { screenshotAlt, terminalPicture } from './terminal-picture'
/**
 * A Blueprint's drawing as the pane's own boxes and arrows, on the desktop and
 * in a terminal alike. What it draws is decided in blueprint-draw.ts; this
 * file only sizes it to the pane. Kana's words go through `say`.
 */
import type { ElementTable, EngineInterface } from 'claude-code'

import type { DrawnCard, DrawnGroup, KanaDrawing, KanaLive, KanaPicture, SketchPart } from '../types'
import { SCREEN } from './blueprint-draw'
import { canPress } from './live'
import type { LiveAct } from './live'
import { breakRow, placeRow } from './screens'
import { t, tr } from './text'
import { apart, say } from './translate'

type Els = ReturnType<EngineInterface['ui']['resolve']>

/** Start with the vertical flow when fitting the original would shrink its labels.
 * A state machine can have overlapping loop labels even at native size. */
export const cardsFirst = (type: string, width: number, columns: number) =>
  type === 'state-machine' || width > columns * 8

const ZOOMS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3]
type ZoomTo = (zoom: number) => () => Promise<void>

export function zoomControls({ Box, Button }: Els, zoom: number, change: ZoomTo) {
  const at = ZOOMS.indexOf(zoom)
  return (
    <Box key="zoom" flexDirection="row" gap={1}>
      <Button key="zoom-out" label="−" onPress={change(ZOOMS[at - 1] ?? zoom)} />
      <Button key="zoom-fit" label={`${Math.round(zoom * 100)}%`} onPress={change(1)} />
      <Button key="zoom-in" label="+" onPress={change(ZOOMS[at + 1] ?? zoom)} />
    </Box>
  )
}

/** 100% always means the picture's actual size. Keep the viewport narrow, not the SVG. */
export function diagramView(els: Els, Svg: ElementTable<'desktop'>['Svg'], pic: KanaPicture, alt: string,
  zoom: number, change: ZoomTo, original?: { open: boolean; toggle: () => Promise<void> }) {
  const { Box, Button } = els
  const visible = !original || original.open
  return (
    <Box key="picture-box" flexDirection="column">
      {original && <Button key="original-picture" plain onPress={original.toggle}>
        {original.open ? '▾ ' : '▸ '}{t("Show Kana's own picture")}
      </Button>}
      {visible && zoomControls(els, zoom, change)}
      {visible && <Box overflowX="scroll">
        <Box flexShrink={0}>
          <Svg source={apart(() => wordPicture(pic.svg, say))} alt={alt}
            width={Math.max(1, Math.round(pic.width * zoom))} height={Math.max(1, Math.round(pic.height * zoom))} isInteractive />
        </Box>
      </Box>}
    </Box>
  )
}

/** From this many cells, cards stand two side by side. */
const TWO_COLUMNS = 90
/** Past this a line is hard to read, and a flow's cards stop growing. */
const FLOW_COLUMNS = 84
const SCREEN_COLUMNS = 110

const TONE: Readonly<Record<string, string>> = { added: 'success', modified: 'warning', removed: 'error' }
const MARK: Readonly<Record<string, string>> = { added: '+', modified: '~', removed: '−' }

type View = {
  /** The part shown. */
  at: number
  /** The width the drawing has, in cells. */
  columns: number
  onGroup: (index: number) => () => Promise<void>
}

type ScreenView = View & {
  terminal?: boolean
  screenshot?: { open: boolean; toggle: () => Promise<void> }
  /** The shown screen as it stands in its browser. */
  live?: KanaLive | undefined
  /** The picture's size, as a share of what fits. */
  zoom: number
  /** Does one thing to the shown screen; `isShown` draws what came of it. */
  onTry: (act: LiveAct, isShown?: boolean) => Promise<void>
}

export function drawingView(els: Els, drawing: KanaDrawing, view: View | ScreenView): unknown {
  const { Box, Text, Button } = els
  const at = Math.min(Math.max(0, view.at), drawing.groups.length - 1)
  const group = drawing.groups[at]!
  const next = drawing.groups[at + 1]
  // A flow of many parts reads on from one to the next.
  const readsOn = next && group.layout === next.layout
  return (
    <Box key="drawing" flexDirection="column" gap={1}>
      {drawing.groups.length > 1 && (
        <Box key="drawing-tabs" flexDirection="row" flexWrap="wrap" columnGap={2}>
          {drawing.groups.map((item, index) => (
            <Button key={`drawing-tab-${index}`} plain label={`${index + 1} ${say(item.title)}`} onPress={view.onGroup(index)}>
              {index === at
                ? <Text backgroundColor="claude" color="inverseText" bold> {index + 1} {say(item.title)} </Text>
                : <Text dimColor>{index + 1} {say(item.title)}</Text>}
            </Button>
          ))}
        </Box>
      )}
      {drawing.isAllNew ? <Text dimColor>{t('Everything here is new.')}</Text> : null}
      {(group.layout === 'screen' ? ('onTry' in view && screenView(els, group, view)) : group.layout === 'flow' ? flowView(els, group, view.columns, drawing.isAllNew) : mapView(els, group.cards, view.columns, drawing.isAllNew)) as never}
      {readsOn && (
        <Box key="drawing-onward" flexDirection="column">
          {group.arrow === undefined ? null : <Text dimColor>   │{group.arrow ? ` ${say(group.arrow)}` : ''}</Text>}
          <Button key="drawing-next" label={t('Next: {0}', say(next.title))} onPress={view.onGroup(at + 1)} />
        </Box>
      )}
    </Box>
  )
}

/** One card. Who acts (`kind`) is not repeated when the card above says the same. */
function cardView(els: Els, card: DrawnCard, key: string, width: number, isAllNew: boolean, above = ''): unknown {
  const { Box, Text } = els
  const change = isAllNew ? '' : card.change
  const tone = TONE[change]
  return (
    <Box key={key} flexDirection="column" borderStyle="round" {...(tone ? { borderColor: tone } : {})} paddingX={1} width={width}>
      <Text bold>{card.tag ? <Text color="claude">{card.tag} </Text> : null}{say(card.title)}{tone ? <Text color={tone}> {MARK[change]} {tr(change)}</Text> : null}</Text>
      {card.kind && card.kind !== above ? <Text dimColor>{say(card.kind)}</Text> : null}
      {card.note ? <Text>{say(card.note)}</Text> : null}
      {card.rows.length > 0 && (
        <Box flexDirection="column">
          {card.rows.map((row, index) => <Text key={`${key}-row-${index}`} dimColor>· {say(row)}</Text>)}
          {card.moreRows ? <Text dimColor>· {t('{0} more in the text below', card.moreRows)}</Text> : null}
        </Box>
      )}
      {card.inner.length > 0 && (mapView(els, card.inner, width - 4, isAllNew, `${key}-in`) as never)}
      {card.links.map((link, index) => (
        <Text key={`${key}-link-${index}`} color="suggestion">{link.to ? '─▶ ' : '↺ '}{link.to ? <Text bold>{say(link.to)}</Text> : null}{link.why ? `${link.to ? '  ' : ''}${say(link.why)}` : ''}</Text>
      ))}
      {card.isEnd ? <Text dimColor>◉ {t('It can end here')}</Text> : null}
    </Box>
  )
}

/** Cards side by side where the pane has room for two, else one under the other. */
function mapView(els: Els, cards: readonly DrawnCard[], columns: number, isAllNew: boolean, key = 'map'): unknown {
  const { Box } = els
  if (columns < TWO_COLUMNS || cards.length < 2)
    return <Box key={key} flexDirection="column">{cards.map((card, index) => cardView(els, card, `${key}-${index}`, columns, isAllNew) as never)}</Box>
  // A card that holds others takes the whole width, so those stand side by side.
  if (cards.some(card => card.inner.length))
    return (
      <Box key={key} flexDirection="column">
        {mapView(els, cards.filter(card => !card.inner.length), columns, isAllNew, `${key}-single`) as never}
        {cards.map((card, index) => (card.inner.length ? cardView(els, card, `${key}-${index}`, columns, isAllNew) as never : null))}
      </Box>
    )
  const width = Math.floor((columns - 1) / 2)
  // Two columns filled by height, so a tall card leaves no hole beside it.
  const sides: { height: number; cards: [DrawnCard, number][] }[] = [{ height: 0, cards: [] }, { height: 0, cards: [] }]
  cards.forEach((card, index) => {
    const side = sides[0]!.height <= sides[1]!.height ? sides[0]! : sides[1]!
    side.cards.push([card, index])
    side.height += heightOf(card, width)
  })
  return (
    <Box key={key} flexDirection="row" columnGap={1} alignItems="flex-start">
      {sides.map((side, index) => (
        <Box key={`${key}-side-${index}`} flexDirection="column" width={width}>
          {side.cards.map(([card, at]) => cardView(els, card, `${key}-${at}`, width, isAllNew) as never)}
        </Box>
      ))}
    </Box>
  )
}

/** Roughly the rows a card takes. */
const heightOf = (card: DrawnCard, width: number): number => {
  const lines = (text: string) => (text ? Math.ceil(text.length / Math.max(1, width - 4)) : 0)
  return 2 + lines(card.title) + lines(card.kind) + lines(card.note) + card.rows.reduce((sum, row) => sum + lines(row), 0) + card.links.length + card.inner.reduce((sum, item) => sum + heightOf(item, width - 4), 0)
}

function flowView(els: Els, group: DrawnGroup, columns: number, isAllNew: boolean): unknown {
  const { Box, Text } = els
  const arrow = (key: string, labels: readonly string[]) => (
    <Box key={key} flexDirection="column">
      {labels.length ? labels.map((label, index) => <Text key={`${key}-${index}`} color="suggestion">   │ {say(label)}</Text>) : null}
      <Text color="suggestion">   ▼</Text>
    </Box>
  )
  return (
    <Box key="flow" flexDirection="column">
      {group.cards.map((card, index) => (
        <Box key={`flow-${index}`} flexDirection="column">
          {card.start ? <Text color="suggestion">   ●</Text> : null}
          {card.start ? (arrow(`flow-${index}-start`, card.start) as never) : null}
          {cardView(els, card, `flow-${index}-card`, Math.min(columns, FLOW_COLUMNS), isAllNew, group.cards[index - 1]?.kind) as never}
          {card.arrow && index < group.cards.length - 1 ? (arrow(`flow-${index}-arrow`, card.arrow) as never) : null}
        </Box>
      ))}
    </Box>
  )
}

/** What a control shows: a tick for what is on, the pick of a choice. */
const faceOf = (part: SketchPart, words: string) =>
  part.kind === 'check' ? (part.isOn ? '☑' : '☐') : part.kind === 'choice' ? `${words} ▾` : part.isOn ? `● ${words}` : words

/** One thing on a screen, working: a press and a text go to the running mockup. */
function partView(els: Els, part: SketchPart, onTry: ScreenView['onTry'], isLabelled = false): unknown {
  const { Box, Text, Button, Input, Select } = els
  const words = part.isTyped ? part.text : say(part.text)
  const label = say(part.label ?? '')
  if (part.kind === 'text') return <Text bold={part.isStrong} color={part.isStrong ? 'suggestion' : undefined}>{words}</Text>
  if (!canPress(part)) return <Text dimColor>[{faceOf(part, words) || label}]</Text>
  const key = `try-${part.ref}`
  const named = isLabelled && label ? { label } : {}
  if (part.kind === 'field') {
    // An empty field that only repeated its label looked like a second label in a terminal.
    const hint = !part.isTyped && words && words !== label ? words : label && t('Type here: {0}', label)
    return (
      <Input key={key} {...named} value={part.isTyped ? part.text : ''} placeholder={hint} submitLabel={t('enter')}
        {...(part.isLong ? { rows: 3 } : {})}
        onInput={text => void onTry({ kind: 'fill', ref: part.ref, text, isSent: false })}
        onSubmit={text => void onTry({ kind: 'fill', ref: part.ref, text, isSent: !part.isLong }, true)} />
    )
  }
  // A terminal's row has no room for a list to open in, so there a press takes the next choice.
  if (part.kind === 'choice' && isLabelled && part.options?.length)
    return <Select key={key} {...named} options={part.options.map((option, at) => ({ value: String(at), label: say(option) || '–' }))} value={String(Math.max(0, part.options.indexOf(part.text)))} onSelect={at => void onTry({ kind: 'choose', ref: part.ref, at: Number(at) }, true)} />
  const act: LiveAct = part.kind === 'choice'
    ? { kind: 'choose', ref: part.ref, at: ((part.options?.indexOf(part.text) ?? -1) + 1) % Math.max(1, part.options?.length ?? 1) }
    : { kind: 'press', ref: part.ref }
  const button = <Button key={key} variant={part.kind === 'button' && part.isCentered ? 'primary' : undefined} label={faceOf(part, words) || label || '•'} onPress={() => onTry(act, true)} />
  return part.kind === 'check' && isLabelled ? <Box key={`${key}-row`} flexDirection="row" gap={1}>{button}<Text>{label}</Text></Box> : button
}

/** The prototype's own controls, such as whom to view it as: no part of the design, so they stand apart from it. */
function extrasView(els: Els, extras: readonly SketchPart[], onTry: ScreenView['onTry']): unknown {
  const { Box, Text } = els
  const controls = extras.filter(part => part.kind !== 'text')
  if (!controls.length) return null
  return (
    <Box key="screen-extras" flexDirection="row" flexWrap="wrap" columnGap={1}>
      <Text dimColor>{t('To try it with other data:')}</Text>
      {controls.map((part, index) => <Box key={`extra-${index}`}>{partView(els, part, onTry, true) as never}</Box>)}
    </Box>
  )
}

/** A screen in words: each thing it shows in its row, as far across as it stands there. */
export function sketchView(els: Els, live: Pick<KanaLive, 'rows'>, width: number, onTry?: ScreenView['onTry']): unknown {
  const { Box, Text } = els
  const inner = width - 4
  // Placed by the words as drawn: a translation takes other room.
  const asDrawn = (part: SketchPart) => ({ ...part, text: part.isTyped ? part.text : say(part.text) })
  return (
    <Box key="screen-sketch" borderStyle="round" paddingX={1} width={width} flexDirection="column">
      {live.rows.flatMap((row, at) => breakRow(row.parts, inner, asDrawn).map((parts, line) => {
        const places = placeRow(parts.map(asDrawn), inner)
        return (
          <Box key={`sketch-${at}-${line}`} flexDirection="row" marginTop={row.isApart && !line ? 1 : 0}>
            {parts.map((part, index) => {
              const { start, room } = places[index]!
              const gap = index ? 0 : start
              return (
                <Box key={`sketch-${at}-${line}-${index}`} width={room + gap} paddingLeft={gap} paddingRight={index < parts.length - 1 ? 1 : 0}>
                  {onTry ? partView(els, part, onTry) as never :
                    <Text bold={part.isStrong || part.kind === 'button'} color={part.kind === 'text' && !part.isStrong ? undefined : 'suggestion'}>
                      {part.kind === 'text' ? asDrawn(part).text : '[ ' + (faceOf(part, asDrawn(part).text) || part.label || '') + ' ]'}
                    </Text>}
                </Box>
              )
            })}
          </Box>
        )
      }))}
    </Box>
  )
}

/**
 * The screen's picture, pressed and typed into where it stands. The same
 * controls follow as the pane's own, for the keyboard and for where the
 * picture takes no press.
 */
function shotView(els: Els, live: KanaLive, title: string, view: ScreenView): unknown {
  const { Box, Text } = els
  const { Svg } = els as ElementTable<'desktop'>
  const width = Math.round(Math.min(SCREEN.width, Math.max(240, view.columns * 8)) * view.zoom)
  const sourceWidth = live.width || SCREEN.width
  const height = Math.round((width * live.height) / sourceWidth)
  // Desktop measures the SVG in pixels. A percentage Client height collapses
  // to one row over it. Reserve enough 20 px Desktop rows for the full image.
  const imageRows = height / 20
  const controls = live.rows.flatMap(row => row.parts).filter(part => part.kind !== 'text' && !part.isOff)
  return (
    <Box key="screen-live" flexDirection="column" gap={1}>
      <Box overflowX="scroll">
        <Box key="screen-stage" position="relative" alignSelf="flex-start" flexShrink={0}>
          <Svg width={width} height={height} alt={t('The {0} screen', say(title))}
            source={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sourceWidth} ${live.height}" width="${width}" height="${height}"><image href="${live.shot}" width="${sourceWidth}" height="${live.height}"/></svg>`} />
          <Box position="absolute" top={0} left={0} width="100%" height="100%">
            {h("Client", { module: "./touch.tsx", key: "screen-touch", props: { imageRows }, width: "100%", height: Math.ceil(imageRows) })}
          </Box>
        </Box>
      </Box>
      <Text dimColor>{t('This is the working screen: click it and type, or use its controls here.')}</Text>
      {controls.length > 0 && (
        <Box key="screen-controls" flexDirection="row" flexWrap="wrap" gap={1}>
          {controls.map((part, index) => <Box key={`control-${index}`}>{partView(els, part, view.onTry, true) as never}</Box>)}
        </Box>
      )}
    </Box>
  )
}

/** A mockup's screen: working where there is a browser, else its parts where they stand on it. */
function screenView(els: Els, group: DrawnGroup, view: ScreenView): unknown {
  const { Box, Text, Button } = els
  const width = Math.min(view.columns, SCREEN_COLUMNS)
  const rows = Math.round((width * SCREEN.height) / SCREEN.width / 2)
  const regions = group.regions ?? []
  const about = group.cards[0]
  const { live } = view
  const image = view.terminal && live && terminalPicture(els, live, width - 2, screenshotAlt(group.title), 'working-preview')
  const disclosure = image && live?.rows.length ? view.screenshot : undefined
  const fitsOutline = regions.length > 0 && regions.every(region => region.w * (width - 2) / 100 >= 18 && region.h * rows / 100 >= 3)
  return (
    <Box key="screen" flexDirection="column" gap={1}>
      {live?.shot && !view.terminal ? (
        apart(() => shotView(els, live, group.title, view)) as never
      ) : live?.rows.length ? (
        apart(() => sketchView(els, live, width, view.onTry)) as never
      ) : fitsOutline ? (
        <Box key="screen-frame" borderStyle="round" width={width} height={rows + 2}>
          {regions.map((region, index) => {
            const inner = width - 2
            const left = Math.round((region.x / 100) * inner)
            const top = Math.round((region.y / 100) * rows)
            const wide = Math.max(6, Math.min(inner - left, Math.round((region.w / 100) * inner)))
            const tall = Math.max(3, Math.min(rows - top, Math.round((region.h / 100) * rows)))
            return (
              <Box key={`region-${index}`} position="absolute" left={left} top={top} width={wide} height={tall} borderStyle="single" borderColor="suggestion" flexDirection="column">
                <Text wrap={tall > 4 ? 'wrap' : 'truncate-end'}><Text bold>{index + 1}</Text> {say(region.title)}</Text>
              </Box>
            )
          })}
        </Box>
      ) : null}
      {live ? (apart(() => extrasView(els, live.extras, view.onTry)) as never) : null}
      {disclosure && <Button key="screenshot" label={disclosure.open ? t('Hide screenshot') : t('Show screenshot')}
        onPress={disclosure.toggle} />}
      {(!disclosure || disclosure.open) && image}
      {about ? <Text>{say(about.title)}</Text> : null}
      {regions.length > 0 && (
        <Box key="screen-parts" flexDirection="column">
          {regions.map((region, index) => (
            <Text key={`part-${index}`}><Text bold>{index + 1}</Text> {say(region.title)}{region.change ? <Text dimColor> ({tr(region.change)})</Text> : null}</Text>
          ))}
        </Box>
      )}
    </Box>
  )
}
