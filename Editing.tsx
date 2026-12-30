import { Staged } from '../components/Staged'
import { Panel } from '../components/ui'
import { complement, type Base } from '../lib/genetics'
import { useSize } from '../state/hooks'

const STRAND = 'TACGGATCAGTTCAC'
const TARGET = 8
const NEW_BASE: Base = 'G'
const GUIDE = 7 // letters the guide covers

const STAGES = [
  { name: 'Search', text: 'An editing tool carries a guide: a short stretch of letters that says where to go. It moves along the DNA looking for a match.' },
  { name: 'Match', text: 'The guide lines up with the one place whose letters fit. Only there does the tool settle.' },
  { name: 'Change', text: 'At that spot, one base pair is swapped. The letters on either side stay as they were.' },
  { name: 'Check', text: 'The tool leaves and the new sequence is read back. In real work this check matters most, because a guide can also settle on places that almost match.' },
]

export default function Editing() {
  return (
    <Staged
      title="Gene Editing"
      intro="The idea behind changing one chosen letter in a long strand."
      stages={STAGES}
      scene={(stage) => <Scene stage={stage} />}
      notes={
        <Panel title="What this leaves out">
          <p>This is a concept drawing with an invented sequence. It is not a guide design or a lab method, and it skips the many safety and ethical questions that real editing raises.</p>
        </Panel>
      }
    />
  )
}

function Scene({ stage }: { stage: number }) {
  const [ref, { width: w, height: h }] = useSize<HTMLDivElement>()
  const n = STRAND.length
  const cell = Math.min(46, (w - 28) / n)
  const tile = cell - 5
  const tall = Math.min(44, tile * 1.35)
  const left = (w - cell * n) / 2
  const x = (i: number) => left + (i + 0.5) * cell
  const mid = h * 0.56
  const guideAt = stage === 0 ? 3.5 : TARGET
  const from = TARGET - 3

  const letter = (base: Base, i: number, y: number, key: string, shown = true, solid = false) => (
    <g key={key} className={`nt-${base} glide-slow`} style={{ transform: `translate(${x(i)}px, ${y}px) rotate(${shown ? 0 : 90}deg)`, opacity: shown ? 1 : 0 }}>
      <rect x={-tile / 2} y={-tall / 2} width={tile} height={tall} rx={Math.min(8, tile / 4)} fill={solid ? 'var(--c)' : '#101018'} stroke="var(--c)" strokeOpacity=".6" />
      <text y={tile * 0.22} textAnchor="middle" fontSize={tile * 0.62} fontWeight="600" fontFamily="var(--font-mono)" fill={solid ? '#0b0b10' : 'var(--c)'}>{base}</text>
    </g>
  )

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      {w > 0 && (
        <svg width={w} height={h} role="img" aria-label={`${STAGES[stage].name}: ${STAGES[stage].text}`}>
          <g className="glide-slow" style={{ transform: `translate(${x(guideAt)}px, ${stage === 3 ? -120 : mid}px)`, opacity: stage === 3 ? 0 : 1 }}>
            <path
              d={`M${-cell * 4} ${tall * 1.6} C${-cell * 5} ${-tall * 2.6} ${-cell * 2.6} ${-tall * 3.9} 0 ${-tall * 3.7} S${cell * 5} ${-tall * 2.6} ${cell * 4} ${tall * 1.6} Z`}
              fill="#a78bff" fillOpacity={stage >= 1 ? 0.2 : 0.12} stroke="#a78bff" strokeOpacity=".65" className="transition-[fill-opacity] duration-700"
            />
            <text y={-tall * 3.05} textAnchor="middle" fontSize="15" fill="#cfc4ff">Editing tool</text>
            {Array.from({ length: GUIDE }, (_, j) => {
              const b = complement(STRAND[from + j] as Base)
              return (
                <g key={j} className={`nt-${b}`} transform={`translate(${(j - 3) * cell} ${-tall * 2})`}>
                  <text y={6} textAnchor="middle" fontSize={tile * 0.55} fontWeight="600" fontFamily="var(--font-mono)" fill="var(--c)">{b}</text>
                  <line y1={12} y2={tall * 0.72} stroke="var(--c)" strokeWidth="2" strokeDasharray="2 4" className="transition-opacity duration-700" opacity={stage >= 1 ? 0.9 : 0} />
                </g>
              )
            })}
          </g>
          {[...STRAND].map((b, i) => {
            const base = b as Base
            const swap = i === TARGET
            const edited = stage >= 2
            return (
              <g key={i}>
                {letter(base, i, mid - tall * 0.62, `a${i}`, !swap || !edited)}
                {letter(complement(base), i, mid + tall * 0.62, `b${i}`, !swap || !edited)}
                {swap && letter(NEW_BASE, i, mid - tall * 0.62, 'na', edited, true)}
                {swap && letter(complement(NEW_BASE), i, mid + tall * 0.62, 'nb', edited, true)}
              </g>
            )
          })}
          <g className="glide-slow" style={{ opacity: stage >= 2 ? 1 : 0 }}>
            <line x1={x(TARGET)} x2={x(TARGET)} y1={mid + tall * 1.3} y2={mid + tall * 1.3 + 24} stroke="#f5f5f8" strokeWidth="1.5" />
            <text x={x(TARGET)} y={mid + tall * 1.3 + 44} textAnchor="middle" fontSize="16" fill="#f5f5f8">A-T became G-C</text>
          </g>
          <g className="glide-slow" style={{ opacity: stage === 3 ? 1 : 0 }}>
            <text x={w / 2} y={mid - tall * 2.6} textAnchor="middle" fontSize="16" fill="#a9aaba">Read back: one pair changed, {n - 1} the same</text>
          </g>
        </svg>
      )}
    </div>
  )
}
