'use client'
import { Environment, Lightformer, MeshReflectorMaterial } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { SITE_NAME } from '@/lib/config'
import { Display, Label } from './Display'
import { archFace, archTrim, fluted, frame, moulding, pierced } from './geometry'
import { KitContext, Patch, Sign, Slab, useKit, useMaterials, type Kit } from './kit'
import { BAY, ROOM, type Cabinet, type Piece, type Plan } from './layout'

/** Values animated by GSAP and read on each frame. */
export type Rig = { x: number; y: number; z: number; yaw: number; pitch: number; door: number; dolly: number; px: number; py: number }

const LENGTH = ROOM.front - ROOM.back, MID = (ROOM.front + ROOM.back) / 2, WIDTH = ROOM.right - ROOM.left, H = ROOM.height
const DADO = 0.92

/* ---------- Walls ---------- */

/** One bay of wall panelling: a low panel, a chair rail and a tall panel with a second, finer frame inside. */
function Panelling({ x, width }: { x: number; width: number }) {
  const { joinery } = useKit()
  const top = H - 0.26, tall = top - DADO - 0.36
  return (
    <group position={[x, 0, 0]}>
      <mesh geometry={frame(width - 0.2, DADO - 0.42, 0.045, 0.026)} material={joinery} position={[0, 0.21 + (DADO - 0.21) / 2, 0]} receiveShadow />
      <mesh geometry={frame(width - 0.2, tall, 0.06, 0.034)} material={joinery} position={[0, DADO + 0.08 + 0.1 + tall / 2, 0]} receiveShadow />
      <mesh geometry={frame(width - 0.42, tall - 0.22, 0.022, 0.014)} material={joinery} position={[0, DADO + 0.08 + 0.1 + tall / 2, 0]} receiveShadow />
    </group>
  )
}

function Sconce({ x, y = 2.05 }: { x: number; y?: number }) {
  const { brass, lamp, halo } = useKit()
  return (
    <group position={[x, y, 0]}>
      <Patch size={[1.7, 2.1]} at={[0, 0.05, 0.045]} material={halo} order={1} />
      <Slab size={[0.15, 0.46, 0.018]} at={[0, 0.02, 0.05]} material={brass} radius={0.008} />
      <Slab size={[0.02, 0.02, 0.09]} at={[0, 0, 0.09]} material={brass} />
      <mesh material={lamp} position={[0, 0.02, 0.14]}><capsuleGeometry args={[0.04, 0.27, 8, 24]} /></mesh>
      {[-0.15, 0.19].map(o => <mesh key={o} material={brass} position={[0, o, 0.14]}><cylinderGeometry args={[0.044, 0.044, 0.026, 28]} /></mesh>)}
    </group>
  )
}

/** A long wall with panelling on either side of the built-in furniture. */
function SideWall({ side, gap }: { side: 'left' | 'right'; gap: number }) {
  const kit = useKit()
  const left = side === 'left'
  const centre = left ? MID + 5.6 : -(MID + 5.6)          // the furniture, measured along this wall
  const runs = [[-LENGTH / 2, centre - gap / 2], [centre + gap / 2, LENGTH / 2]]
  return (
    <group position={[left ? ROOM.left : ROOM.right, 0, MID]} rotation-y={left ? Math.PI / 2 : -Math.PI / 2}>
      <mesh position={[0, H / 2, 0]} material={kit.plaster} receiveShadow><planeGeometry args={[LENGTH, H]} /></mesh>
      <mesh geometry={moulding('cornice', LENGTH)} material={kit.joinery} position={[0, H - 0.26, 0]} />
      {runs.map(([from, to]) => {
        const length = to - from, n = Math.max(1, Math.round(length / 1.7)), step = length / n
        return (
          <group key={from}>
            <mesh geometry={moulding('skirting', length)} material={kit.joinery} position={[(from + to) / 2, 0, 0]} receiveShadow />
            <mesh geometry={moulding('rail', length)} material={kit.joinery} position={[(from + to) / 2, DADO, 0]} receiveShadow />
            {Array.from({ length: n }, (_, i) => <Panelling key={i} x={from + step * (i + 0.5)} width={step} />)}
            {Array.from({ length: n - 1 }, (_, i) => i).filter(i => i % 2 === (n > 3 ? 1 : 0)).map(i => <Sconce key={i} x={from + step * (i + 1)} />)}
          </group>
        )
      })}
    </group>
  )
}

function Mirror({ at, turn }: { at: [number, number, number]; turn: number }) {
  const kit = useKit()
  return (
    <group position={at} rotation-y={turn}>
      <Patch size={[1.5, 2.9]} at={[0.04, 1.42, 0.05]} material={kit.soft} />
      <mesh geometry={archFace(1.02, 2.3)} material={kit.mirror} position={[0, 0.32, 0.075]} />
      <mesh geometry={archTrim(1.02, 2.3, 0.045)} material={kit.brass} position={[0, 0.32, 0.07]} />
    </group>
  )
}

