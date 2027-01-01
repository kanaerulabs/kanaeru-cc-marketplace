/**
 * A mockup's working screens, from the prototype saved in its Blueprint.
 *
 * Kana's own page of a mockup held two of the bookshelf's four screens and a
 * bare layout grid (2026-12-24), so the pane makes each picture itself, from
 * the saved HTML. That HTML was written by an agent: it only ever runs in a
 * sandboxed frame with no origin, under a policy that lets it load nothing,
 * and the browser that pictures it resolves no host.
 *
 * Pure: the engine calls that read, write and run are the hooks module's.
 */
import type { SketchPart, SketchRow } from '../types'
import { isUrlPrototype, SCREEN } from './blueprint-draw'
import { isRecord, list, text, type Json } from './steps'

export type Screen = { id: string; title: string; html: string; preview?: boolean; compact?: boolean; staticOnly?: boolean }

/** Screens pictured of one Blueprint; the rest keep their outline. */
export const MOST_SCREENS = 12

const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

async function matchesDigest(value: string, expected: unknown): Promise<boolean> {
  if (typeof expected !== 'string' || !/^[a-f0-9]{64}$/.test(expected)) return false
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('') === expected
}

/** Match the web viewer's private-build-evidence rules inside this standalone plugin. */
async function screenHtml(screen: Json, meta: Json): Promise<string | undefined> {
  let html = typeof screen.htmlContent === 'string' ? screen.htmlContent : ''
  if (!('componentBuild' in screen)) return html
  const build = screen.componentBuild
  if (!isRecord(build) || !isRecord(build.source) || !isRecord(build.verification)) return
  const { source, verification } = build
  if (!nonempty(build.buildCommand) || !nonempty(verification.command) ||
    !nonempty(verification.verifiedAt) || !/^\d{4}-\d{2}-\d{2}T/.test(verification.verifiedAt) ||
    !Number.isFinite(Date.parse(verification.verifiedAt))) return

  if ('embeddedFileIndex' in source) {
    const index = source.embeddedFileIndex
    if (Object.keys(source).length !== 1 || 'assetsSha256' in build ||
      typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0) return
    const file = list(meta.sourceFiles)[index]
    if (!isRecord(file) || !nonempty(file.content) || file.content !== html || file.sha256 !== build.htmlSha256) return
  } else if (!nonempty(source.repository) || !nonempty(source.entrypoint) ||
    typeof source.revision !== 'string' || !/^[a-f0-9]{40}$/i.test(source.revision)) return

  if ('assetsSha256' in build) {
    const key = build.assetsSha256
    if (typeof key !== 'string' || !isRecord(meta.componentAssets) || !Object.hasOwn(meta.componentAssets, key)) return
    const assets = meta.componentAssets[key]
    if (typeof assets !== 'string' || !await matchesDigest(assets, key)) return
    html += assets
  }
  if (await matchesDigest(html, build.htmlSha256)) return html
}

export async function readScreens(content: string): Promise<Screen[]> {
  let data: unknown
  try {
    data = JSON.parse(content)
  } catch {
    return []
  }
  if (!isRecord(data)) return []
  const meta = isRecord(data._meta) ? data._meta : {}
  const screens: Screen[] = []
  for (const [at, screen] of list(data.screens).filter(isRecord).entries()) {
    const html = await screenHtml(screen, meta)
    if (nonempty(html) && !isUrlPrototype(screen.htmlContent))
      screens.push({ id: text(screen.id) || `screen-${at + 1}`, title: text(screen.name) || text(screen.title) || text(screen.id), html })
  }
  return screens
}

const escaped = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** A srcdoc frame takes on the page's policy, so a screen can load nothing. */
const POLICY = "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'"
const head = (title: string, style: string) => `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><title>${escaped(title)}</title><style>${style}</style></head>`
const frame = (screen: Screen) => `<iframe sandbox="${screen.staticOnly ? '' : 'allow-scripts allow-forms'}" title="${escaped(screen.title)}" srcdoc="${escaped(screen.html)}"></iframe>`

