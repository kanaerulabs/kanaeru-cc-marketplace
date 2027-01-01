/**
 * A mockup's screens kept running, so a person can try them from the pane.
 *
 * A picture alone could not be tried (2026-12-25), and no surface gives a mod
 * a web page to draw. So the saved prototype runs in a browser with no window
 * on this computer, and the pane shows what it looks like after every press.
 * The prototype was written by an agent: it stays in the sandboxed frame of
 * `screenPage`, and this module's own code runs beside it in a world its
 * scripts cannot reach.
 *
 * The hooks module opens the browser and its pipe.
 */
import type { KanaLive, SketchPart } from '../types'
import { SCREEN } from './blueprint-draw'
import { readRows, screenPage } from './screens'
import type { Screen } from './screens'
import { isRecord } from './steps'

export type Pipe = {
  send: (text: string) => Promise<unknown>
  /** What the browser wrote next; undefined once it has gone. */
  receive: () => Promise<string | undefined>
  close: () => Promise<unknown>
}
export type LiveEngine = {
  /** Undefined where this computer has no browser. */
  open: () => Promise<Pipe | undefined>
  /** Runs `work` after `ms` unless taken back. */
  after: (ms: number, work: () => void) => { cancel: () => void }
}

/** One thing a person does to a screen. `ref` is a control's number in the look it was pressed in; a point is a share of the picture. */
export type LiveAct =
  | { kind: 'press'; ref: number }
  | { kind: 'fill'; ref: number; text: string; isSent: boolean }
  | { kind: 'choose'; ref: number; at: number }
  | { kind: 'point'; x: number; y: number }
  | { kind: 'key'; key: string }
/** `words` are drawn in place of the screen's own; `wordsIn` names them. */
export type Dress = { words: Record<string, string>; wordsIn: string; isPictured: boolean; skipCapture?: boolean }

const ANSWER_MS = 20_000
/** An unused browser is put away: it holds memory the person's Mac wants back. */
const IDLE_MS = 5 * 60_000
const TALLEST = 3000
const LEAST = 360
// Journey cards and working mockups have about the width of a phone.
const CARD = { width: 480, height: 440 }
/** What an `Svg` holds, less its own words. */
const MOST_PICTURE = 128_000

/**
 * Runs in the screen's frame, in a world of its own: finds what a person sees
 * and can press there, and does what they ask. `items` keeps the controls of
 * the last look, so a number names one until the next.
 */