/** A low velvet bench on slim brass legs. */
function Bench({ at, turn }: { at: [number, number, number]; turn: number }) {
  const kit = useKit()
  return (
    <group position={at} rotation-y={turn}>
      <Patch size={[2, 0.95]} at={[0, 0.006, 0]} material={kit.soft} flat />
      <Slab size={[1.5, 0.16, 0.5]} at={[0, 0.42, 0]} material={kit.velvet} radius={0.055} cast />
      <Slab size={[1.44, 0.035, 0.44]} at={[0, 0.325, 0]} material={kit.brass} />
      {[-1, 1].flatMap(x => [-1, 1].map(z => <mesh key={`${x}${z}`} material={kit.brass} position={[x * 0.66, 0.16, z * 0.18]}><cylinderGeometry args={[0.013, 0.01, 0.32, 14]} /></mesh>))}
    </group>
  )
}

/** A brass ring of small globes. */
function Chandelier({ z, r = 0.95 }: { z: number; r?: number }) {
  const { brass, lamp, halo } = useKit()
  const y = 3.02, n = 14
  return (
    <group position={[0, y, z]}>
      <mesh material={brass} rotation-x={Math.PI / 2}><torusGeometry args={[r, 0.018, 12, 96]} /></mesh>
      <mesh material={brass} rotation-x={Math.PI / 2} position={[0, 0.1, 0]}><torusGeometry args={[r * 0.62, 0.012, 12, 80]} /></mesh>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2, x = Math.cos(a) * r, zz = Math.sin(a) * r
        return <group key={i} position={[x, 0, zz]}><mesh material={brass} position={[0, 0.03, 0]}><cylinderGeometry args={[0.02, 0.026, 0.05, 16]} /></mesh><mesh material={lamp} position={[0, 0.095, 0]}><sphereGeometry args={[0.05, 20, 16]} /></mesh></group>
      })}
      {[0, 1, 2].map(i => { const a = (i / 3) * Math.PI * 2 + 0.5; return <mesh key={i} material={brass} position={[Math.cos(a) * r * 0.62, 0.48, Math.sin(a) * r * 0.62]}><cylinderGeometry args={[0.006, 0.006, 0.8, 8]} /></mesh> })}
      <mesh material={halo} rotation-x={Math.PI / 2} position={[0, H - y - 0.14, 0]}><planeGeometry args={[4.6, 4.6]} /></mesh>
    </group>
  )
}

function Room({ plan, reflective }: { plan: Plan; reflective: boolean }) {
  const kit = useKit()
  const floor = useMemo(() => { const t = kit.marbleMap.clone(); t.repeat.set((WIDTH + 8) / 2.4, (LENGTH + 8) / 2.4); t.needsUpdate = true; return t }, [kit])
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, MID + 4]} receiveShadow>
        <planeGeometry args={[WIDTH + 8, LENGTH + 8]} />
        {reflective
          ? <MeshReflectorMaterial map={floor} resolution={1024} blur={[180, 60]} mixBlur={0.9} mixStrength={0.5} mirror={0.28} roughness={0.42} depthScale={0.5} minDepthThreshold={0.4} maxDepthThreshold={1.3} metalness={0} envMapIntensity={0.5} />
          : <meshStandardMaterial map={floor} roughness={0.32} envMapIntensity={0.6} />}
      </mesh>
      {/* ceiling with a sunken centre and hidden lights around its edge */}
      <mesh rotation-x={Math.PI / 2} position={[0, H, MID]} material={kit.ceiling}><planeGeometry args={[WIDTH, LENGTH]} /></mesh>
      {[-1, 1].map(s => (
        <group key={s}>
          <Slab size={[1.25, 0.14, LENGTH]} at={[s * (WIDTH / 2 - 0.62), H - 0.07, MID]} material={kit.ceiling} />
          <Slab size={[0.03, 0.02, LENGTH - 1.6]} at={[s * (WIDTH / 2 - 1.27), H - 0.03, MID]} material={kit.lamp} />
          {Array.from({ length: 8 }, (_, i) => (
            <group key={i} position={[s * (WIDTH / 2 - 0.7), H - 0.142, ROOM.front - 1.6 - i * 2.4]} rotation-x={Math.PI / 2}>
              <mesh material={kit.lamp}><circleGeometry args={[0.045, 24]} /></mesh>
              <mesh material={kit.brass}><ringGeometry args={[0.045, 0.062, 32]} /></mesh>
            </group>
          ))}
        </group>
      ))}
      <SideWall side="left" gap={plan.wallWidth + 0.5} />
      <SideWall side="right" gap={plan.casesWidth + 0.5} />
      {([[-1, 'left'], [1, 'right']] as const).map(([s, side]) => (
        <group key={side}>
          <Mirror at={[s * 4.2, 0, 1.65]} turn={(-s * Math.PI) / 2} />
          <Bench at={[s * 3.75, 0, 3.7]} turn={(-s * Math.PI) / 2} />
        </group>
      ))}
      <Chandelier z={0.6} />
      <Chandelier z={-7} r={0.8} />
    </group>
  )
}