/** One screen alone, filling the window that is pictured. */
export const screenPage = (screen: Screen) =>
  `${head(screen.title, 'html,body{margin:0;height:100%;background:#fff}iframe{border:0;width:100%;height:100%;display:block}')}<body>${frame(screen)}</body></html>`

const MOST_ROWS = 60
type Measured = SketchPart & { left: number; right: number; top: number; bottom: number }

const KINDS: readonly SketchPart['kind'][] = ['text', 'button', 'field', 'check', 'choice']

/** The rows a measured screen reads in, top to bottom, and the prototype's own controls, which are no part of the design. */
export function readRows(data: unknown): { rows: SketchRow[]; extras: SketchPart[] } {
  const all = (Array.isArray(data) ? data : []).filter(isRecord).flatMap((item): Measured[] => {
    const [left, right, top, bottom] = [item.x, item.right, item.top, item.bottom].map(value => (typeof value === 'number' && Number.isFinite(value) ? value : undefined))
    if (left === undefined || right === undefined || top === undefined || bottom === undefined) return []
    return [{
      kind: KINDS.find(kind => kind === item.kind) ?? 'text',
      text: typeof item.text === 'string' ? item.text : '',
      x: 0,
      isStrong: item.strong === true,
      ...(typeof item.ref === 'number' ? { ref: item.ref } : {}),
      ...(typeof item.label === 'string' && item.label ? { label: item.label } : {}),
      ...(Array.isArray(item.options) ? { options: item.options.map(String) } : {}),
      ...(item.on === true ? { isOn: true } : {}),
      ...(item.off === true ? { isOff: true } : {}),
      ...(item.typed === true ? { isTyped: true } : {}),
      ...(item.lines === true ? { isLong: true } : {}),
      ...(item.extra === true ? { isExtra: true } : {}),
      left, right, top, bottom,
    }]
  })
  const bare = ({ left: _l, right: _r, top: _t, bottom: _b, ...part }: Measured, x: number): SketchPart => ({ ...part, x })
  const extras = all.filter(part => part.isExtra).map(part => bare(part, 0))
  const parts = all.filter(part => !part.isExtra)
  if (!parts.length) return { rows: [], extras }
  // The empty margins beside the content would only squeeze it.
  const from = Math.min(...parts.map(part => part.left))
  const across = Math.max(1, Math.max(...parts.map(part => part.right)) - from)
  const middle = (part: Measured) => (part.top + part.bottom) / 2
  const rows: Measured[][] = []
  for (const part of [...parts].sort((a, b) => middle(a) - middle(b))) {
    const row = rows.at(-1)
    // Things whose middles stand level are read as one row.
    if (row && middle(part) - middle(row[0]!) <= 10) row.push(part)
    else rows.push([part])
  }
  return {
    extras,
    rows: rows.slice(0, MOST_ROWS).map((row, at) => ({
      isApart: at > 0 && Math.min(...row.map(part => part.top)) - Math.max(...rows[at - 1]!.map(part => part.bottom)) > 18,
      parts: row.sort((a, b) => a.left - b.left).map(part => {
        const placed = bare(part, (part.left - from) / across)
        // A centered headline or wide button shrinks to its label in a terminal.
        // Position that label by its middle rather than the left edge of the box.
        if (row.length === 1 && (part.kind === 'button' || (part.kind === 'text' && part.right - part.left < across * 0.95)) &&
            Math.abs((part.left + part.right) / 2 - from - across / 2) < across * 0.035) placed.isCentered = true
        return placed
      }),
    })),
  }
}

/** The cells a text takes: Japanese letters stand two wide. */
const cellsOf = (value: string) => [...value].reduce((sum, letter) => sum + (/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/.test(letter) ? 2 : 1), 0)
const FIELD_CELLS = 26
/** A button's brackets, a tick and a choice's mark each take cells of their own. */
const ROOM: Record<SketchPart['kind'], number> = { text: 0, button: 4, field: 4, check: 5, choice: 6 }
const roomOf = (part: SketchPart) => Math.max(part.kind === 'field' ? FIELD_CELLS : 0, (part.kind === 'check' ? 0 : cellsOf(part.text)) + ROOM[part.kind])

