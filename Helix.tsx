import { Component, lazy, Suspense, type ReactNode } from 'react'
import { complement, type Base } from '../lib/genetics'
import { openness, TWIST } from '../lib/helix'
import { hasWebGL } from '../state/hooks'
import type { HelixProps } from '../three/HelixScene'

const HelixScene = lazy(() => import('../three/HelixScene'))

/** Flat drawing of the same helix. Used when WebGL is missing, or by choice. */
export function FlatHelix({ bases, changed, pick, onPick, separation, labels }: HelixProps) {
  const step = 40
  const pad = 46
  const width = pad * 2 + (bases.length - 1) * step
  const height = 300
  const mid = height / 2
  const y = (i: number, strand: 0 | 1) => {
    const o = openness(i, bases.length, separation)
    const wave = Math.sin(i * TWIST + (strand === 1 ? Math.PI : 0) + 0.6) * 72
    return mid + wave * (1 - o) + (strand === 0 ? -1 : 1) * o * 92
  }
  const x = (i: number) => pad + i * step
  const path = (strand: 0 | 1) => {
    let d = ''
    for (let i = 0; i <= bases.length - 1; i += 0.2) d += `${d ? 'L' : 'M'}${x(i).toFixed(1)} ${y(i, strand).toFixed(1)}`
    return d
  }
  return (
    <div className="quiet-scroll flex h-full items-center overflow-x-auto">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="mx-auto shrink-0" aria-hidden="true">
        <path d={path(0)} fill="none" stroke="#5ad7ee" strokeWidth="5" strokeLinecap="round" opacity=".75" />
        <path d={path(1)} fill="none" stroke="#a78bff" strokeWidth="5" strokeLinecap="round" opacity=".75" />
        {bases.map((base, i) => {
          const a = y(i, 0)
          const b = y(i, 1)
          const m = (a + b) / 2
          const open = openness(i, bases.length, separation) > 0.15
          const dim = pick && pick.index !== i ? 0.55 : 1
          return ([[base, a, 0], [complement(base), b, 1]] as [Base, number, 0 | 1][]).map(([letter, end, strand]) => {
            const reach = open ? end + (strand === 0 ? 30 : -30) : m
            return (
              <g key={`${i}-${strand}`} className={`nt-${letter} cursor-pointer`} opacity={dim} onClick={() => onPick({ index: i, strand })}>
                <line x1={x(i)} x2={x(i)} y1={end} y2={reach} stroke="var(--c)" strokeWidth="9" />
                <circle cx={x(i)} cy={end} r="15" fill={changed.has(i) ? 'var(--c)' : '#08080c'} stroke="var(--c)" strokeWidth={pick?.index === i && pick.strand === strand ? 4 : 1.6} />
                {labels && (
                  <text x={x(i)} y={end + 5.5} textAnchor="middle" fontSize="16" fontWeight="600" fontFamily="var(--font-mono)" fill={changed.has(i) ? '#0b0b10' : 'var(--c)'}>
                    {letter}
                  </text>
                )}
              </g>
            )
          })
        })}
      </svg>
    </div>
  )
}

class Guard extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function Helix({ flat, ...props }: HelixProps & { flat?: boolean }) {
  if (flat) return <FlatHelix {...props} />
  const fallback = (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1"><FlatHelix {...props} /></div>
      <p className="px-5 pb-3 text-center text-sm text-mute">This browser has no 3D graphics (WebGL 2), so the helix is drawn flat. Everything else works.</p>
    </div>
  )
  if (!hasWebGL()) return fallback
  return (
    <Guard fallback={fallback}>
      <Suspense fallback={<div className="grid h-full place-content-center text-mute" role="status">Building the helix…</div>}>
        <HelixScene {...props} />
      </Suspense>
    </Guard>
  )
}
