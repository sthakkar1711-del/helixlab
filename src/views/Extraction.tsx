import { useMemo } from 'react'
import { Staged } from '../components/Staged'
import { Panel } from '../components/ui'
import { useSize } from '../state/hooks'

const STAGES = [
  { name: 'Whole cell', text: 'DNA sits inside the nucleus, packed among proteins and wrapped in membranes.' },
  { name: 'Open the cell', text: 'The membranes are broken apart, and everything inside spills into the liquid.' },
  { name: 'Separate the parts', text: 'Proteins and membrane pieces behave differently from DNA, so they can be drawn away from it.' },
  { name: 'Collect the DNA', text: 'What remains is DNA. In large amounts it clumps into pale threads that can be seen without a microscope.' },
]

export default function Extraction() {
  return (
    <Staged
      title="DNA Extraction"
      intro="How DNA is parted from everything else in a cell."
      stages={STAGES}
      scene={(stage) => <Scene stage={stage} />}
      notes={
        <Panel title="What this leaves out">
          <p>This shows the idea only. It is not a protocol, so it names no chemicals, amounts, times or settings, and nothing is drawn to scale.</p>
        </Panel>
      }
    />
  )
}

// Repeatable scatter, so every visit looks the same.
const noise = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

function Scene({ stage }: { stage: number }) {
  const [ref, { width: w, height: h }] = useSize<HTMLDivElement>()
  const r = Math.min(w * 0.36, h * 0.355)
  const cx = w / 2
  const cy = h / 2

  const proteins = useMemo(() => Array.from({ length: 22 }, (_, i) => {
    // Spread around the nucleus, leaving a gap at the bottom for its label.
    const a = ((114 + (i / 21) * 312 + (noise(i, 1) - 0.5) * 9) * Math.PI) / 180
    const d = (i % 2 ? 0.62 : 0.84) + (noise(i, 2) - 0.5) * 0.08
    return { a, d, u: noise(i, 3), v: noise(i, 4), size: 0.045 + noise(i, 5) * 0.035 }
  }), [])
  const pieces = 18

  const thread = useMemo(() => {
    let d = ''
    for (let i = 0; i <= 700; i++) {
      const t = i / 700
      const a = t * Math.PI * 2 * 7
      const rad = 0.3 + 0.62 * Math.abs(Math.sin(t * Math.PI * 5.2))
      d += `${i ? 'L' : 'M'}${(Math.cos(a) * rad * 100).toFixed(1)} ${(Math.sin(a * 1.27) * rad * 74).toFixed(1)}`
    }
    return d
  }, [])

  const dnaScale = [r * 0.0036, r * 0.0062, r * 0.0062, r * 0.0088][stage]
  const dnaY = [cy, cy, cy - r * 0.52, cy][stage]

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={`${STAGES[stage].name}: ${STAGES[stage].text}`}>
          {/* Vessel */}
          <path
            d={`M${cx - r * 1.12} ${cy - r * 1.08} V${cy + r * 0.72} Q${cx - r * 1.12} ${cy + r * 1.08} ${cx - r * 0.76} ${cy + r * 1.08} H${cx + r * 0.76} Q${cx + r * 1.12} ${cy + r * 1.08} ${cx + r * 1.12} ${cy + r * 0.72} V${cy - r * 1.08}`}
            fill="#5ad7ee" fillOpacity=".04" stroke="#f5f5f8" strokeOpacity=".45" strokeWidth="1.5" className="glide-slow" style={{ opacity: stage === 2 ? 1 : 0 }}
          />
          {/* Cell body */}
          <circle cx={cx} cy={cy} r={r} fill="#5ad7ee" className="glide-slow" style={{ opacity: stage === 0 ? 0.07 : 0 }} />
          {/* Outer and nuclear membranes, in pieces */}
          {[{ rad: r, color: '#5ad7ee', width: 5 }, { rad: r * 0.44, color: '#a78bff', width: 4 }].map((m, layer) =>
            Array.from({ length: layer ? 10 : pieces }, (_, i) => {
              const total = layer ? 10 : pieces
              const a0 = (i / total) * 360
              const span = 360 / total + (stage === 0 ? 0.6 : 0)
              const rad = (d: number) => (d * Math.PI) / 180
              const half = rad(span / 2)
              const px = m.rad * Math.sin(half)
              const sag = m.rad * (1 - Math.cos(half))
              const mid = rad(a0 + span / 2)
              const spread = stage === 0 ? 1 : 1 + noise(i, 8 + layer) * (layer ? 1.1 : 0.12)
              const sunk = stage >= 2
              const tx = sunk ? cx + (noise(i, 11 + layer) - 0.5) * r * 1.8 : cx + Math.cos(mid) * m.rad * spread
              const ty = sunk ? cy + r * (0.72 + noise(i, 13 + layer) * 0.28) : cy + Math.sin(mid) * m.rad * spread
              const turn = stage === 0 ? a0 + span / 2 + 90 : a0 + noise(i, 15) * 260
              return (
                <path
                  key={`${layer}-${i}`}
                  d={`M${-px} ${sag} A${m.rad} ${m.rad} 0 0 1 ${px} ${sag}`}
                  fill="none" stroke={m.color} strokeWidth={m.width} strokeLinecap="round"
                  className="glide-slow"
                  style={{ transform: `translate(${tx}px, ${ty}px) rotate(${turn}deg) scale(${sunk ? 0.5 : 1})`, opacity: stage === 3 ? 0 : stage === 2 ? 0.55 : 0.85 }}
                />
              )
            }),
          )}
          {/* Proteins */}
          {proteins.map((p, i) => {
            const s = p.size * r
            const pos =
              stage === 0 ? [cx + Math.cos(p.a) * p.d * r, cy + Math.sin(p.a) * p.d * r]
              : stage === 1 ? [cx + (p.u - 0.5) * r * 2.3, cy + (p.v - 0.5) * r * 1.9]
              : [cx + (p.u - 0.5) * r * 1.9, cy + r * (0.5 + p.v * 0.46)]
            return (
              <g key={i} className="glide-slow" style={{ transform: `translate(${pos[0]}px, ${pos[1]}px)`, opacity: stage === 3 ? 0 : 0.9 }}>
                <ellipse rx={s * 1.25} ry={s} fill="#f58ac6" transform={`rotate(${i * 37})`} />
                <circle cx={s * 0.8} cy={-s * 0.5} r={s * 0.75} fill="#d96aa7" />
              </g>
            )
          })}
          {/* DNA */}
          <g className="glide-slow" style={{ transform: `translate(${cx}px, ${dnaY}px) scale(${dnaScale})` }}>
            <path d={thread} fill="none" stroke="#5ad7ee" strokeOpacity=".22" strokeWidth="9" strokeLinejoin="round" />
            <path d={thread} fill="none" stroke="#f5f5f8" strokeWidth="2.4" strokeLinejoin="round" />
          </g>
          {/* Labels, in place */}
          {[
            { at: 0, x: cx, y: cy - r - 14, text: 'Cell membrane' },
            { at: 0, x: cx, y: cy + r * 0.44 + 22, text: 'DNA in the nucleus' },
            { at: 0, x: cx, y: cy + r + 26, text: 'Proteins fill the space around it' },
            { at: 1, x: cx, y: cy + r * 1.34, text: 'DNA, proteins and membrane pieces, mixed' },
            { at: 2, x: cx, y: cy + r * 0.12, text: 'DNA stays apart' },
            { at: 2, x: cx, y: cy + r * 1.08 + 26, text: 'Proteins and membrane pieces' },
            { at: 3, x: cx, y: cy + r + 26, text: 'DNA threads' },
          ].map((l) => (
            <text key={l.text} x={l.x} y={Math.min(h - 8, Math.max(18, l.y))} textAnchor="middle" fontSize="16" fill="#f5f5f8" className="glide-slow" style={{ opacity: l.at === stage ? 1 : 0 }}>{l.text}</text>
          ))}
        </svg>
      )}
    </div>
  )
}
