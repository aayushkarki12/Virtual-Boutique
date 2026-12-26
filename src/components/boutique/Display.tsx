'use client'
import { useTexture } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import gsap from 'gsap'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { shortMoney } from '@/lib/config'
import type { V3 } from './geometry'
import { useKit } from './kit'
import type { Piece } from './layout'
import { DARK, GILT, label } from './textures'

/** The piece's own silhouette, blurred: the shadow it throws on whatever is behind it. */
const shadowMaterial = (map: THREE.Texture, opacity: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { map: { value: map }, opacity: { value: opacity } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 1.3 - 0.15; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D map; uniform float opacity; varying vec2 vUv;
    float cover(vec2 p) { vec2 inside = step(vec2(0.0), p) * step(p, vec2(1.0)); return texture2D(map, p, 3.0).a * inside.x * inside.y; }
    void main() {
      float a = 0.0;
      for (int i = 0; i < 16; i++) { float t = float(i) * 2.399963; a += cover(vUv + vec2(cos(t), sin(t)) * 0.1 * sqrt((float(i) + 0.5) / 16.0)); }
      gl_FragColor = vec4(0.09, 0.04, 0.015, a / 16.0 * opacity);
    }`
})

type Props = {
  piece: Piece; at: V3; fit: [number, number]
  /** Centred on its position instead of standing on it. */
  hang?: boolean
  /** Distance to the surface behind, where the shadow falls. */
  behind?: number
  lift?: number
}

/** A product photo standing in the room. It turns slightly towards the visitor and can be picked up. */
export function Display({ piece, at, fit, hang = false, behind, lift = 0.045 }: Props) {
  const { shadow, pick, heldKey } = useKit()
  const { camera, gl, invalidate } = useThree()
  const texture = useTexture(piece.image, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16 })
  const turn = useRef<THREE.Group>(null), mesh = useRef<THREE.Mesh>(null), cast = useRef<THREE.Mesh>(null)
  const { width, height } = texture.image as HTMLImageElement
  const scale = Math.min(fit[0] / width, fit[1] / height)
  const w = width * scale, h = height * scale
  const middle = hang ? 0 : h / 2
  const cover = useMemo(() => shadowMaterial(texture, 0.5), [texture])
  useEffect(() => () => cover.dispose(), [cover])
  const here = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    if (!turn.current?.parent) return
    const local = turn.current.parent.worldToLocal(here.copy(camera.position))
    turn.current.rotation.y = THREE.MathUtils.clamp(Math.atan2(local.x, local.z) * 0.6, -0.5, 0.5)
  })

  // Lifts towards you, and its shadow drops away and softens.
  const hover = (on: boolean) => {
    gl.domElement.style.cursor = on ? 'pointer' : ''
    if (!mesh.current) return
    const move = { duration: on ? 0.55 : 0.8, ease: on ? 'power3.out' : 'power2.inOut', overwrite: true, onUpdate: () => invalidate() }
    gsap.to(mesh.current.position, { y: on ? lift : 0, z: on ? lift * 2 : 0, ...move })
    gsap.to(cover.uniforms.opacity, { value: on ? 0.32 : 0.5, ...move })
    if (cast.current) gsap.to(cast.current.position, { y: middle - (on ? 0.045 : 0.02), ...move })
  }

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 8 || !mesh.current) return
    // Where is it on screen? The close-up starts from exactly there.
    const canvas = gl.domElement.getBoundingClientRect()
    const points = [[-w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2], [w / 2, -h / 2]].map(([x, y]) => {
      const p = mesh.current!.localToWorld(new THREE.Vector3(x, y, 0)).project(camera)
      return [canvas.left + ((p.x + 1) / 2) * canvas.width, canvas.top + ((1 - p.y) / 2) * canvas.height]
    })
    const xs = points.map(p => p[0]), ys = points.map(p => p[1])
    const left = Math.min(...xs), top = Math.min(...ys)
    hover(false)
    pick(piece, { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top })
  }

  const here_ = heldKey !== piece.key
  return (
    <group position={at}>
      <group ref={turn} position={[0, middle, 0]} visible={here_}>
        <mesh ref={mesh} renderOrder={3} onClick={click} onPointerOver={e => { e.stopPropagation(); hover(true) }} onPointerOut={() => hover(false)}>
          <planeGeometry args={[w, h]} />
          <meshBasicMaterial map={texture} transparent alphaTest={0.04} toneMapped={false} color={piece.product.stock ? '#fff8ec' : '#b9ab98'} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {behind !== undefined && here_ && <mesh ref={cast} material={cover} position={[0.025, middle - 0.02, -behind]} renderOrder={2} raycast={() => null}><planeGeometry args={[w * 1.3, h * 1.3]} /></mesh>}
      {!hang && here_ && <mesh material={shadow} rotation-x={-Math.PI / 2} position={[0, 0.003, 0]} renderOrder={2} raycast={() => null}><planeGeometry args={[w * 1.12, 0.26]} /></mesh>}
    </group>
  )
}

/** The name and price, lettered on a shelf edge or around a plinth. */
export function Label({ piece: { product }, at, size, lines = 1, dark = false, around, tilt = 0 }: { piece: Piece; at: V3; size: [number, number]; lines?: 1 | 2; dark?: boolean; around?: number; tilt?: number }) {
  const [w, h] = size
  const map = useMemo(() => label(product.name, shortMoney(product.price), product.stock === 0 ? 'Sold out' : product.compareAt ? `was ${shortMoney(product.compareAt)}` : null, dark ? DARK : GILT, w / h, lines), [product, w, h, lines, dark])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh position={at} rotation-x={tilt} raycast={() => null} renderOrder={2}>
      {around ? <cylinderGeometry args={[around, around, h, 32, 1, true, -w / around / 2, w / around]} /> : <planeGeometry args={[w, h]} />}
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  )
}
