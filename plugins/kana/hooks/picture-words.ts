/**
 * The words in one of Kana's pictures, taken out to be translated and put
 * back where they stood.
 *
 * Her server draws an SVG of plain `<text>` lines and breaks a sentence over
 * several of them; translated line by line, a sentence came apart. Pure.
 */
const TEXT = /<text\b([^>]*)>([^<]*)<\/text>/g
const attribute = (tag: string, name: string) => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1]
const plain = (value: string) => value.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&amp;/g, '&')
const escaped = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const isWide = (letter: string) => /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(letter)
/** A line's rough width as a share of its letter size: Latin a little over half, Japanese whole. */
const widthOf = (value: string) => [...value].reduce((sum, letter) => sum + (isWide(letter) ? 1 : 0.55), 0)
/** A shorter line than this is a label of its own, however close the next stands. */
const SENTENCE = 24
/** How far past its old width a line may run before it is drawn tighter. */
const SLACK = 1.15

type Line = { start: number; end: number; tag: string; words: string; x: string | undefined; y: number; size: number }

/** The passages of a picture: a sentence broken over lines is one. */
function passages(svg: string): Line[][] {
  const out: Line[][] = []
  for (const found of svg.matchAll(TEXT)) {
    const tag = found[1]!
    const line: Line = { start: found.index, end: found.index + found[0].length, tag, words: plain(found[2]!).trim(), x: attribute(tag, 'x'), y: Number(attribute(tag, 'y')), size: Number(attribute(tag, 'font-size')) || 12 }
    const held = out.at(-1)
    const above = held?.at(-1)
    const step = above ? line.y - above.y : 0
    const isSameHand = above && ['font-size', 'font-weight', 'fill', 'text-anchor'].every(name => attribute(above.tag, name) === attribute(tag, name))
    // Lines were filled to a width: the next one's first word had no room left in this one.
    const widest = Math.max(...(held ?? []).map(item => item.words.length), line.words.length)
    const wasFull = above && above.words.length >= SENTENCE && above.words.length + 1 + (line.words.split(' ')[0]?.length ?? 0) > widest
    // A label broken inside its own box is centred, and goes on in small letters.
    const goesOn = above && attribute(tag, 'text-anchor') === 'middle' && above.words.includes(' ') && /^[a-z]/.test(line.words)
    if (held && above && isSameHand && (wasFull || goesOn) && line.x === above.x && step > 0 && step <= line.size * 1.9) held.push(line)
    else out.push([line])
  }
  return out
}

/** `words` broken into at most `count` lines, no fuller than they must be; Japanese breaks anywhere but before a closing mark. */
function broken(words: string, count: number, room: number): string[] {
  const pieces = words.match(/[A-Za-z0-9_./@:'’-]+[,;]?\s*|\s+|[^\s][、。，．）」』】!?！？)]*/gu) ?? [words]
  const fill = Math.max(room, (widthOf(words) / count) * 1.05)
  const lines = ['']
  for (const piece of pieces) {
    if (lines.length < count && lines.at(-1) && widthOf(lines.at(-1)! + piece.trimEnd()) > fill) lines.push('')
    lines[lines.length - 1] += piece
  }
  return lines.map(line => line.trim())
}

/** The same passages as plain, wrapping text on terminals without native images. */
export function pictureLabels(svg: string, say: (words: string) => string): string {
  return passages(svg).map(lines => lines.map(line => line.words).join(' ').trim()).filter(Boolean).map(say).join('\n')
}

/** The picture with every passage said by `say`; one that comes back as it was is left untouched. */
export function wordPicture(svg: string, say: (words: string) => string): string {
  let out = ''
  let from = 0
  for (const lines of passages(svg)) {
    const words = lines.map(line => line.words).join(' ')
    if (!words.trim()) continue
    const said = say(words)
    if (said === words) continue
    const room = Math.max(...lines.map(line => widthOf(line.words)))
    const drawn = broken(said, lines.length, room)
    lines.forEach((line, at) => {
      const text = drawn[at] ?? ''
      const isTight = widthOf(text) > room * SLACK
      out += `${svg.slice(from, line.start)}<text${line.tag}${isTight ? ` textLength="${Math.round(room * SLACK * line.size)}" lengthAdjust="spacingAndGlyphs"` : ''}>${escaped(text)}</text>`
      from = line.end
    })
  }
  return out + svg.slice(from)
}