/** A row as the lines it takes in a pane this wide: a button squeezed under its own words reads as rubble. */
export function breakRow(parts: readonly SketchPart[], inner: number, asDrawn = (part: SketchPart) => part): SketchPart[][] {
  const lines: SketchPart[][] = []
  let used = 0
  for (const part of parts) {
    const room = roomOf(asDrawn(part))
    if (lines.length && used + 1 + room <= inner) {
      lines.at(-1)!.push(part)
      used += 1 + room
    } else {
      lines.push([part])
      used = room
    }
  }
  return lines
}

/**
 * Where a row's things start, in cells, and the room each has. A cell is
 * coarser than a screen's pixel, so neighbours move along to keep their words
 * whole, first to the right and back from the edge; only a row with more
 * words than cells stays put, and wraps.
 */
export function placeRow(parts: readonly SketchPart[], inner: number): { start: number; room: number }[] {
  const rooms = parts.map(roomOf)
  const starts = parts.map((part, i) => Math.max(0, Math.min(inner - 6,
    part.isCentered ? Math.floor((inner - rooms[i]!) / 2) : Math.round(part.x * inner))))
  if (rooms.reduce((sum, room) => sum + room, parts.length - 1) <= inner) {
    for (let at = 1; at < parts.length; at++) starts[at] = Math.max(starts[at]!, starts[at - 1]! + rooms[at - 1]! + 1)
    for (let at = parts.length - 1, edge = inner; at >= 0; at--) edge = (starts[at] = Math.min(starts[at]!, edge - rooms[at]!)) - 1
  }
  return starts.map((start, at) => ({ start, room: Math.max(4, (starts[at + 1] ?? inner) - start) }))
}

/** Every screen to try out, one at a time. */
export const screensPage = (title: string, screens: readonly Screen[]) =>
  `${head(title, `html,body{margin:0;height:100%;font:14px system-ui;background:#fff;color:#111}body{display:flex;flex-direction:column}nav{display:flex;flex-wrap:wrap;gap:8px;padding:10px 14px;border-bottom:1px solid #ccc}button{font:inherit;min-height:32px;padding:4px 12px;border:1px solid #888;border-radius:6px;background:#fff;color:#111}button[aria-pressed=true]{background:#111;color:#fff}iframe{border:0;flex:1;width:100%}iframe[hidden]{display:none}`)}<body><nav>${screens.map((screen, at) => `<button aria-pressed="${at === 0}">${escaped(screen.title)}</button>`).join('')}</nav>${screens.map(frame).join('')}<script>
const buttons=[...document.querySelectorAll('nav button')],frames=[...document.querySelectorAll('iframe')]
const show=at=>{buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===at));frames.forEach((f,i)=>{f.hidden=i!==at})}
buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i)));show(0)
</script></body></html>`

/**
 * Starts a browser with no window, no network and nothing of the person's
 * profile, and talks to it over its pipe. The shell joins that pipe to the
 * one the engine holds, and takes the throwaway profile away once the browser
 * has gone, also when a reload ends it.
 */
export const browserArgs = (browser: string): string[] => [
  '/bin/sh', '-c', `umask 077
profile=$(/usr/bin/mktemp -d /tmp/kana-preview.XXXXXXXX) || exit 1
trap '/bin/rm -rf "$profile"' EXIT
trap : HUP INT TERM
"$0" "--user-data-dir=$profile" "$@" 3<&0 4>&1 >/dev/null 2>&1`,
  browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--disable-extensions', '--disable-background-networking',
  // A sandboxed frame in a process of its own is out of reach of the page's own session (2026-12-25).
  '--disable-features=IsolateSandboxedIframes',
  '--host-resolver-rules=MAP * ~NOTFOUND', '--remote-debugging-pipe', `--window-size=${SCREEN.width},${SCREEN.height}`, 'about:blank',
]

/** Where Chrome or its kin stands on a Mac. */
export const BROWSERS: readonly string[] = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
]
