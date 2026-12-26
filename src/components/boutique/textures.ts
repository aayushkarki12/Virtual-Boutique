import * as THREE from 'three'

/* Light, shade and lettering, drawn on canvases. Wood, marble and linen are images in public/boutique. */

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(el)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

/** A lamp hidden along the top edge, washing down the panel. */
export const wash = () => canvas(256, 256, (c, w, h) => {
  const image = c.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = Math.abs(x / w - 0.5) * 2, v = y / h
    const light = Math.exp(-v * 3.1) * (1 - Math.pow(u, 5) * 0.6) + 0.1 * (1 - v)
    // A little grain hides the steps you would otherwise see in a smooth gradient.
    const a = light * 215 + (Math.random() - 0.5) * 5
    image.data.set([255, 232, 196, a], (y * w + x) * 4)
  }
  c.putImageData(image, 0, 0)
})

/** The shade that gathers in the corners of a recess. */
export const corners = () => canvas(256, 256, (c, w, h) => {
  const image = c.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const near = (d: number, reach: number) => Math.exp(-d / reach)
    const u = x / w, v = y / h
    const s = 1 - (1 - 0.62 * near(u, 0.09)) * (1 - 0.62 * near(1 - u, 0.09)) * (1 - 0.35 * near(v, 0.05)) * (1 - 0.7 * near(1 - v, 0.12))
    image.data.set([34, 17, 7, s * 215 + (Math.random() - 0.5) * 4], (y * w + x) * 4)
  }
  c.putImageData(image, 0, 0)
})

/** A soft-edged rectangle: the shadow a cabinet casts on the wall or floor. */
export const softShadow = () => canvas(256, 256, (c, w, h) => {
  c.shadowColor = 'rgba(30,15,6,1)'
  c.shadowBlur = 44
  c.shadowOffsetX = w * 2
  c.fillRect(48 - w * 2, 48, w - 96, h - 96)
})

export const contactShadow = () => canvas(128, 128, (c, w) => {
  const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
  g.addColorStop(0, 'rgba(24,11,3,.85)'); g.addColorStop(0.4, 'rgba(24,11,3,.42)'); g.addColorStop(1, 'rgba(24,11,3,0)')
  c.fillStyle = g; c.fillRect(0, 0, w, w)
})

/** A soft halo around a wall light. */
export const halo = () => canvas(256, 256, (c, w) => {
  const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2)
  g.addColorStop(0, 'rgba(255,220,165,.5)'); g.addColorStop(0.3, 'rgba(255,212,155,.24)'); g.addColorStop(1, 'rgba(255,200,130,0)')
  c.fillStyle = g; c.fillRect(0, 0, w, w)
})

const displayFont = () => getComputedStyle(document.documentElement).getPropertyValue('--font-marcellus') || 'serif'
const bodyFont = () => getComputedStyle(document.body).fontFamily

export async function loadFonts() {
  await Promise.all([document.fonts.load(`40px ${displayFont()}`), document.fonts.load(`500 40px ${bodyFont()}`)]).catch(() => {})
}

export type Ink = { name: string; price: string; sale: string }
export const GILT: Ink = { name: '#fff3dc', price: '#ecca8a', sale: '#f0a58c' }
export const DARK: Ink = { name: '#3a2417', price: '#7a5426', sale: '#8e2f2c' }

/** Name and price lettered straight onto the shelf edge, on one line or two. */
export const label = (name: string, price: string, note: string | null, ink: Ink, aspect: number, lines: 1 | 2) => canvas(1024, Math.round(1024 / aspect), (c, w, h) => {
  c.textBaseline = 'middle'
  const money = note ? `${price}  ${note}` : price
  let size = lines === 1 ? h * 0.74 : h * 0.48
  const set = (kind: 'name' | 'price') => { c.font = kind === 'name' ? `${size}px ${displayFont()}` : `500 ${size * 0.86}px ${bodyFont()}` }
  const measure = () => { set('name'); const a = c.measureText(name).width; set('price'); const b = c.measureText(money).width; return lines === 1 ? a + b + size * 0.8 : Math.max(a, b) }
  while (measure() > w * 0.97 && size > 12) size -= 1
  set('name'); const a = c.measureText(name).width
  set('price'); const b = c.measureText(money).width
  if (lines === 1) {
    const x = (w - (a + b + size * 0.8)) / 2
    set('name'); c.fillStyle = ink.name; c.fillText(name, x, h * 0.53)
    set('price'); c.fillStyle = note ? ink.sale : ink.price; c.fillText(money, x + a + size * 0.8, h * 0.53)
  } else {
    set('name'); c.fillStyle = ink.name; c.fillText(name, (w - a) / 2, h * 0.29)
    set('price'); c.fillStyle = note ? ink.sale : ink.price; c.fillText(money, (w - b) / 2, h * 0.75)
  }
})

/** Metal lettering: a light face over a dark offset, so it reads as raised from the surface. */
export const sign = (text: string, color: string, shade: string, size: number) => canvas(1400, 220, (c, w, h) => {
  c.textAlign = 'center'; c.textBaseline = 'middle'
  c.font = `${size}px ${displayFont()}`
  c.letterSpacing = `${size * 0.14}px`
  c.shadowColor = shade; c.shadowBlur = 5; c.shadowOffsetX = 3; c.shadowOffsetY = 5
  c.fillStyle = color
  c.fillText(text, w / 2 + size * 0.07, h / 2)
})