const HELPER = String.raw`(()=>{if(globalThis.kana)return
const flat=s=>s.replace(/\s+/g,' ').trim(),CONTROL='button,input,select,textarea,a[href],summary,[role=button],[role=tab],[role=menuitem],[role=link],[role=switch]'
const isSeen=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>2&&r.height>2&&s.visibility!=='hidden'&&s.opacity!=='0'}
const isAside=e=>/prototype (control|only|tool)|not part of the (app|product|design)/i.test((e.getAttribute('aria-label')||'')+' '+flat(e.innerText||'').slice(0,90))&&Boolean(e.querySelector(CONTROL))
let items=[],undo=[]
const root=()=>[...document.querySelectorAll('dialog[open],[role=dialog],[role=alertdialog]')].filter(isSeen).pop()||document.body
const look=()=>{items=[];const parts=[],words=new Set()
const add=(kind,text,r,more)=>{parts.push({kind,text:flat(text).slice(0,300),x:r.left,right:r.right,top:r.top,bottom:r.bottom,...more})}
const control=(kind,text,n,more)=>{items.push(n);add(kind,text,n.getBoundingClientRect(),{ref:items.length-1,off:n.disabled||n.getAttribute('aria-disabled')==='true',...more})}
const walk=(n,extra)=>{
if(n.nodeType===3){if(!n.data.trim()||!isSeen(n.parentElement))return;words.add(flat(n.data));const g=document.createRange();g.selectNodeContents(n);const all=g.getBoundingClientRect(),r=g.getClientRects()[0];if(!r)return;const s=getComputedStyle(n.parentElement);return add('text',n.data,{left:all.left,right:all.right,top:r.top,bottom:r.bottom},{strong:+s.fontWeight>=600||parseFloat(s.fontSize)>=20,extra})}
if(n.nodeType!==1||/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|SVG|OPTION)$/i.test(n.tagName))return
extra=extra||(isAside(n)&&![...n.children].some(isAside))
const label=flat((n.labels&&n.labels[0]&&n.labels[0].innerText)||n.getAttribute('aria-label')||n.placeholder||'')
if(/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)){if(n.type==='hidden'||!isSeen(n))return
if(/^(checkbox|radio)$/.test(n.type))return control('check',label,n,{on:n.checked,extra})
if(/^(submit|button|reset)$/.test(n.type)){words.add(flat(n.value));return control('button',n.value||'Submit',n,{extra})}
if(n.tagName==='SELECT'){const options=[...n.options].map(o=>flat(o.text));options.forEach(o=>words.add(o));return control('choice',options[n.selectedIndex]||'',n,{label,options,extra})}
if(n.placeholder)words.add(flat(n.placeholder))
return control('field',n.type==='password'?'•'.repeat(n.value.length):n.value||n.placeholder||'',n,{label,typed:Boolean(n.value),lines:n.tagName==='TEXTAREA',extra})}
if(n.matches('button,a[href],summary,[role=button],[role=tab],[role=menuitem],[role=link],[role=switch]')){if(!isSeen(n))return
const on=['aria-pressed','aria-selected','aria-checked','aria-current'].some(a=>n.hasAttribute(a)&&n.getAttribute(a)!=='false')
const w=document.createTreeWalker(n,4);while(w.nextNode())if(w.currentNode.data.trim())words.add(flat(w.currentNode.data))
return control('button',n.innerText||label||'',n,{on,extra})}
n.childNodes.forEach(c=>walk(c,extra))}
walk(root(),false)
return{width:Math.max(document.documentElement.scrollWidth,document.body.scrollWidth),parts:parts.filter(p=>p.text||p.ref!==undefined).slice(0,300),words:[...words].filter(Boolean),end:Math.ceil(Math.max(0,...[...document.body.querySelectorAll('*')].filter(e=>!e.childElementCount&&isSeen(e)&&getComputedStyle(e).position!=='fixed').map(e=>e.getBoundingClientRect().bottom))),height:Math.ceil(Math.max(document.documentElement.scrollHeight,document.body.scrollHeight))}}
const boxes=()=>items.map(e=>{const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height]})
const set=(o,p,v)=>{const was=o[p];o[p]=v;undo.push(()=>{if(o[p]===v)o[p]=was})}
const dress=words=>{const w=document.createTreeWalker(document.body,4),own=t=>Object.hasOwn(words,t)
while(w.nextNode()){const n=w.currentNode,t=flat(n.data);if(own(t)&&!/^(SCRIPT|STYLE)$/i.test(n.parentElement.tagName))set(n,'data',n.data.replace(n.data.trim(),()=>words[t]))}
document.querySelectorAll('[placeholder]').forEach(e=>{const t=flat(e.placeholder);if(own(t))set(e,'placeholder',words[t])})
document.querySelectorAll('input[type=submit],input[type=button]').forEach(e=>{const t=flat(e.value);if(own(t))set(e,'value',words[t])})}
const undress=()=>{undo.reverse().forEach(f=>f());undo=[]}
const middle=e=>{const r=e.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}}
const point=i=>{const e=items[i];if(!e||!e.isConnected)return null;e.scrollIntoView({block:'nearest'});const at=middle(e),hit=document.elementFromPoint(at.x,at.y)
if(hit&&(e.contains(hit)||hit.contains(e)))return at
e.click();return null}
const near=(x,y)=>{let best=null,least=15;for(const e of items){if(!e.isConnected)continue;const r=e.getBoundingClientRect(),far=Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));if(far<least){least=far;best=e}}
if(!best||least===0)return{x,y};const r=best.getBoundingClientRect();return{x:Math.min(r.right-2,Math.max(r.left+2,x)),y:Math.min(r.bottom-2,Math.max(r.top+2,y))}}
const tell=e=>{for(const t of['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))}
const fill=(i,text)=>{const e=items[i];if(!e||!e.isConnected)return;e.focus();e.value=text;tell(e)}
const choose=(i,at)=>{const e=items[i];if(!e||!e.isConnected)return;e.selectedIndex=at;tell(e)}
globalThis.kana={look,boxes,dress,undress,point,near,fill,choose}})()`

