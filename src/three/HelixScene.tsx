import { OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { complement, hydrogenBonds, isPurine, type Base } from '../lib/genetics'
import { backbone, openness, RADIUS, RISE, type Strand } from '../lib/helix'
import type { Pick } from '../state/store'

export const BASE_COLOR: Record<Base, string> = { A: '#5ad7ee', T: '#f3d27a', C: '#f58ac6', G: '#a78bff' }
const GROUND = '#08080c'
const CAMERA_Z = 22
const CHORD = 2 * RADIUS * Math.sin(1.25)
const GAP = 0.5

export interface HelixProps {
  bases: Base[]
  changed: Set<number>
  pick: Pick | null
  onPick: (pick: Pick) => void
  separation: number
  labels: boolean
  rotate: boolean
  calm: boolean
  /** Lies on its side for the mutation lab. */
  horizontal?: boolean
  zoom?: { n: number; dir: 1 | -1 | 0 }
}

// Shared geometry and textures ------------------------------------------------
const slab = new RoundedBoxGeometry(1, 0.2, 0.66, 2, 0.07)
const hit = new THREE.BoxGeometry(1.15, 0.62, 1.05)
const ball = new THREE.SphereGeometry(0.2, 14, 10)
const ring = new THREE.CylinderGeometry(0.22, 0.22, 0.12, 5)
const bond = new THREE.BoxGeometry(1, 0.05, 0.05)

function letterTexture(text: string, color: string) {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const g = c.getContext('2d')!
  g.font = `600 ${text.length > 1 ? 50 : 66}px "Red Hat Mono", monospace`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 10
  g.strokeStyle = GROUND
  g.strokeText(text, 48, 52)
  g.fillStyle = color
  g.fillText(text, 48, 52)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function haloTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,255,255,.85)')
  r.addColorStop(0.25, 'rgba(255,255,255,.32)')
  r.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

const m4 = new THREE.Matrix4()
const pos = new THREE.Vector3()
const quat = new THREE.Quaternion()
const scl = new THREE.Vector3()
const euler = new THREE.Euler()
const col = new THREE.Color()

function put(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number) {
  pos.set(x, y, z)
  quat.setFromEuler(euler.set(0, yaw, 0))
  scl.set(sx, sy, sz)
  mesh.setMatrixAt(i, m4.compose(pos, quat, scl))
}

class StrandCurve extends THREE.Curve<THREE.Vector3> {
  constructor(private strand: Strand, private count: number, private separation: number) {
    super()
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    return target.set(...backbone(t * (this.count - 1), this.strand, this.count, this.separation))
  }
}

function Molecule({ bases, changed, pick, onPick, separation, labels, rotate, calm, horizontal }: HelixProps) {
  const n = bases.length
  const outer = useRef<THREE.Group>(null)
  const spin = useRef<THREE.Group>(null)
  const slabs = useRef<THREE.InstancedMesh>(null)
  const hits = useRef<THREE.InstancedMesh>(null)
  const balls = useRef<THREE.InstancedMesh>(null)
  const rings = useRef<THREE.InstancedMesh>(null)
  const bonds = useRef<THREE.InstancedMesh>(null)
  const tubes = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const glows = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const letters = useRef<THREE.Group>(null)
  const halos = useRef<THREE.Group>(null)
  const ends = useRef<THREE.Group>(null)
  const open = useRef(separation)
  const placed = useRef(false)
  const { size, camera, invalidate } = useThree()

  const partner = useMemo(() => bases.map(complement), [bases])
  const at = (i: number, strand: number) => (strand === 0 ? bases[i] : partner[i])

  const [fontReady, setFontReady] = useState(false)
  useEffect(() => {
    let live = true
    document.fonts?.load('600 66px "Red Hat Mono"').catch(() => {}).finally(() => live && setFontReady(true))
    return () => { live = false }
  }, [])
  const art = useMemo(() => {
    const letter = (text: string, color: string) => new THREE.SpriteMaterial({ map: letterTexture(text, color), transparent: true, depthWrite: false })
    return {
      A: letter('A', BASE_COLOR.A), T: letter('T', BASE_COLOR.T), C: letter('C', BASE_COLOR.C), G: letter('G', BASE_COLOR.G),
      five: letter('5′', '#ffffff'), three: letter('3′', '#ffffff'),
      halo: haloTexture(),
    }
  }, [fontReady])
  useEffect(() => () => {
    for (const x of Object.values(art)) {
      if (x instanceof THREE.SpriteMaterial) x.map?.dispose()
      x.dispose()
    }
  }, [art])

  /** Writes every instance for the given separation. Only runs when something moved. */
  const layout = (sep: number) => {
    if (!slabs.current || !hits.current || !balls.current || !rings.current || !bonds.current) return
    for (let i = 0; i < n; i++) {
      const p = [backbone(i, 0, n, sep), backbone(i, 1, n, sep)]
      const o = openness(i, n, sep)
      for (const s of [0, 1] as Strand[]) {
        const [x, y, z] = p[s]
        const [qx, , qz] = p[1 - s]
        const d = Math.hypot(qx - x, qz - z) || 1
        const ux = (qx - x) / d
        const uz = (qz - z) / d
        const yaw = Math.atan2(-uz, ux)
        const length = (CHORD - GAP - 0.5) * (isPurine(at(i, s)) ? 0.58 : 0.42)
        const mid = 0.25 + length / 2
        const id = s * n + i
        put(slabs.current, id, x + ux * mid, y, z + uz * mid, yaw, length, 1, 1)
        put(hits.current, id, x + ux * mid, y, z + uz * mid, yaw, length * 1.15, 1, 1)
        put(balls.current, id, x, y, z, 0, 1, 1, 1)
        put(rings.current, id, x + ux * 0.24, y, z + uz * 0.24, yaw, 1, 1, 1)
        const r = Math.hypot(x, z) || 1
        const sprite = letters.current?.children[id]
        // Letters sit just outside the backbone, facing away from the partner.
        sprite?.position.set(x - ux * 0.72 * (o > 0 ? 1 : RADIUS / r), y, z - uz * 0.72)
        if (halos.current) {
          for (const h of halos.current.children) {
            if (h.userData.id === id) h.position.set(x + ux * mid, y, z + uz * mid)
          }
        }
        if (s === 0) {
          const many = hydrogenBonds(bases[i])
          const start = 0.25 + length
          const cx = x + ux * (start + GAP / 2)
          const cz = z + uz * (start + GAP / 2)
          for (let b = 0; b < 3; b++) {
            const across = many === 2 ? (b - 0.5) * 0.3 : (b - 1) * 0.22
            const show = b < many ? Math.max(0, 1 - o * 5) : 0
            put(bonds.current, i * 3 + b, cx - uz * across, y, cz + ux * across, yaw, GAP * 0.8 * show, show, show)
          }
        }
      }
    }
    for (const mesh of [slabs.current, hits.current, balls.current, rings.current, bonds.current]) mesh.instanceMatrix.needsUpdate = true
    hits.current.computeBoundingSphere()

    for (const s of [0, 1] as Strand[]) {
      const curve = new StrandCurve(s, n, sep)
      const segments = Math.min(260, n * 6)
      for (const [mesh, radius, sides] of [[tubes[s].current, 0.115, 8], [glows[s].current, 0.3, 8]] as const) {
        if (!mesh) continue
        mesh.geometry.dispose()
        mesh.geometry = new THREE.TubeGeometry(curve, segments, radius, sides)
      }
    }
    ends.current?.children.forEach((c, k) => {
      const strand = (k & 1) as Strand
      const [x, y, z] = backbone(k < 2 ? -1.3 : n + 0.3, strand, n, sep)
      c.position.set(x * 1.12, y, z * 1.12)
    })
  }

  // Colours: the picked pair stays bright, the rest steps back a little.
  useLayoutEffect(() => {
    if (!slabs.current || !balls.current || !rings.current) return
    for (let i = 0; i < n; i++) {
      for (const s of [0, 1]) {
        const id = s * n + i
        const focus = !pick || pick.index === i
        col.set(BASE_COLOR[at(i, s)]).multiplyScalar(focus ? 1.15 : 0.62)
        slabs.current.setColorAt(id, col)
        col.set(s === 0 ? '#bfeefa' : '#d5cbff').multiplyScalar(focus ? 1 : 0.62)
        balls.current.setColorAt(id, col)
        rings.current.setColorAt(id, col)
      }
    }
    for (const mesh of [slabs.current, balls.current, rings.current]) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    invalidate()
  })

  useLayoutEffect(() => {
    layout(open.current)
    invalidate()
  })

  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05)
    let moving = false
    if (Math.abs(open.current - separation) > 0.001) {
      open.current = calm ? separation : THREE.MathUtils.damp(open.current, separation, 5, delta)
      if (Math.abs(open.current - separation) <= 0.001) open.current = separation
      layout(open.current)
      moving = true
    }

    if (outer.current && spin.current) {
      const aspect = size.width / size.height
      const fov = ((camera as THREE.PerspectiveCamera).fov * Math.PI) / 180
      const viewH = 2 * CAMERA_Z * Math.tan(fov / 2)
      const viewW = viewH * aspect
      const long = (n + 3.2) * RISE
      const across = (RADIUS + 0.9) * 2 + open.current * 3.4
      const tilt = horizontal ? Math.PI / 2 : aspect > 0.95 ? Math.min(1.02, 0.6 * aspect) : 0.1
      const w = long * Math.sin(tilt) + across * Math.cos(tilt)
      const h = long * Math.cos(tilt) + across * Math.sin(tilt)
      const fit = Math.min((viewW * 0.96) / w, (viewH * 0.95) / h)
      // Long strands keep a readable size and slide so the picked pair stays in view.
      const scale = Math.max(fit, Math.min(horizontal ? (viewH * 0.95) / across : 0.62, (viewH * 0.95) / across))
      const spare = Math.max(0, long * scale - (horizontal ? viewW : Math.hypot(viewW * Math.sin(tilt), viewH * Math.cos(tilt)))) / scale
      const target = pick && spare > 0 ? THREE.MathUtils.clamp((pick.index - (n - 1) / 2) * RISE, -spare / 2, spare / 2) : 0

      const ease = placed.current && !calm ? 1 - Math.exp(-6 * delta) : 1
      const g = outer.current
      g.rotation.z += (tilt - g.rotation.z) * ease
      g.scale.setScalar(g.scale.x + (scale - g.scale.x) * ease)
      const inner = spin.current
      inner.position.y += (target - inner.position.y) * ease
      if (Math.abs(scale - g.scale.x) > 0.001 || Math.abs(target - inner.position.y) > 0.005 || Math.abs(tilt - g.rotation.z) > 0.001) moving = true
      placed.current = true
      if (separation > 0) {
        // Turn the opening toward the viewer, or the gap would be hidden edge-on.
        const face = Math.round(inner.rotation.y / Math.PI) * Math.PI
        const left = face - inner.rotation.y
        inner.rotation.y += left * (calm ? 1 : 1 - Math.exp(-4 * delta))
        if (Math.abs(left) > 0.002) moving = true
      } else if (rotate && !calm) {
        inner.rotation.y += delta * 0.32
        moving = true
      }
    }
    if (moving) invalidate()
  })

  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6 || e.instanceId === undefined) return
    e.stopPropagation()
    onPick({ index: e.instanceId % n, strand: (e.instanceId >= n ? 1 : 0) as Strand })
  }

  const marked = useMemo(() => {
    const out: { id: number; color: string; size: number }[] = []
    for (const i of changed) out.push({ id: i, color: '#ffffff', size: 3.2 })
    if (pick && pick.index < n) {
      const id = pick.strand * n + pick.index
      out.push({ id, color: BASE_COLOR[pick.strand === 0 ? bases[pick.index] : partner[pick.index]], size: 4.4 })
    }
    return out
  }, [changed, pick, n, bases, partner])

  return (
    <group ref={outer}>
      <group ref={spin} rotation={[0, 0.5, 0]}>
        <instancedMesh key={`s${n}`} ref={slabs} args={[slab, undefined, n * 2]} frustumCulled={false}>
          <meshStandardMaterial roughness={0.36} metalness={0.05} />
        </instancedMesh>
        <instancedMesh key={`p${n}`} ref={balls} args={[ball, undefined, n * 2]} frustumCulled={false}>
          <meshStandardMaterial roughness={0.3} metalness={0.15} />
        </instancedMesh>
        <instancedMesh key={`r${n}`} ref={rings} args={[ring, undefined, n * 2]} frustumCulled={false}>
          <meshStandardMaterial roughness={0.5} />
        </instancedMesh>
        <instancedMesh key={`b${n}`} ref={bonds} args={[bond, undefined, n * 3]} frustumCulled={false}>
          <meshBasicMaterial color="#e9eaf6" transparent opacity={0.75} />
        </instancedMesh>
        <instancedMesh
          key={`h${n}`}
          ref={hits}
          args={[hit, undefined, n * 2]}
          frustumCulled={false}
          onClick={click}
          onPointerOver={() => { document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { document.body.style.cursor = '' }}
        >
          <meshBasicMaterial visible={false} />
        </instancedMesh>
        {[0, 1].map((s) => (
          <group key={s}>
            <mesh ref={tubes[s]} frustumCulled={false}>
              <meshStandardMaterial color={s === 0 ? '#8fe3f4' : '#b9a6ff'} emissive={s === 0 ? '#1b6f82' : '#4b36a8'} emissiveIntensity={0.55} roughness={0.35} />
            </mesh>
            <mesh ref={glows[s]} frustumCulled={false}>
              <meshBasicMaterial color={s === 0 ? '#5ad7ee' : '#a78bff'} transparent opacity={0.07} blending={THREE.AdditiveBlending} depthWrite={false} />
            </mesh>
          </group>
        ))}
        <group ref={letters} visible={labels}>
          {[0, 1].flatMap((s) => bases.map((_, i) => <sprite key={`${s}-${i}`} material={art[at(i, s)]} scale={0.92} />))}
        </group>
        <group ref={ends} visible={labels}>
          {[art.five, art.three, art.three, art.five].map((m, k) => <sprite key={k} material={m} scale={1.05} />)}
        </group>
        <group ref={halos}>
          {marked.map((h, k) => (
            <sprite key={k} scale={h.size} userData={{ id: h.id }}>
              <spriteMaterial map={art.halo} color={h.color} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
            </sprite>
          ))}
        </group>
      </group>
    </group>
  )
}