/* ---------- Shopfront ---------- */

/** How far the shop windows sit towards the door from the middle of each wing. */
const WINDOW = 0.78

function Shopfront({ rig, pieces }: { rig: RefObject<Rig>; pieces: Piece[] }) {
  const kit = useKit()
  const left = useRef<THREE.Group>(null), right = useRef<THREE.Group>(null)
  const open = 1.5, top = 2.95, wing = 5.2
  const walls = useMemo(() => [-1, 1].map(s => pierced(wing, top, 0.34, [{ x: -s * WINDOW, y: 0.72, w: 2.3, h: 1.86, square: true }])), [])
  useEffect(() => () => walls.forEach(w => w.dispose()), [walls])
  useFrame(() => {
    const angle = rig.current.door * 1.72
    if (left.current) left.current.rotation.y = angle
    if (right.current) right.current.rotation.y = -angle
  })
  const door = (s: 1 | -1) => (
    <group position={[(s * open) / 2, top / 2, 0]}>
      <Slab size={[open - 0.08, top - 0.08, 0.014]} at={[0, 0, 0]} material={kit.glass} />
      {[-1, 1].map(e => <Slab key={e} size={[0.055, top - 0.02, 0.05]} at={[e * (open / 2 - 0.03), 0, 0]} material={kit.brass} />)}
      {[-1, 1].map(e => <Slab key={e} size={[open - 0.06, e < 0 ? 0.16 : 0.06, 0.05]} at={[0, e * (top / 2) - e * (e < 0 ? 0.09 : 0.04), 0]} material={kit.brass} />)}
      {[-1, 1].map(f => <mesh key={f} material={kit.brass} position={[s * (open / 2 - 0.17), -0.1, f * 0.07]}><cylinderGeometry args={[0.016, 0.016, 1.3, 18]} /></mesh>)}
    </group>
  )
  return (
    <group position={[0, 0, ROOM.front]}>
      {[-1, 1].map(s => (
        <group key={s} position={[s * (open + 0.06 + wing / 2), 0, 0]}>
          <mesh geometry={walls[s < 0 ? 0 : 1]} material={kit.walnut} position={[0, 0, -0.12]} receiveShadow />
          {/* window */}
          <group position={[-s * WINDOW, 1.65, 0]}>
            <mesh geometry={frame(2.4, 1.96, 0.05, 0.03)} material={kit.brass} position={[0, 0, 0.22]} />
            <Slab size={[2.5, 2.1, 0.04]} at={[0, 0, -0.62]} material={kit.linen} />
            <Patch size={[2.4, 2]} at={[0, 0, -0.59]} material={kit.wash} order={1} />
            <Patch size={[2.4, 1.9]} at={[0, 0, -0.585]} material={kit.corners} order={1} />
            <Slab size={[2.5, 0.06, 0.8]} at={[0, -0.96, -0.24]} material={kit.stone} />
            {[-1, 1].map(e => <Slab key={e} size={[0.04, 2, 0.6]} at={[e * 1.18, 0, -0.35]} material={kit.linen} />)}
            <Slab size={[2.2, 0.02, 0.03]} at={[0, 0.9, -0.05]} material={kit.lamp} />
            <Slab size={[0.8, 0.34, 0.42]} at={[0, -0.76, -0.25]} material={kit.stone} radius={0.012} />
            {pieces[s < 0 ? 0 : 1] && <Suspense fallback={null}><Display piece={pieces[s < 0 ? 0 : 1]} at={[0, -0.588, -0.22]} fit={[1.12, 0.98]} behind={0.35} /></Suspense>}
          </group>
          {/* panels below the window */}
          <mesh geometry={frame(2.4, 0.4, 0.045, 0.03)} material={kit.walnutDeep} position={[-s * WINDOW, 0.38, 0.22]} />
          <Slab size={[wing, 0.12, 0.06]} at={[0, 0.06, 0.245]} material={kit.walnutDeep} />
          {/* a pilaster and a light beside the door */}
          <Slab size={[0.5, top, 0.1]} at={[-s * (wing / 2 - 0.27), top / 2, 0.26]} material={kit.walnut} shift={0.37} />
          <mesh geometry={frame(0.36, top - 0.5, 0.03, 0.018)} material={kit.walnutDeep} position={[-s * (wing / 2 - 0.27), top / 2 + 0.05, 0.31]} />
          <group position={[-s * (wing / 2 - 0.27), 0, 0.28]}><Sconce x={0} /></group>
          <pointLight position={[-s * (wing / 2 - 0.27), 2.1, 1.1]} color="#ffd59a" intensity={4} distance={5} />
        </group>
      ))}
      {/* fascia with the name */}
      <Slab size={[13.6, 2.2, 0.34]} at={[0, top + 1.1, 0.05]} material={kit.walnut} />
      <mesh geometry={moulding('crown', 13.6)} material={kit.walnutDeep} position={[0, top, 0.22]} />
      <Slab size={[13.6, 0.016, 0.02]} at={[0, top - 0.01, 0.3]} material={kit.brass} />
      <Sign text={SITE_NAME.toUpperCase()} at={[0, top + 0.52, 0.235]} width={4.4} size={150} />
      <mesh geometry={moulding('crown', 13.6)} material={kit.walnutDeep} position={[0, top + 0.95, 0.22]} />
      <Patch size={[13, 1.6]} at={[0, 0.006, 0.7]} material={kit.soft} flat />
      <group ref={left} position={[-open, 0, 0]}>{door(1)}</group>
      <group ref={right} position={[open, 0, 0]}>{door(-1)}</group>
    </group>
  )
}

