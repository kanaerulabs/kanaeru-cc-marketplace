/**
 * The pane's colours in a terminal, readable on a dark and on a light ground.
 *
 * Claude Code's theme is one setting for the desktop app and every terminal,
 * so a light theme in a dark terminal (or the other way round) is ordinary,
 * and nothing tells a mod which ground it is on. Theme keys are drawn for the
 * theme's own ground: the light theme's navy tick has 1.2:1 on a dark one.
 * These have at least 3:1 on both, which `tests/ground.test.ts` holds.
 * A border takes them too.
 */
export const ON_ANY_GROUND: Readonly<Record<string, string>> = {
  suggestion: '#4f7df3',
  warning: '#b7791f',
  claude: '#d0694a',
  error: '#e0454b',
  merged: '#8b5cf6',
  inactive: '#808080',
}

/** A chip's fills, each with white words at 4.5:1 or more, whatever the theme calls its colours. */
export const CHIP_FILL: Readonly<Record<string, string>> = {
  suggestion: '#2f5fd0',
  success: '#25733f',
  warning: '#8a5200',
  claude: '#a84a2a',
  error: '#b3363c',
  merged: '#6d44c4',
  inactive: '#666666',
  '#d05fb5': '#a83c8f',
}

// The default works on both grounds. The opt-in palettes assume a dark terminal.
// The pane never repaints Claude Code's transcript or the terminal background.
type Colors = Readonly<Record<string, string>>
type Palette = { ink: Colors; fill: Colors }
const palettes: Record<string, Palette> = {
  default: { ink: ON_ANY_GROUND, fill: CHIP_FILL },
  tide: {
    ink: { suggestion: '#77d8ff', warning: '#ffd071', claude: '#63e3c2', error: '#ff9696', merged: '#a6bcff', inactive: '#b0bfd1' },
    fill: { ...CHIP_FILL, suggestion: '#16678d', claude: '#106960', merged: '#465f9c' },
  },
  iris: {
    ink: { suggestion: '#cab2ff', warning: '#ffc26b', claude: '#ff9bc9', error: '#ff9e97', merged: '#b5bdff', inactive: '#bfb9cf' },
    fill: { ...CHIP_FILL, suggestion: '#7047ac', claude: '#983866', merged: '#5955ac' },
  },
  matrix: {
    ink: { suggestion: '#9dffbf', warning: '#e2f78e', claude: '#41ff80', error: '#ff9999', merged: '#66e5b2', inactive: '#9ac6a5', success: '#51ec85', '#d05fb5': '#a1f992', '#1f8577': '#71ebbe' },
    fill: { ...CHIP_FILL, suggestion: '#11613a', claude: '#00602b', merged: '#235441', warning: '#496000', '#d05fb5': '#245b3c' },
  },
}

export const isTheme = (name: string) => Object.prototype.hasOwnProperty.call(palettes, name)
export const palette = (name: string): Palette => isTheme(name) ? palettes[name]! : palettes.default!

type Paint = { color?: string; backgroundColor?: string; dimColor?: boolean }

/** A Text's colours for any ground; a chip gets white words on a fill of its own. */
export function onAnyGround<P extends Paint>(props: P, colors = palette('default')): P {
  if (props.backgroundColor) return { ...props, backgroundColor: colors.fill[props.backgroundColor] ?? props.backgroundColor, color: '#ffffff' }
  const { dimColor, color, ...rest } = props
  // The tick says done by its shape, so it takes the terminal's own text colour.
  const shown = dimColor ? colors.ink.inactive : color && (colors.ink[color] ?? (color === 'success' ? undefined : color))
  return { ...rest, ...(shown ? { color: shown } : {}) } as P
}

/** A Box's border for any ground; one with no colour here (the prompt's grey) stays the theme's. */
export function borderOnAnyGround<P extends { borderColor?: unknown; borderDimColor?: boolean }>(props: P, colors = palette('default')): P {
  const shown = typeof props.borderColor === 'string' ? colors.ink[props.borderColor] : undefined
  if (!shown) return props
  const { borderDimColor: _dim, ...rest } = props
  return { ...rest, borderColor: shown } as P
}

/**
 * Markdown whose code words take the terminal's own text colour.
 *
 * Claude Code paints `code` in the theme's blue, which has 2.7:1 on a dark
 * ground under a light theme, and Markdown takes no colour from a mod. So the
 * words are drawn as text between literal backticks. A fenced block stays.
 */
export function codeOnAnyGround(markdown: string): string {
  let fence = ''
  return markdown.split('\n').map(line => {
    const mark = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
    if (fence) {
      if (mark?.startsWith(fence)) fence = ''
      return line
    }
    if (mark) {
      fence = mark
      return line
    }
    return line.replace(/(?<![\\`])(`+)(?!`)(.+?)(?<!`)\1(?!`)/g, (_, _ticks: string, code: string) =>
      // `\|` is how a table cell already writes a bar.
      `\\\`${code.trim().replace(/\\\||[!-/:-@[-`{-~]/g, found => (found === '\\|' ? found : `\\${found}`))}\\\``)
  }).join('\n')
}