/** The keys a press can carry besides letters, by the names the surfaces give them. */
const KEYS: Record<string, { key: string; code: number; text?: string }> = {
  return: { key: 'Enter', code: 13, text: '\r' }, enter: { key: 'Enter', code: 13, text: '\r' },
  backspace: { key: 'Backspace', code: 8 }, delete: { key: 'Delete', code: 46 }, tab: { key: 'Tab', code: 9 }, escape: { key: 'Escape', code: 27 },
  up: { key: 'ArrowUp', code: 38 }, down: { key: 'ArrowDown', code: 40 }, left: { key: 'ArrowLeft', code: 37 }, right: { key: 'ArrowRight', code: 39 },
}
const keyNamed = (name: string) => KEYS[name.toLowerCase().replace(/^arrow/, '')]

/** The browser's own debugging talk over its pipe. Calls go one at a time, so each reads on until its own answer comes. */
function talk(pipe: Pipe, after: LiveEngine['after']) {
  let last = 0
  let rest = ''
  return async (method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<Record<string, unknown>> => {
    const id = ++last
    let timer: { cancel: () => void } | undefined
    const late = new Promise<never>((_, reject) => {
      timer = after(ANSWER_MS, () => reject(new Error('the browser did not answer')))
    })
    const answer = async () => {
      await pipe.send(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`)
      for (;;) {
        const end = rest.indexOf('\0')
        if (end < 0) {
          const more = await pipe.receive()
          if (more === undefined) throw new Error('the browser closed')
          rest += more
          continue
        }
        const said: unknown = JSON.parse(rest.slice(0, end))
        rest = rest.slice(end + 1)
        if (!isRecord(said) || said.id !== id) continue
        if (isRecord(said.error)) throw new Error(String(said.error.message))
        return isRecord(said.result) ? said.result : {}
      }
    }
    try {
      return await Promise.race([answer(), late])
    } finally {
      timer?.cancel()
    }
  }
}

/** `shown` is how much of its height the picture keeps: empty ground under the last thing on it is left off. */
type Page = { target: string; staticOnly?: boolean; session: string; context: number; width: number; height: number; shown: number }

export function liveScreens(engine: LiveEngine) {
  let browser: { pipe: Pipe; call: ReturnType<typeof talk> } | undefined
  let pages = new Map<string, Page>()
  let idle: { cancel: () => void } | undefined
  let line: Promise<unknown> = Promise.resolve()

  const quit = async () => {
    const going = browser
    browser = undefined
    pages = new Map()
    idle?.cancel()
    if (!going) return
    await going.call('Browser.close').catch(() => undefined)
    await going.pipe.close().catch(() => undefined)
  }
  /** One thing at a time: a press waits for the look before it. A browser that failed is not asked again. */
  const inTurn = <T>(work: () => Promise<T>): Promise<T> => {
    const next = line.then(async () => {
      try {
        return await work()
      } catch (error) {
        await quit()
        throw error
      } finally {
        idle?.cancel()
        if (browser) idle = engine.after(IDLE_MS, () => void inTurn(quit))
      }
    })
    line = next.catch(() => undefined)
    return next
  }

  const evaluate = async (page: Page, expression: string): Promise<unknown> => {
    const said = await browser!.call('Runtime.evaluate', { expression, contextId: page.context, returnByValue: true, awaitPromise: true }, page.session)
    if (isRecord(said.exceptionDetails)) throw new Error(`the screen could not be read: ${String((said.exceptionDetails.exception as { description?: string } | undefined)?.description ?? said.exceptionDetails.text).slice(0, 200)}`)
    return isRecord(said.result) ? said.result.value : undefined
  }
  /** Finds the prototype's frame, which lands a moment after the page, and settles in beside it. */
  const settle = async (page: Page, staticOnly = false): Promise<void> => {
    let why: unknown
    for (let tries = 0; tries < 60; tries++) {
      try {
        const { frameTree } = await browser!.call('Page.getFrameTree', {}, page.session)
        const child = isRecord(frameTree) && Array.isArray(frameTree.childFrames) ? frameTree.childFrames[0] : undefined
        if (child) {
          const world = await browser!.call('Page.createIsolatedWorld', { frameId: child.frame.id, worldName: 'kana' }, page.session)
          page.context = Number(world.executionContextId)
          if (await evaluate(page, staticOnly ? "location.href==='about:srcdoc'&&document.readyState==='complete'" : `location.href==='about:srcdoc'&&new Promise(done=>{const go=()=>setTimeout(()=>done(true),250);document.readyState==='complete'?go():addEventListener('load',go)})`)) {
            await evaluate(page, HELPER)
            return
          }
        }
      } catch (error) {
        // The frame moved on under the call; the next try finds it.
        why = error
      }
      if (!browser) break
      await browser.call('Runtime.evaluate', { expression: 'new Promise(done=>setTimeout(done,50))', awaitPromise: true }, page.session).catch(() => undefined)
    }
    throw why instanceof Error ? why : new Error('the screen did not open')
  }
  const resize = async (page: Page, height: number, width = page.width) => {
    if (page.height === height && page.width === width) return
    page.width = width
    page.height = height
    await browser!.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, page.session)
  }
  const openPage = async (screen: Screen): Promise<Page | undefined> => {
    if (!browser) {
      const pipe = await engine.open()
      if (!pipe) return undefined
      browser = { pipe, call: talk(pipe, engine.after) }
    }
    const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await browser.call('Target.attachToTarget', { targetId, flatten: true })
    const size = screen.compact ? CARD : SCREEN
    const page: Page = { target: String(targetId), staticOnly: screen.staticOnly, session: String(sessionId), context: 0, width: size.width, height: 0, shown: size.height }
    await resize(page, size.height)
    // Keep private HTML off disk and out of URLs. Send the sandboxed document over the existing pipe.
    const { frameTree } = await browser.call('Page.getFrameTree', {}, page.session)
    if (!isRecord(frameTree) || !isRecord(frameTree.frame) || typeof frameTree.frame.id !== 'string')
      throw new Error('the browser did not open a blank page')
    await browser.call('Page.setDocumentContent', { frameId: frameTree.frame.id, html: screenPage(screen) }, page.session)
    await settle(page, screen.staticOnly)
    if (!screen.preview) pages.set(screen.id, page)
    return page
  }
  /** Runs one of the helper's own; a screen that loaded itself anew is settled into again. */
  const ask = async (page: Page, call: string): Promise<unknown> => {
    try {
      return await evaluate(page, `kana.${call}`)
    } catch {
      await settle(page, page.staticOnly)
      await evaluate(page, 'kana.look()')
      return evaluate(page, `kana.${call}`)
    }
  }

  const look = async (page: Page, dress: Dress): Promise<KanaLive> => {
    let seen = await ask(page, 'look()')
    // Recheck for horizontal overflow after growth. A fixed-width mockup
    // needs the original viewport, including its own height measurement.
    const fitHeight = async () => {
      if (!isRecord(seen)) return
      const wanted = Math.min(TALLEST, Number(seen.height))
      if (wanted > page.height) {
        await resize(page, wanted)
        seen = await ask(page, 'look()')
      }
    }
    await fitHeight()
    if (page.width === CARD.width && isRecord(seen) && Number(seen.width) > page.width) {
      await resize(page, SCREEN.height, SCREEN.width)
      seen = await ask(page, 'look()')
      await fitHeight()
    }
    if (!isRecord(seen)) throw new Error('the screen could not be read')
    page.shown = Math.min(page.height, Math.max(LEAST, (Number(seen.end) || page.height) + 32))
    const { rows, extras } = readRows(seen.parts)
    const words = Array.isArray(seen.words) ? seen.words.filter((word): word is string => typeof word === 'string') : []
    if (dress.isPictured) await ask(page, `dress(${JSON.stringify(dress.words)})`)
    try {
      const shot = dress.skipCapture ? '' : await picture(page)
      return { rows, extras, words, shot, width: page.width, height: page.shown, wordsIn: dress.wordsIn }
    } finally {
      if (dress.isPictured) await ask(page, 'undress()')
    }
  }
  /** The screen as a picture an `Svg` can hold: whole where it fits, else pressed harder. */
  const picture = async (page: Page): Promise<string> => {
    const retina = page.width === CARD.width && page.shown <= 1500
    const formats = [{ format: 'png' }, { format: 'jpeg', quality: 80 }, { format: 'jpeg', quality: 45 }]
    for (const [index, as] of (retina ? [{ format: 'png' }, ...formats] : formats).entries()) {
      const { data } = await browser!.call('Page.captureScreenshot', { ...as, clip: { x: 0, y: 0, width: page.width, height: page.shown, scale: retina && index === 0 ? 2 : 1 } }, page.session)
      if (typeof data === 'string' && data.length < MOST_PICTURE && /^[A-Za-z0-9+/=]+$/.test(data)) return `data:image/${as.format};base64,${data}`
    }
    return ''
  }

  const click = async (page: Page, at: unknown) => {
    if (!isRecord(at)) return
    for (const type of ['mousePressed', 'mouseReleased'])
      await browser!.call('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', clickCount: 1 }, page.session)
  }
  const press = async (page: Page, name: string) => {
    const known = keyNamed(name)
    if (!known) return void ([...name].length === 1 && (await browser!.call('Input.insertText', { text: name }, page.session)))
    for (const type of ['keyDown', 'keyUp'])
      await browser!.call('Input.dispatchKeyEvent', { type, key: known.key, code: known.key, windowsVirtualKeyCode: known.code, ...(known.text && type === 'keyDown' ? { text: known.text } : {}) }, page.session)
  }
  const perform = async (page: Page, act: LiveAct) => {
    if (act.kind === 'press') await click(page, await ask(page, `point(${act.ref})`))
    else if (act.kind === 'point') await click(page, await ask(page, `near(${act.x * page.width},${act.y * page.shown})`))
    else if (act.kind === 'choose') await ask(page, `choose(${act.ref},${act.at})`)
    else if (act.kind === 'key') await press(page, act.key)
    else {
      await ask(page, `fill(${act.ref},${JSON.stringify(act.text)})`)
      if (act.isSent) await press(page, 'enter')
    }
    // What the press set going gets a moment to show.
    await evaluate(page, 'new Promise(done=>setTimeout(done,120))').catch(() => undefined)
  }

  return {
    /** The screen as it stands now, opened when it is not; undefined where there is no browser. */
    show: (screen: Screen, dress: Dress): Promise<KanaLive | undefined> => inTurn(async () => {
      const page = (!screen.preview && pages.get(screen.id)) || await openPage(screen)
      if (!page) return
      try {
        return await look(page, dress)
      } finally {
        if (screen.preview) await browser!.call('Target.closeTarget', { targetId: page.target })
      }
    }),
    /** Does one thing to the screen and looks again. One put away meanwhile starts anew, and is only shown: its controls may differ. */
    act: (screen: Screen, act: LiveAct, dress: Dress): Promise<{ live: KanaLive; isAnew: boolean } | undefined> => inTurn(async () => {
      const held = pages.get(screen.id)
      if (held) {
        await perform(held, act)
        return { live: await look(held, dress), isAnew: false }
      }
      const page = await openPage(screen)
      return page && { live: await look(page, dress), isAnew: true }
    }),
    close: (): Promise<void> => inTurn(quit),
  }
}
export type LiveScreens = ReturnType<typeof liveScreens>

/** The number a control answers to, where it can be pressed. */
export const canPress = (part: SketchPart): part is SketchPart & { ref: number } => part.ref !== undefined && !part.isOff