/* ---------- Displays ---------- */

/** Fluted stone plinths by the entrance with the season's featured pieces. */
function Island({ pieces }: { pieces: Piece[] }) {
  const kit = useKit()
  const spots: [number, number, number, number][] = [[0, 0.92, 0.7, 0.56], [-1.34, 0.6, 0.12, 0.5], [1.34, 0.72, 0.12, 0.5]]
  return (
    <group position={[0, 0, 0.6]}>
      <Patch size={[6, 5.6]} at={[0, 0.005, 0.2]} material={kit.soft} flat />
      <mesh material={kit.stone} position={[0, 0.05, 0.2]} receiveShadow><cylinderGeometry args={[2.3, 2.3, 0.09, 96]} /></mesh>
      <mesh material={kit.brass} position={[0, 0.02, 0.2]}><cylinderGeometry args={[2.315, 2.315, 0.022, 96]} /></mesh>
      {pieces.map((piece, i) => {
        const [x, h, z, r] = spots[i], y = 0.095
        return (
          <group key={piece.key} position={[x, y, z]}>
            <mesh material={kit.shadow} rotation-x={-Math.PI / 2} position={[0, 0.003, 0]}><circleGeometry args={[r * 1.5, 48]} /></mesh>
            <mesh material={kit.brass} position={[0, 0.02, 0]}><cylinderGeometry args={[r + 0.008, r + 0.008, 0.04, 72]} /></mesh>
            <mesh geometry={fluted(r, h - 0.2)} material={kit.stone} position={[0, 0.04, 0]} castShadow receiveShadow />
            <mesh material={kit.stone} position={[0, h - 0.08, 0]} castShadow receiveShadow><cylinderGeometry args={[r + 0.012, r + 0.012, 0.16, 72]} /></mesh>
            <mesh material={kit.brass} position={[0, h - 0.163, 0]}><cylinderGeometry args={[r + 0.018, r + 0.018, 0.01, 72]} /></mesh>
            <Label piece={piece} at={[0, h - 0.08, 0]} size={[0.62, 0.135]} lines={2} dark around={r + 0.015} />
            <Display piece={piece} at={[0, h + 0.002, 0.06]} fit={[0.92, 0.76]} lift={0.06} />
          </group>
        )
      })}
    </group>
  )
}

const DEPTH = 0.5
const SHELVES = [0.68, 1.5, 2.32]
const RISE = 0.82