function Dust() {
  const points = useMemo(() => {
    const a = new Float32Array(110 * 3)
    for (let i = 0; i < 110; i++) {
      const r = (k: number) => ((Math.sin(i * k) * 43758.5453) % 1 + 1) % 1 - 0.5
      a.set([r(12.9) * 34, r(78.2) * 20, r(37.7) * 14 - 5], i * 3)
    }
    return a
  }, [])
  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[points, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.055} color="#8d8bb8" transparent opacity={0.55} depthWrite={false} />
    </points>
  )
}

function Controls({ zoom, horizontal }: Pick2) {
  const ref = useRef<React.ComponentRef<typeof OrbitControls>>(null)
  const { camera, invalidate } = useThree()
  useEffect(() => {
    if (!zoom || zoom.n === 0 || !ref.current) return
    if (zoom.dir === 0) ref.current.reset()
    else {
      const d = THREE.MathUtils.clamp(camera.position.length() * (zoom.dir > 0 ? 0.8 : 1.25), 6, 40)
      camera.position.setLength(d)
      ref.current.update()
    }
    invalidate()
  }, [zoom, camera, invalidate])
  return <OrbitControls ref={ref} enablePan={false} enableZoom={!horizontal} minDistance={6} maxDistance={40} rotateSpeed={0.7} zoomSpeed={0.7} />
}
type Pick2 = { zoom?: HelixProps['zoom']; horizontal?: boolean }

export default function HelixScene(props: HelixProps) {
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop="demand"
      camera={{ position: [0, 0, CAMERA_Z], fov: 32, near: 1, far: 80 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ touchAction: props.horizontal ? 'pan-y' : 'none' }}
      aria-hidden="true"
    >
      <color attach="background" args={[GROUND]} />
      <fog attach="fog" args={[GROUND, CAMERA_Z - 3, CAMERA_Z + 16]} />
      <hemisphereLight args={['#dfe9ff', '#2a2148', 1.5]} />
      <directionalLight position={[6, 9, 12]} intensity={2.4} color="#ffffff" />
      <directionalLight position={[-10, -4, 4]} intensity={1.6} color="#8f7bff" />
      <directionalLight position={[8, -8, -6]} intensity={1.3} color="#5ad7ee" />
      <Dust />
      <Molecule {...props} />
      <Controls zoom={props.zoom} horizontal={props.horizontal} />
    </Canvas>
  )
}
