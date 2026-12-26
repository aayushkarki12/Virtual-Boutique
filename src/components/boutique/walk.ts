import type { Plan, StopId } from './layout'
import { ROOM } from './layout'

/* The walk is a list of moments. The path between them is one smooth curve, so
   the camera never changes direction or speed abruptly, and rests at each stop. */

const CHANNELS = ['x', 'y', 'z', 'yaw', 'pitch', 'door'] as const
type Pose = Record<(typeof CHANNELS)[number], number>
type Key = { t: number } & Pose

/** Monotone cubic interpolation: smooth, without overshooting any key. */
function curve(keys: Key[], c: keyof Pose) {
  const n = keys.length
  const d = keys.slice(1).map((k, i) => (k[c] - keys[i][c]) / (k.t - keys[i].t))
  const m = keys.map((_, i) => {
    if (i === 0 || i === n - 1 || d[i - 1] * d[i] <= 0) return 0
    const a = keys[i].t - keys[i - 1].t, b = keys[i + 1].t - keys[i].t
    return (3 * (a + b)) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i])
  })
  return (t: number) => {
    let i = 0
    while (i < n - 2 && t > keys[i + 1].t) i++
    const a = keys[i], b = keys[i + 1], h = b.t - a.t, s = Math.min(1, Math.max(0, (t - a.t) / h))
    const s2 = s * s, s3 = s2 * s
    return (2 * s3 - 3 * s2 + 1) * a[c] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * b[c] + (s3 - s2) * h * m[i + 1]
  }
}

export function planWalk(plan: Plan, aspect: number, fov: number) {
  const portrait = aspect < 0.9
  const half = Math.tan((fov * Math.PI) / 360) * aspect
  // How far to slide along a display so that all of it passes in front of you.
  const slide = (width: number, distance: number) => Math.max(0, width / 2 - half * distance * 0.9)
  const L = Math.PI / 2, mid = plan.middle
  const bagX = portrait ? 0 : 1.75, caseX = portrait ? 1.1 : 0.5, nicheZ = ROOM.back + (portrait ? 4.3 : 5.2)
  const bags = slide(plan.wallWidth + 0.3, bagX - ROOM.left - 0.55)
  const cases = slide(plan.casesWidth + 0.1, ROOM.right - 0.75 - caseX)
  const niches = slide(4.5, nicheZ - ROOM.back - 0.4)
  const labels = {} as Record<StopId, number>
  const keys: Key[] = []
  let t = 0
  const to = (dt: number, pose: Partial<Pose>, stop?: StopId) => {
    t += dt
    keys.push({ ...(keys.at(-1) as Key), ...pose, t })
    if (stop) labels[stop] = t
  }
  keys.push({ t: 0, x: 0, y: 1.68, z: portrait ? 15.6 : 13.6, yaw: 0, pitch: 0.012, door: 0 })
  labels.entrance = 0
  to(0.9, { z: portrait ? 12.6 : 11, door: 0.72 })
  to(0.55, { z: portrait ? 10.4 : 9, door: 1 })
  to(1.2, { z: portrait ? 7.3 : 5.5, y: 1.66, pitch: -0.075 }, 'featured')
  to(0.7, { z: portrait ? 7.1 : 5.25 })
  // Round the plinths on the right, already turning to the shelves.
  to(0.75, { x: 1.5, z: 3, yaw: 0.2, pitch: -0.03 })
  to(0.85, { x: portrait ? 2.6 : 2.75, z: -0.6, yaw: 0.72, pitch: 0 })
  to(1.1, { x: bagX, y: 1.74, z: mid + bags, yaw: L, pitch: 0 }, 'handbags')
  to(0.6 + bags * 0.95, { z: mid - bags })
  // One loop around the room: left wall, end wall, right wall. The view only ever turns
  // one way, so nothing is passed twice.
  to(0.35, { z: mid - bags - 0.05 })
  to(0.8, { x: (bagX - niches) / 2, z: (mid - bags + nicheZ) / 2, yaw: L * 0.45, y: 1.75 })
  to(0.8, { x: -niches, y: 1.76, z: nicheZ, yaw: 0 }, 'accessories')
  to(0.6 + niches * 0.95, { x: niches })
  to(0.3, { x: niches + 0.02 })
  to(0.8, { x: (niches + caseX) / 2, z: (nicheZ + mid - cases) / 2, yaw: -L * 0.55, y: 1.68, pitch: -0.015 })
  to(0.8, { x: caseX, z: mid - cases, yaw: -L, y: 1.6, pitch: -0.03 }, 'jewellery')
  to(0.6 + cases * 0.95, { z: mid + cases })
  const read = CHANNELS.map(c => [c, curve(keys, c)] as const)
  return {
    labels, length: t,
    pose(at: number, out: Pose) { for (const [c, f] of read) out[c] = f(at) }
  }
}