/** Built-in walnut shelving: drawers below, lit linen-backed bays above. */
function HandbagWall({ plan }: { plan: Plan }) {
  const kit = useKit()
  const width = plan.wallWidth, out = width + 0.36
  const bays = Array.from({ length: plan.cols }, (_, i) => (i - (plan.cols - 1) / 2) * BAY)
  return (
    <group position={[ROOM.left, 0, plan.middle]} rotation-y={Math.PI / 2}>
      <Patch size={[out + 1.1, 4.4]} at={[0, 1.75, 0.05]} material={kit.soft} />
      <Patch size={[out + 0.9, 1.7]} at={[0, 0.005, 0.5]} material={kit.soft} flat />
      {/* sides, base and frieze */}
      {[-1, 1].map(s => <Slab key={s} size={[0.18, 3.18, DEPTH + 0.1]} at={[s * (width / 2 + 0.09), 1.59, (DEPTH + 0.1) / 2]} material={kit.walnut} shift={s * 0.21} />)}
      {[-1, 1].map(s => <mesh key={s} geometry={frame(0.11, 2.3, 0.012, 0.01)} material={kit.walnutDeep} position={[s * (width / 2 + 0.09), 1.84, DEPTH + 0.1]} />)}
      <Slab size={[out - 0.04, 0.09, DEPTH + 0.05]} at={[0, 0.045, (DEPTH + 0.05) / 2]} material={kit.walnutDeep} />
      <Slab size={[width, 0.5, DEPTH + 0.06]} at={[0, 0.34, (DEPTH + 0.06) / 2]} material={kit.walnutDeep} />
      {bays.map((x, i) => (
        <group key={x} position={[x, 0.335, DEPTH + 0.06]}>
          <Slab size={[BAY - 0.05, 0.44, 0.03]} at={[0, 0, 0.012]} material={kit.walnut} shift={i * 0.31} radius={0.008} />
          <mesh geometry={frame(BAY - 0.17, 0.31, 0.022, 0.014)} material={kit.walnutDeep} position={[0, 0, 0.026]} />
          <mesh material={kit.brass} rotation-z={Math.PI / 2} position={[0, 0.03, 0.062]}><cylinderGeometry args={[0.008, 0.008, 0.24, 14]} /></mesh>
          {[-0.1, 0.1].map(o => <mesh key={o} material={kit.brass} rotation-x={Math.PI / 2} position={[o, 0.03, 0.045]}><cylinderGeometry args={[0.006, 0.006, 0.035, 10]} /></mesh>)}
        </group>
      ))}
      <Slab size={[out + 0.02, 0.24, DEPTH + 0.12]} at={[0, 3.24, (DEPTH + 0.12) / 2]} material={kit.walnut} />
      <mesh geometry={moulding('crown', out + 0.1)} material={kit.walnutDeep} position={[0, 3.36, DEPTH + 0.06]} />
      <Slab size={[out + 0.1, 0.13, DEPTH + 0.06]} at={[0, 3.425, (DEPTH + 0.06) / 2]} material={kit.walnutDeep} />
      <Slab size={[out + 0.03, 0.012, 0.014]} at={[0, 3.125, DEPTH + 0.122]} material={kit.brass} />
      <Sign text="HANDBAGS" at={[0, 3.243, DEPTH + 0.127]} width={1.5} size={124} />
      {/* uprights between bays, with a brass edge */}
      {bays.slice(1).map((x, i) => (
        <group key={x}>
          <Slab size={[0.045, 2.5, DEPTH]} at={[x - BAY / 2, 1.88, DEPTH / 2 + 0.03]} material={kit.walnut} shift={i * 0.17} />
          <Slab size={[0.01, 2.44, 0.008]} at={[x - BAY / 2, 1.88, DEPTH + 0.032]} material={kit.brass} />
        </group>
      ))}
      {SHELVES.map((y, n) => (
        <group key={y}>
          <Slab size={[width, 0.03, DEPTH]} at={[0, y - 0.015, DEPTH / 2 + 0.03]} material={kit.walnut} shift={n * 0.4} />
          <Slab size={[width + 0.01, 0.116, 0.03]} at={[0, y - 0.058, DEPTH + 0.05]} material={kit.walnut} shift={n * 0.23 + 0.1} />
          <Slab size={[width, 0.007, 0.01]} at={[0, y + 0.001, DEPTH + 0.062]} material={kit.brass} />
          {bays.map(x => (
            <group key={x} position={[x, y, 0]}>
              <mesh material={kit.linen} position={[0, RISE / 2 - 0.05, 0.035]} receiveShadow><planeGeometry args={[BAY, RISE]} /></mesh>
              <Patch size={[BAY - 0.04, RISE - 0.1]} at={[0, RISE / 2 - 0.05, 0.038]} material={kit.wash} order={1} />
              <Patch size={[BAY - 0.04, RISE - 0.09]} at={[0, RISE / 2 - 0.05, 0.041]} material={kit.corners} order={1} />
              <Patch size={[BAY + 0.1, 0.5]} at={[0, 0.002, 0.1]} material={kit.soft} flat order={1} />
              <Slab size={[BAY - 0.14, 0.01, 0.022]} at={[0, RISE - 0.125, 0.3]} material={kit.lamp} />
            </group>
          ))}
        </group>
      ))}
      {plan.wall.map((piece, i) => {
        // Fill the eye-level shelf first, then the top, then the bottom.
        const row = [1, 2, 0][Math.floor(i / plan.cols)], x = bays[i % plan.cols], y = SHELVES[row]
        return (
          <group key={piece.key}>
            <Display piece={piece} at={[x, y, 0.33]} fit={[0.92, 0.6]} behind={0.275} />
            <Label piece={piece} at={[x, y - 0.06, DEPTH + 0.067]} size={[BAY - 0.08, 0.1]} />
          </group>
        )
      })}
    </group>
  )
}

