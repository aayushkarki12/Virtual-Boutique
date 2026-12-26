import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type V3 = [number, number, number]

/** Metres covered by one repeat of a surface image. */
const TILE = 1.25

/**
 * Maps textures at real-world scale, so grain is the same size on a drawer front
 * and on a cabinet side, and always runs along the length of the board.
 */
export function mapToWorld(g: THREE.BufferGeometry, grain: 0 | 1 | 2, shift = 0) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a)
    const n = b.cross(c).toArray().map(Math.abs)
    const face = n.indexOf(Math.max(...n))
    const along = face === grain ? (face + 1) % 3 : grain
    const across = 3 - face - along
    for (let k = i; k < i + 3; k++) {
      uv[k * 2] = p.getComponent(k, across) / TILE + shift
      uv[k * 2 + 1] = p.getComponent(k, along) / TILE + shift * 1.7
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

const cache = new Map<string, THREE.BufferGeometry>()
const cached = (key: string, make: () => THREE.BufferGeometry) => {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key)!
}

/** A board with softened edges, which catch the light like real joinery. */
export function board([w, h, d]: V3, radius = 0.006, shift = 0) {
  return cached(`b${w},${h},${d},${radius},${shift}`, () => {
    const r = Math.min(radius, w * 0.3, h * 0.3, d * 0.3)
    const longest = [w, h, d].indexOf(Math.max(w, h, d)) as 0 | 1 | 2
    return mapToWorld(new RoundedBoxGeometry(w, h, d, 2, r), longest, shift)
  })
}

const rect = (s: THREE.Path, w: number, h: number) => { s.moveTo(-w / 2, -h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(w / 2, h / 2); s.lineTo(-w / 2, h / 2); s.closePath() }

/** A picture-frame moulding with a bevelled face. */
export const frame = (w: number, h: number, thick = 0.05, depth = 0.02) => cached(`f${w},${h},${thick},${depth}`, () => {
  const s = new THREE.Shape(), hole = new THREE.Path(), bevel = thick * 0.3
  rect(s, w - bevel * 2, h - bevel * 2)
  rect(hole, w - thick * 2 + bevel * 2, h - thick * 2 + bevel * 2)
  s.holes.push(hole)
  return mapToWorld(new THREE.ExtrudeGeometry(s, { depth: depth * 0.4, bevelThickness: depth * 0.6, bevelSize: bevel, bevelSegments: 4 }), 1)
})

const PROFILES: Record<string, [number, number][]> = {
  // [distance from the wall, height]
  cornice: [[0, 0], [0.03, 0], [0.03, 0.03], [0.05, 0.045], [0.06, 0.08], [0.1, 0.13], [0.16, 0.165], [0.17, 0.2], [0.21, 0.21], [0.21, 0.26], [0, 0.26]],
  skirting: [[0, 0], [0.032, 0], [0.032, 0.15], [0.026, 0.17], [0.014, 0.185], [0.012, 0.21], [0, 0.21]],
  rail: [[0, 0], [0.012, 0], [0.02, 0.014], [0.036, 0.024], [0.042, 0.04], [0.036, 0.056], [0.02, 0.064], [0.012, 0.078], [0, 0.078]],
  crown: [[0, 0], [0.012, 0], [0.012, 0.018], [0.03, 0.05], [0.058, 0.07], [0.062, 0.1], [0.078, 0.104], [0.078, 0.13], [0, 0.13]]
}
/** A moulding run along x, projecting towards +z, starting at y = 0. */
export const moulding = (name: keyof typeof PROFILES, length: number) => cached(`m${name}${length}`, () => {
  const s = new THREE.Shape(PROFILES[name].map(([x, y]) => new THREE.Vector2(x, y)))
  return mapToWorld(new THREE.ExtrudeGeometry(s, { depth: length, bevelEnabled: false }).translate(0, 0, -length / 2).rotateY(-Math.PI / 2), 0)
})

function archPath(s: THREE.Path, x: number, y: number, w: number, h: number) {
  const r = w / 2
  s.moveTo(x - r, y); s.lineTo(x + r, y); s.lineTo(x + r, y + h - r)
  s.absarc(x, y + h - r, r, 0, Math.PI, false)
  s.lineTo(x - r, y)
}
export type Arch = { x: number; y: number; w: number; h: number }

/** A thick panel with arched (or square) openings cut through it. Its foot is at y = 0. */
export function pierced(w: number, h: number, depth: number, openings: (Arch & { square?: boolean })[]) {
  const s = new THREE.Shape()
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath()
  for (const o of openings) {
    const hole = new THREE.Path()
    if (o.square) { hole.moveTo(o.x - o.w / 2, o.y); hole.lineTo(o.x + o.w / 2, o.y); hole.lineTo(o.x + o.w / 2, o.y + o.h); hole.lineTo(o.x - o.w / 2, o.y + o.h); hole.closePath() }
    else archPath(hole, o.x, o.y, o.w, o.h)
    s.holes.push(hole)
  }
  return mapToWorld(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 40 }), 1)
}

/** The metal trim around an arched opening. */
export const archTrim = (w: number, h: number, thick = 0.022) => cached(`a${w},${h},${thick}`, () => {
  const s = new THREE.Shape(), hole = new THREE.Path()
  archPath(s, 0, -thick, w + thick * 2, h + thick * 2)
  archPath(hole, 0, 0, w, h)
  s.holes.push(hole)
  return new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelThickness: 0.006, bevelSize: 0.004, bevelSegments: 3, curveSegments: 48 })
})
export const archFace = (w: number, h: number) => cached(`af${w},${h}`, () => {
  const s = new THREE.Shape()
  archPath(s, 0, 0, w, h)
  const g = new THREE.ShapeGeometry(s, 48), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h)
  return g
})

/** A round plinth with shallow vertical flutes. */
export const fluted = (r: number, h: number, flutes = 40) => cached(`fl${r},${h},${flutes}`, () => {
  const steps = flutes * 10
  const s = new THREE.Shape(Array.from({ length: steps }, (_, i) => {
    const a = (i / steps) * Math.PI * 2
    const rr = r - 0.016 * Math.pow(Math.abs(Math.sin((a * flutes) / 2)), 0.7)
    return new THREE.Vector2(Math.cos(a) * rr, Math.sin(a) * rr)
  }))
  return mapToWorld(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), 1)
})
