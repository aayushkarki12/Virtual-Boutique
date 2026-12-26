'use client'
import { useTexture } from '@react-three/drei'
import { createContext, useContext, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { board, type V3 } from './geometry'
import type { Box } from '../store/StoreProvider'
import type { Piece } from './layout'
import { contactShadow, corners, halo, sign, softShadow, wash } from './textures'

export type Kit = ReturnType<typeof useMaterials> & { pick: (piece: Piece, box: Box) => void; heldKey: string | null }
export const KitContext = createContext<Kit | null>(null)
export const useKit = () => useContext(KitContext)!

const FILES = ['walnut', 'walnut-bump', 'marble', 'linen', 'linen-bump'].map(f => `/boutique/${f}.webp`)

/** Materials shared by the whole room. */
export function useMaterials() {
  const [walnut, walnutBump, marble, linen, linenBump] = useTexture(FILES)
  const kit = useMemo(() => {
    for (const t of [walnut, walnutBump, marble, linen, linenBump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.needsUpdate = true }
    for (const t of [walnut, marble, linen]) t.colorSpace = THREE.SRGBColorSpace
    const standard = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ dithering: true, ...p })
    const overlay = (map: THREE.Texture, p: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...p })
    return {
      walnut: standard({ map: walnut, bumpMap: walnutBump, bumpScale: 0.6, roughness: 0.42, envMapIntensity: 0.75 }),
      walnutDeep: standard({ map: walnut, bumpMap: walnutBump, bumpScale: 0.6, roughness: 0.5, color: '#b9a398', envMapIntensity: 0.6 }),
      linen: standard({ map: linen, bumpMap: linenBump, bumpScale: 0.8, roughness: 0.95, color: '#fffdf8', envMapIntensity: 0.7 }),
      velvet: standard({ map: linen, bumpMap: linenBump, bumpScale: 0.5, roughness: 1, color: '#76564a', envMapIntensity: 0.4 }),
      suede: standard({ roughness: 1, color: '#efe5d6', envMapIntensity: 0.7 }),
      plaster: standard({ color: '#e6dac7', roughness: 0.95, envMapIntensity: 0.6 }),
      joinery: standard({ color: '#f1e8d9', roughness: 0.55, envMapIntensity: 0.6 }),
      ceiling: standard({ color: '#f3eadb', roughness: 1, envMapIntensity: 0.45 }),
      stone: standard({ color: '#ece3d6', roughness: 0.55, envMapIntensity: 0.7 }),
      brass: standard({ color: '#dcbd86', metalness: 1, roughness: 0.26, envMapIntensity: 1.35 }),
      mirror: standard({ color: '#e9dfd0', metalness: 1, roughness: 0.06, envMapIntensity: 1 }),
      lamp: new THREE.MeshBasicMaterial({ color: '#fff1d6', toneMapped: false }),
      glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.07, roughness: 0.02, envMapIntensity: 1.8, depthWrite: false }),
      wash: overlay(wash(), { blending: THREE.AdditiveBlending, opacity: 0.4 }),
      corners: overlay(corners(), { opacity: 0.62 }),
      soft: overlay(softShadow(), { opacity: 0.55 }),
      shadow: overlay(contactShadow()),
      halo: overlay(halo(), { blending: THREE.AdditiveBlending, opacity: 0.45 }),
      marbleMap: marble
    }
  }, [walnut, walnutBump, marble, linen, linenBump])
  useEffect(() => () => { for (const m of Object.values(kit)) if (m instanceof THREE.Material) m.dispose() }, [kit])
  return kit
}

/** A board, slab or bar with softened edges. */
export const Slab = ({ size, at, material, radius, shift = 0, cast = false }: { size: V3; at: V3; material: THREE.Material; radius?: number; shift?: number; cast?: boolean }) => (
  <mesh position={at} geometry={board(size, radius, shift)} material={material} castShadow={cast} receiveShadow />
)

const PLANE = new THREE.PlaneGeometry(1, 1)
/** A flat patch of light, shade or lettering laid over a surface. */
export const Patch = ({ size, at, material, flat = false, order = 0 }: { size: [number, number]; at: V3; material: THREE.Material; flat?: boolean; order?: number }) => (
  <mesh geometry={PLANE} material={material} position={at} scale={[size[0], size[1], 1]} rotation-x={flat ? -Math.PI / 2 : 0} renderOrder={order} raycast={() => null} />
)

export function Sign({ text, at, width, dark = false, size = 120 }: { text: string; at: V3; width: number; dark?: boolean; size?: number }) {
  const map = useMemo(() => sign(text, dark ? '#4a2f1c' : '#f0d6a2', dark ? 'rgba(0,0,0,0)' : 'rgba(18,8,3,.85)', size), [text, dark, size])
  useEffect(() => () => map.dispose(), [map])
  return <mesh position={at} raycast={() => null}><planeGeometry args={[width, (width * 220) / 1400]} /><meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} /></mesh>
}