/** Panelling that ties the jewellery cases together into one built-in piece. */
function JewelleryWall({ plan }: { plan: Plan }) {
  const kit = useKit()
  const out = plan.casesWidth + 0.36
  return (
    <group position={[ROOM.right, 0, plan.middle]} rotation-y={-Math.PI / 2}>
      <Patch size={[out + 1.1, 4.4]} at={[0, 1.75, 0.05]} material={kit.soft} />
      <Patch size={[out + 0.9, 2.1]} at={[0, 0.005, 0.6]} material={kit.soft} flat />
      <Slab size={[out, 3.36, 0.1]} at={[0, 1.68, 0.05]} material={kit.walnut} />
      <Slab size={[plan.casesWidth - 0.1, 0.86, 0.56]} at={[0, 0.43, 0.38]} material={kit.walnutDeep} />
      <Slab size={[out + 0.06, 0.24, 0.2]} at={[0, 3.24, 0.1]} material={kit.walnut} shift={0.3} />
      <mesh geometry={moulding('crown', out + 0.14)} material={kit.walnutDeep} position={[0, 3.36, 0.14]} />
      <Slab size={[out + 0.14, 0.13, 0.14]} at={[0, 3.425, 0.07]} material={kit.walnutDeep} />
      <Slab size={[out + 0.07, 0.012, 0.014]} at={[0, 3.125, 0.202]} material={kit.brass} />
      {plan.cabinets.map(c => {
        const x = c.z - plan.middle
        return (
          <group key={c.name} position={[x, 0, 0]}>
            <Slab size={[1.2, 1.1, 0.012]} at={[0, 2.5, 0.104]} material={kit.linen} radius={0.003} />
            <Patch size={[1.2, 1.1]} at={[0, 2.5, 0.114]} material={kit.wash} order={1} />
            <Patch size={[1.2, 1.1]} at={[0, 2.5, 0.116]} material={kit.corners} order={1} />
            <mesh geometry={frame(1.26, 1.16, 0.034, 0.024)} material={kit.brass} position={[0, 2.5, 0.1]} />
            <Slab size={[1.1, 0.012, 0.02]} at={[0, 3.03, 0.14]} material={kit.lamp} />
            <Sign text={c.name.toUpperCase()} at={[0, 2.36, 0.124]} width={1.12} size={132} dark />
          </group>
        )
      })}
    </group>
  )
}

/** A glass case: walnut base, stepped suede inside, slim brass edges. */
function JewelCase({ cabinet, plan }: { cabinet: Cabinet; plan: Plan }) {
  const kit = useKit()
  const w = 1.34, d = 0.62, base = 0.86, glassH = 0.98
  const two = cabinet.pieces.length > 3
  const perRow = two ? Math.ceil(cabinet.pieces.length / 2) : cabinet.pieces.length
  const rows = two ? [{ y: 0.05, z: 0.15 }, { y: 0.5, z: -0.1 }] : [{ y: 0.24, z: 0.04 }]
  const pad = two ? 0.32 : 0.37, lip = 0.088
  return (
    <group position={[ROOM.right - 0.43, 0, cabinet.z]} rotation-y={-Math.PI / 2}>
      {/* base */}
      <Slab size={[w - 0.08, 0.08, d - 0.06]} at={[0, 0.04, 0]} material={kit.brass} />
      <Slab size={[w, base - 0.08, d]} at={[0, 0.08 + (base - 0.08) / 2, 0]} material={kit.walnut} shift={cabinet.z * 0.37} cast />
      <Slab size={[w - 0.14, base - 0.24, 0.02]} at={[0, base / 2 + 0.03, d / 2]} material={kit.walnut} shift={cabinet.z * 0.61} />
      <mesh geometry={frame(w - 0.14, base - 0.24, 0.05, 0.026)} material={kit.walnutDeep} position={[0, base / 2 + 0.03, d / 2 + 0.006]} />
      <Slab size={[w + 0.02, 0.022, d + 0.02]} at={[0, base + 0.004, 0]} material={kit.brass} radius={0.004} />
      {/* interior */}
      <Slab size={[w - 0.05, 0.03, d - 0.05]} at={[0, base + 0.025, 0]} material={kit.velvet} />
      <Slab size={[w - 0.04, glassH - 0.03, 0.014]} at={[0, base + glassH / 2, -d / 2 + 0.03]} material={kit.velvet} radius={0.003} />
      <Patch size={[w - 0.05, glassH - 0.04]} at={[0, base + glassH / 2, -d / 2 + 0.039]} material={kit.wash} order={1} />
      <Patch size={[w - 0.05, glassH - 0.04]} at={[0, base + glassH / 2, -d / 2 + 0.041]} material={kit.corners} order={1} />
      {rows.map((row, r) => {
        const pieces = cabinet.pieces.slice(r * perRow, (r + 1) * perRow), step = pieces.length > 2 ? 0.42 : 0.52
        const front = row.z + 0.09, foot = -d / 2 + 0.045
        return (
          <group key={r} position={[0, base + 0.04 + row.y, 0]}>
            {/* the step the pads rest on, lettered along its front */}
            <Slab size={[w - 0.07, lip + (r || !two ? row.y : 0), front - foot]} at={[0, lip / 2 - (r || !two ? row.y / 2 : 0), (front + foot) / 2]} material={kit.velvet} radius={0.008} />
            <Slab size={[w - 0.07, 0.005, 0.006]} at={[0, lip, front]} material={kit.brass} />
            {pieces.map((piece, i) => {
              const x = (i - (pieces.length - 1) / 2) * step
              return (
                <group key={piece.key}>
                  <group position={[x, lip + pad / 2 - 0.004, row.z]} rotation-x={-0.16}>
                    <Slab size={[pad + 0.03, pad, 0.045]} at={[0, 0, 0]} material={kit.suede} radius={0.02} />
                    <Display piece={piece} at={[0, 0, 0.05]} fit={[pad * 0.94, pad * 0.88]} hang behind={0.026} lift={0.02} />
                  </group>
                  <Label piece={piece} at={[x, lip / 2 - 0.002, front + 0.003]} size={[step - 0.03, lip * 0.86]} lines={2} />
                </group>
              )
            })}
          </group>
        )
      })}
      {/* The glass never catches clicks, so the pieces inside can be picked up. */}
      <mesh material={kit.glass} position={[0, base + glassH / 2 + 0.01, 0]} raycast={() => null} renderOrder={6}><boxGeometry args={[w, glassH, d]} /></mesh>
      {[-1, 1].flatMap(x => [-1, 1].map(z => <Slab key={`${x}${z}`} size={[0.013, glassH, 0.013]} at={[(x * w) / 2, base + glassH / 2 + 0.01, (z * d) / 2]} material={kit.brass} radius={0.003} />))}
      {[-1, 1].map(z => <Slab key={z} size={[w + 0.013, 0.016, 0.016]} at={[0, base + glassH + 0.012, (z * d) / 2]} material={kit.brass} radius={0.003} />)}
      {[-1, 1].map(x => <Slab key={x} size={[0.016, 0.016, d]} at={[(x * w) / 2, base + glassH + 0.012, 0]} material={kit.brass} radius={0.003} />)}
      <Slab size={[w - 0.1, 0.008, 0.016]} at={[0, base + glassH - 0.006, d / 2 - 0.03]} material={kit.lamp} />
    </group>
  )
}

