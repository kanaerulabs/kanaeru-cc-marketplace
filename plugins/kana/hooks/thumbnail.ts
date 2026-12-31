import type { KanaLive } from '../types'
import { isRecord } from './steps'

// Decode the browser's own screenshot in the empty outer document. No
// prototype code, user text or URLs enter this expression.
export function samplePicture(shot: string): string {
  if (!/^data:image\/(png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(shot)) return ''
  return `(async () => {
    const image = new Image()
    image.src = "${shot}"
    await image.decode()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingQuality = 'high'
    let x = 0, y = 0, width = image.width, height = image.height
    const draw = (w, h) => {
      canvas.width = w
      canvas.height = h
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, x, y, width, height, 0, 0, w, h)
      return ctx.getImageData(0, 0, w, h).data
    }
    // Keep a small border around the content when the page has solid margins.
    const w = 240, h = Math.max(1, Math.round(w * height / width))
    const sample = draw(w, h)
    let left = w, top = h, right = -1, bottom = -1
    for (let i = 0; i < w * h; i++) {
      if ([0,1,2].every(c => Math.abs(sample[4*i+c] - sample[c]) < 10)) continue
      const col = i % w, row = Math.floor(i / w)
      left = Math.min(left, col); right = Math.max(right, col)
      top = Math.min(top, row); bottom = Math.max(bottom, row)
    }
    if (right > left && bottom > top) {
      x = Math.max(0, left - 4) * image.width / w
      y = Math.max(0, top - 4) * image.height / h
      width = Math.min(w, right + 5) * image.width / w - x
      height = Math.min(h, bottom + 5) * image.height / h - y
    }
    return [92, 68, 54, 40, 28, 18].map(columns => {
      const rows = Math.max(1, Math.round(columns * height / width / 2))
      if (rows > 110) return null
      const rgba = draw(columns, 2 * rows)
      const pixels = new Uint32Array(columns * rows * 3)
      const rgb = i => (rgba[i*4] << 16) | (rgba[i*4+1] << 8) | rgba[i*4+2]
      for (let i = 0; i < columns * rows; i++) {
        const at = i + columns * Math.floor(i / columns)
        pixels[3*i] = 0x2580
        pixels[3*i+1] = rgb(at)
        pixels[3*i+2] = rgb(at + columns)
      }
      const bytes = new Uint8Array(pixels.buffer)
      let binary = ''
      for (let n = 0; n < bytes.length; n += 8192) binary += String.fromCharCode(...bytes.subarray(n, n + 8192))
      const cells = btoa(binary)
      return { columns, rows, cells }
    })
  })()`
}

export function rasterSizes(result: unknown): KanaLive['rasters'] {
  if (!Array.isArray(result)) return
  return result.filter(isRecord).flatMap(item => {
    const { columns, rows, cells } = item
    return typeof columns === 'number' && Number.isInteger(columns) && columns > 0 && columns <= 92 &&
      typeof rows === 'number' && Number.isInteger(rows) && rows > 0 && rows <= 110 &&
      typeof cells === 'string' && cells.length === columns * rows * 16 && /^[A-Za-z0-9+/]+$/.test(cells)
      ? [{ columns, rows, cells }] : []
  })
}