/** The end wall: deep, lit arches cut into walnut panelling. */
function Niches({ pieces }: { pieces: Piece[] }) {
  const kit = useKit()
  const cols = Math.min(4, Math.max(3, Math.ceil(pieces.length / 2)))
  const step = 1.42, w = 1.08, h = 1.04, deep = 0.32
  const rows = Math.ceil(pieces.length / cols), out = cols * step + 0.44
  const spots = useMemo(() => pieces.map((piece, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, pieces.length - row * cols)
    return { piece, x: ((i % cols) - (inRow - 1) / 2) * step, y: rows === 1 ? 1.15 : row === 0 ? 1.86 : 0.5 }
  }), [pieces, cols, rows])
  const panel = useMemo(() => pierced(out, 3.2, deep, spots.map(({ x, y }) => ({ x, y, w, h }))), [out, spots])
  useEffect(() => () => panel.dispose(), [panel])
  const flank = (WIDTH - out) / 2
  return (
    <group position={[0, 0, ROOM.back]}>
      <mesh position={[0, H / 2, 0]} material={kit.plaster}><planeGeometry args={[WIDTH, H]} /></mesh>
      <mesh geometry={moulding('cornice', WIDTH)} material={kit.joinery} position={[0, H - 0.26, 0]} />
      {[-1, 1].map(s => (
        <group key={s} position={[(s * (WIDTH + out)) / 4, 0, 0]}>
          <mesh geometry={moulding('skirting', flank)} material={kit.joinery} />
          <mesh geometry={moulding('rail', flank)} material={kit.joinery} position={[0, DADO, 0]} />
          <Panelling x={0} width={flank} />
          <Sconce x={0} />
        </group>
      ))}
      <Patch size={[out + 1, 4.3]} at={[0, 1.75, 0.05]} material={kit.soft} />
      <Patch size={[out + 0.8, 1.2]} at={[0, 0.005, 0.35]} material={kit.soft} flat />
      <mesh geometry={panel} material={kit.walnut} position={[0, 0, 0.03]} receiveShadow />
      <Slab size={[out + 0.05, 0.16, deep + 0.09]} at={[0, 0.08, (deep + 0.09) / 2]} material={kit.walnutDeep} />
      <Slab size={[out + 0.05, 0.2, deep + 0.08]} at={[0, 3.24, (deep + 0.08) / 2]} material={kit.walnut} shift={0.4} />
      <mesh geometry={moulding('crown', out + 0.14)} material={kit.walnutDeep} position={[0, 3.34, deep + 0.02]} />
      <Slab size={[out + 0.14, 0.13, deep + 0.02]} at={[0, 3.405, deep / 2]} material={kit.walnutDeep} />
      <Slab size={[out + 0.06, 0.012, 0.014]} at={[0, 3.135, deep + 0.082]} material={kit.brass} />
      <Sign text="WATCHES & SUNGLASSES" at={[0, 3.243, deep + 0.086]} width={2.3} size={92} />
      {spots.map(({ piece, x, y }) => {
        const low = piece.product.category.slug === 'sunglasses'
        return (
          <group key={piece.key} position={[x, y, 0]}>
            <mesh geometry={archFace(w, h)} material={kit.linen} position={[0, 0, 0.036]} />
            <mesh geometry={archFace(w, h)} material={kit.wash} position={[0, 0, 0.04]} renderOrder={1} />
            <Patch size={[w, h]} at={[0, h / 2, 0.043]} material={kit.corners} order={1} />
            <mesh geometry={archTrim(w, h)} material={kit.brass} position={[0, 0, deep + 0.03]} />
            <Slab size={[w + 0.12, 0.12, deep + 0.1]} at={[0, -0.06, (deep + 0.1) / 2 + 0.03]} material={kit.walnutDeep} />
            <Patch size={[w + 0.1, 0.36]} at={[0, 0.003, 0.12]} material={kit.soft} flat order={1} />
            {low && <Slab size={[0.62, 0.16, 0.18]} at={[0, 0.08, 0.2]} material={kit.stone} radius={0.01} />}
            <Display piece={piece} at={[0, low ? 0.161 : 0.002, 0.21]} fit={low ? [0.7, 0.5] : [0.72, 0.72]} behind={0.165} />
            <Label piece={piece} at={[0, -0.061, deep + 0.133]} size={[w + 0.08, 0.1]} />
          </group>
        )
      })}
    </group>
  )
}

/* ---------- Light and camera ---------- */

/** Moves the camera to wherever GSAP has put the rig. */
function CameraRig({ rig, fov }: { rig: RefObject<Rig>; fov: number }) {
  const { camera, invalidate, size } = useThree()
  const { wash } = useKit()
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.fov = fov
    // Draw the scene a little higher, leaving the bottom strip free for captions.
    cam.setViewOffset(size.width, size.height, 0, size.height * 0.07, size.width, size.height)
    cam.rotation.order = 'YXZ'
    invalidate()
  }, [camera, fov, invalidate, size])
  useFrame(() => {
    const r = rig.current
    camera.position.set(r.x, r.y, r.z + r.dolly)
    camera.rotation.set(r.pitch - r.py * 0.012, r.yaw - r.px * 0.03, 0)
    camera.translateX(r.px * 0.1)
    // The shelf lights come up as the doors open.
    wash.opacity = 0.2 + 0.3 * r.door
  }, -1)
  return null
}

/** Nothing that casts a shadow moves, so shadows are drawn once the room is in place and then kept. */
function StillShadows() {
  const { gl, invalidate } = useThree()
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    invalidate()
  }, [gl, invalidate])
  return null
}

const target = (x: number, y: number, z: number) => { const o = new THREE.Object3D(); o.position.set(x, y, z); return o }

function Lights() {
  const aim = useMemo(() => target(0, 0.4, 0.8), [])
  return (
    <>
      <ambientLight intensity={0.75} color="#fff8ef" />
      <hemisphereLight intensity={0.95} color="#fffaf2" groundColor="#c4ab90" />
      <primitive object={aim} />
      <spotLight position={[0.9, 3.7, 3.6]} target={aim} angle={0.8} penumbra={1} intensity={30} color="#fff2e0" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.02} shadow-radius={6} />
      <pointLight position={[0.4, 2.5, -5.6]} intensity={13} distance={9} color="#fff1dd" />
      <pointLight position={[-1, 2.4, -2.4]} intensity={6} distance={7} color="#fff1dd" />
      <pointLight position={[0, 2.3, -9.9]} intensity={9} distance={7} color="#fff1dd" />
      <pointLight position={[0, 2.4, 11]} intensity={14} distance={10} color="#ffdcae" />
      <Environment resolution={256} frames={1}>
        <color attach="background" args={['#66584a']} />
        <Lightformer intensity={4} color="#fff3dd" position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[3, 9, 1]} />
        <Lightformer intensity={2.4} color="#fff0d8" position={[-6, 1.5, 2]} rotation-y={Math.PI / 2} scale={[1.2, 5, 1]} />
        <Lightformer intensity={2.4} color="#fff4e0" position={[6, 1.5, -2]} rotation-y={-Math.PI / 2} scale={[1.2, 5, 1]} />
        <Lightformer intensity={1.6} color="#ffe9c8" position={[0, 1.5, 7]} rotation-y={Math.PI} scale={[5, 0.8, 1]} />
        <Lightformer intensity={1.6} color="#ffe9c8" position={[0, 1.5, -7]} scale={[5, 0.8, 1]} />
      </Environment>
    </>
  )
}

export default function Scene({ plan, rig, fov, reflective, pick, heldKey }: { plan: Plan; rig: RefObject<Rig>; fov: number; reflective: boolean; pick: Kit['pick']; heldKey: string | null }) {
  const kit = useMaterials()
  const value = useMemo(() => ({ ...kit, pick, heldKey }), [kit, pick, heldKey])
  const invalidate = useThree(s => s.invalidate)
  useEffect(() => invalidate(), [heldKey, invalidate])
  return (
    <KitContext.Provider value={value}>
      <color attach="background" args={['#1a100a']} />
      <CameraRig rig={rig} fov={fov} />
      <Lights />
      <Room plan={plan} reflective={reflective} />
      <Shopfront rig={rig} pieces={plan.window} />
      <Suspense fallback={null}>
        <Island pieces={plan.island} />
        <HandbagWall plan={plan} />
        <JewelleryWall plan={plan} />
        {plan.cabinets.map(c => <JewelCase key={c.name} cabinet={c} plan={plan} />)}
        <Niches pieces={plan.niches} />
        <StillShadows />
      </Suspense>
    </KitContext.Provider>
  )
}
