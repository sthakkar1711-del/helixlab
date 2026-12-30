import { useEffect, useMemo } from 'react'
import { Transport } from '../components/Transport'
import { cx, Panel, SequenceNote, Slider, SourceSwitch } from '../components/ui'
import { Workspace } from '../components/Workspace'
import { AMINO, anticodon, chainText, complement, toRna, translate, type Translation } from '../lib/genetics'
import { useSize, useStrand } from '../state/hooks'
import { useLab } from '../state/store'

const STAGES = [
  { name: 'DNA', text: 'The gene is stored as two paired strands. The coding strand is written on top, its partner, the template strand, below.' },
  { name: 'Transcription', text: 'RNA polymerase opens the helix and reads the template strand. It builds messenger RNA that matches the coding strand, with U in place of T.' },
  { name: 'Translation', text: 'A ribosome reads the messenger RNA three letters at a time. A transfer RNA with matching letters brings each amino acid.' },
  { name: 'Protein', text: 'The finished chain is released. A real chain would now fold into a shape. This model does not predict that shape or what the protein does.' },
]
const CELL = 34
const PAD = 58

export default function Expression() {
  const { exprSource, exprStage: stage, exprStep: step, exprPlaying: playing, set, name } = useLab()
  const { dna, changed } = useStrand(exprSource)
  const t = useMemo(() => translate(dna), [dna])
  const original = useLab((s) => s.original)
  const full = useMemo(() => translate(original).chain.length, [original])
  const reads = t.hasStart ? (t.stopIndex !== null ? t.stopIndex + 1 : t.chain.length) : 0
  const lengths = [1, dna.length, reads, 0]
  const done = stage === 3
  const total = lengths.reduce((a, b) => a + b, 0) + 3
  const before = lengths.slice(0, stage).reduce((a, b) => a + b + 1, 0)
  const position = Math.min(total, before + Math.min(step, lengths[stage]))

  useEffect(() => {
    if (!playing) return
    if (stage === 3) return set({ exprPlaying: false })
    const end = step >= lengths[stage]
    const wait = [end ? 700 : 1300, end ? 1100 : Math.min(210, Math.max(75, 5200 / dna.length)), end ? 1500 : reads > 10 ? 800 : 1150][stage]
    const timer = setTimeout(() => set(end ? { exprStage: stage + 1, exprStep: 0 } : { exprStep: step + 1 }), wait)
    return () => clearTimeout(timer)
  }, [playing, stage, step, dna, reads])

  const jump = (p: number) => {
    let rest = p
    for (let s = 0; s < 4; s++) {
      if (rest <= lengths[s] || s === 3) return set({ exprStage: s, exprStep: Math.min(rest, lengths[s]), exprPlaying: false })
      rest -= lengths[s] + 1
    }
  }
  const current = stage === 2 && step > 0 ? step - 1 : -1
  const stopping = current >= 0 && t.codons[current]?.status === 'stop'

  return (
    <Workspace
      title="Gene Expression"
      intro="Follow a gene from DNA to messenger RNA to a chain of amino acids."
      caption={stopping ? 'A stop codon ends the chain' : ['It starts with DNA', 'DNA is copied into RNA', 'RNA is read three letters at a time', chainText(t)][stage]}
      stage={<Scene dna={dna} t={t} full={full} changed={changed} stage={stage} step={step} />}
      dock={
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Transport
            playing={playing}
            done={done}
            onToggle={() => set(playing ? { exprPlaying: false } : done ? { exprStage: 0, exprStep: 0, exprPlaying: true } : { exprPlaying: true })}
            onNext={() => set({ exprStage: stage + 1, exprStep: 0, exprPlaying: stage + 1 < 3 })}
            onReset={() => set({ exprStage: 0, exprStep: 0, exprPlaying: false })}
          />
          <div className="min-w-48 flex-1"><Slider id="expression-timeline" label="Timeline" value={position} max={total} text={STAGES[stage].name} onChange={jump} /></div>
        </div>
      }
      aside={
        <>
          <Panel>
            <ol className="mb-4 grid grid-cols-4 gap-1.5" aria-label="Stages">
              {STAGES.map((s, i) => (
                <li key={s.name} aria-current={i === stage ? 'step' : undefined}>
                  <span className={cx('block h-1 rounded-full', i < stage ? 'bg-cyan/50' : i === stage ? 'bg-cyan' : 'bg-line')} />
                  <span className="sr-only">{s.name}</span>
                </li>
              ))}
            </ol>
            <h2 className="text-2xl">{STAGES[stage].name}</h2>
            <p className="mt-2">{STAGES[stage].text}</p>
            {stage === 2 && !t.hasStart && <p className="mt-2 text-stop">This strand no longer opens with a start codon, so the ribosome does not begin.</p>}
            {stopping && <p className="mt-2 text-stop">Codon {current + 1} is {t.codons[current].rna}, a stop. No transfer RNA matches it, so a release factor frees the chain{t.stopIndex! < t.codons.length - 1 && t.stopIndex! * 3 + 3 < dna.length ? ' before the rest of the message is read' : ''}.</p>}
          </Panel>
          <Panel title="Codon by codon">
            <ol className="grid gap-0.5">
              {t.codons.map((c) => {
                const seen = stage > 2 || (stage === 2 && c.index < step)
                return (
                  <li key={c.index} className={cx('grid grid-cols-[1.6rem_3.4rem_3.4rem_1fr] items-center rounded-lg px-2 py-1.5 text-[15px]', c.index === current && 'bg-raise', c.status === 'unread' && 'opacity-50')}>
                    <span className="text-faint">{c.index + 1}</span>
                    <span className="font-mono">{c.dna}</span>
                    <span className="font-mono text-mute">{stage > 1 || (stage === 1 && step >= c.index * 3 + c.dna.length) ? c.rna : ''}</span>
                    <span className={cx('text-right', c.status === 'stop' && 'font-semibold text-stop')}>
                      {!seen && c.status !== 'unread' ? '' : c.status === 'unread' ? (stage > 1 ? 'Not read' : '') : c.aa === '*' ? 'Stop' : AMINO[c.aa!].name}
                    </span>
                  </li>
                )
              })}
            </ol>
          </Panel>
          <Panel title={name}>
            <div className="grid gap-3">
              <SourceSwitch value={exprSource} onChange={(v) => set({ exprSource: v, exprStage: 0, exprStep: 0, exprPlaying: false })} />
              <p className="text-[15px] text-mute">This is the sequence from the Mutation Laboratory. Edit it there and play it here.</p>
              <SequenceNote />
            </div>
          </Panel>
        </>
      }
    />
  )
}

function Nt({ x, y, letter, solid, faded, small }: { x: number; y: number; letter: string; solid?: boolean; faded?: boolean; small?: boolean }) {
  const h = small ? 26 : 32
  return (
    <g className={`nt-${letter} glide`} style={{ transform: `translate(${x}px, ${y}px)`, opacity: faded ? 0.3 : 1 }}>
      <rect x={-14} y={-h / 2} width={28} height={h} rx={7} fill={solid ? 'var(--c)' : '#101018'} stroke="var(--c)" strokeOpacity={0.55} />
      <text y={6} textAnchor="middle" fontSize={small ? 16 : 18} fontWeight={600} fontFamily="var(--font-mono)" fill={solid ? '#0b0b10' : 'var(--c)'}>{letter}</text>
    </g>
  )
}

function Scene({ dna, t, full, changed, stage, step }: { dna: string; t: Translation; full: number; changed: Set<number>; stage: number; step: number }) {
  const [ref, size] = useSize<HTMLDivElement>()
  const n = dna.length
  const rna = toRna(dna)
  const track = n * CELL + PAD * 2
  // Large stages draw everything bigger, as far as the message still fits.
  const zoom = Math.min(1.5, Math.max(1, Math.min(size.height / 430, size.width / track)))
  const w = size.width / zoom
  const h = size.height / zoom
  const codon = Math.max(0, step - 1)
  const begun = stage === 2 && step > 0
  const atStop = begun && t.codons[codon]?.status === 'stop'
  const focus = stage === 1 ? step * CELL : stage >= 2 ? (codon * 3 + 1.5) * CELL : 0
  const cam = track <= w ? (track - w) / 2 : Math.min(track - w, Math.max(0, focus + PAD - w / 2))
  const x = (i: number) => PAD + (i + 0.5) * CELL

  const k = Math.min(1, Math.max(0.72, h / 430))
  const dnaY = stage === 0 ? h * 0.5 : stage === 1 ? h / 2 - 48 * k : h * 0.1
  const rnaY = stage === 1 ? h / 2 + 100 * k : h / 2 + 76 * k
  const siteX = x(codon * 3 + 1) - cam

  // Beads: the newest sits on the transfer RNA, older ones trail out of the ribosome.
  const made = stage === 3 ? t.chain.length : stage === 2 ? Math.min(step, t.chain.length) : 0
  const bead = (i: number) => {
    if (stage === 3) {
      const s = Math.min(2.3, Math.max(1.4, (w - 60) / (t.chain.length * 42)))
      const gap = 41 * s
      const per = Math.max(3, Math.min(t.chain.length, Math.floor((w - 40) / gap)))
      const across = Math.min(per, t.chain.length)
      const rows = Math.ceil(t.chain.length / per)
      const row = Math.floor(i / per)
      const col = row % 2 ? per - 1 - (i % per) : i % per
      return { x: w / 2 + (col - (across - 1) / 2) * gap, y: h / 2 - 14 + (row - (rows - 1) / 2) * 46 * s + Math.sin(i * 1.1) * 6 * s, s }
    }
    const d = made - 1 - i + (atStop ? 1 : 0)
    if (d === 0) return { x: siteX, y: rnaY - 124 * k, s: 1 }
    const per = Math.max(3, Math.floor((siteX - 24) / CELL))
    const row = Math.floor((d - 1) / per)
    const c = (d - 1) % per
    const col = row % 2 ? per - 1 - c : c
    return { x: siteX - 26 - col * CELL, y: rnaY - 176 * k - row * 38 + Math.sin(d * 1.2) * 5 - (atStop ? 14 : 0), s: 1 }
  }

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden">
      {w > 0 && (
        <svg width={size.width} height={size.height} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${STAGES[stage].name}. ${stage >= 2 ? chainText({ ...t, chain: t.chain.slice(0, made), stopIndex: atStop || (stage === 3 && t.stopIndex !== null) ? 0 : null }) : `${n} base pairs`}`}>
          {/* Ribosome, behind the message */}
          <g className="glide" style={{ transform: `translate(${siteX}px, ${rnaY}px) scale(${k})`, opacity: stage === 2 && t.hasStart ? 1 : 0 }}>
            <path d="M-108 14C-122 62-66 82 0 82S122 62 108 14Z" fill="#a78bff" fillOpacity=".16" stroke="#a78bff" strokeOpacity=".6" />
            <path d="M-116-16C-140-108-76-156 0-156S140-108 116-16Z" fill="#a78bff" fillOpacity=".11" stroke="#a78bff" strokeOpacity=".6" />
            <text x="0" y="70" textAnchor="middle" fontSize="15" fill="#cfc4ff">Ribosome</text>
          </g>

          <g className="glide" style={{ transform: `translateX(${-cam}px)` }}>
            {/* DNA */}
            <g className="glide" style={{ transform: `translateY(${dnaY}px)`, opacity: stage < 2 ? 1 : 0 }}>
              <g className="glide" style={{ transform: `translateX(${PAD + step * CELL}px)`, opacity: stage === 1 && step < n ? 1 : 0 }}>
                <ellipse rx="96" ry="76" fill="#5ad7ee" fillOpacity=".1" stroke="#5ad7ee" strokeOpacity=".55" />
                <text y="-88" textAnchor="middle" fontSize="15" fill="#b9eef8">RNA polymerase</text>
              </g>
              <text x={PAD - 16} y="-20" textAnchor="end" fontSize="15" fill="#a9aaba">5′</text>
              <text x={PAD - 16} y="30" textAnchor="end" fontSize="15" fill="#a9aaba">3′</text>
              <text x={PAD + n * CELL + 16} y="-20" fontSize="15" fill="#a9aaba">3′</text>
              <text x={PAD + n * CELL + 16} y="30" fontSize="15" fill="#a9aaba">5′</text>
              {[...dna].map((b, i) => {
                const near = stage === 1 && step < n && Math.abs(i + 0.5 - step) < 2.6
                const lift = near ? 14 : 0
                return (
                  <g key={i}>
                    <line x1={x(i)} x2={x(i)} y1={-9} y2={9} stroke="#e9eaf6" strokeOpacity={near ? 0 : 0.5} strokeWidth="2" strokeDasharray="2 3" />
                    <Nt x={x(i)} y={-25 - lift} letter={b} solid={changed.has(i)} />
                    <Nt x={x(i)} y={25 + lift} letter={complement(b as 'A')} solid={changed.has(i)} />
                  </g>
                )
              })}
              {stage === 0 && (
                <>
                  <text x={PAD} y="-58" fontSize="15" fill="#f5f5f8">Coding strand</text>
                  <text x={PAD} y="70" fontSize="15" fill="#f5f5f8">Template strand</text>
                </>
              )}
            </g>

            {/* Messenger RNA */}
            <g className="glide" style={{ transform: `translateY(${rnaY}px)`, opacity: stage === 1 || stage === 2 ? 1 : 0 }}>
              <line x1={PAD} x2={PAD + (stage === 1 ? Math.max(0.01, step) : n) * CELL} y1={22} y2={22} stroke="#f5f5f8" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
              <text x={PAD - 16} y="6" textAnchor="end" fontSize="15" fill="#a9aaba">5′</text>
              {[...rna].map((b, i) =>
                stage >= 2 || i < step ? (
                  <g key={i} className={stage === 1 ? 'rise-in' : undefined}>
                    <Nt x={x(i)} y={0} letter={b} solid={changed.has(i)} faded={begun && t.stopIndex !== null && i > t.stopIndex * 3 + 2} />
                  </g>
                ) : null,
              )}
              {stage === 1 && <text x={PAD} y="46" fontSize="15" fill="#f5f5f8">Messenger RNA</text>}
            </g>
          </g>

          {/* Transfer RNA, or the release factor at a stop codon */}
          {begun && (
            <g className="glide" style={{ transform: `translate(${siteX}px, ${rnaY}px) scale(${k})` }}>
              <g key={codon} className="drop-in">
                {atStop ? (
                  <>
                    <path d="M-46-24C-50-84-34-112 0-112S50-84 46-24Z" fill="#ff6a5e" fillOpacity=".9" />
                    <text y="-66" textAnchor="middle" fontSize="15" fontWeight="600" fill="#1b0503">Release</text>
                    <text y="-48" textAnchor="middle" fontSize="15" fontWeight="600" fill="#1b0503">factor</text>
                  </>
                ) : (
                  <>
                    <path d="M-34-56C-34-74-12-70-10-84L-8-104H8L10-84C12-70 34-74 34-56Z" fill="#5ad7ee" fillOpacity=".25" stroke="#5ad7ee" strokeOpacity=".75" />
                    {[...anticodon(t.codons[codon].rna)].map((b, j) => <Nt key={j} small x={(j - 1) * CELL} y={-36} letter={b} />)}
                  </>
                )}
              </g>
            </g>
          )}

          {/* Amino acids */}
          <polyline
            points={stage === 3 ? t.chain.map((_, i) => `${bead(i).x},${bead(i).y}`).join(' ') : ''}
            fill="none" stroke="#8a8b9e" strokeWidth="4" strokeLinejoin="round"
            style={{ opacity: stage === 3 ? 1 : 0, transition: stage === 3 ? 'opacity .4s .55s' : 'none' }}
          />
          {stage === 3 && t.chain.length > 0 && (
            <text x={w / 2} y={h / 2 + Math.min(h / 2 - 16, 118)} textAnchor="middle" fontSize="17" fill="#f5f5f8">
              {t.chain.length === full ? `${full} amino acids` : `${t.chain.length} amino acid${t.chain.length === 1 ? '' : 's'}. The original strand makes ${full}.`}
            </text>
          )}
          {t.chain.map((aa, i) => {
            const p = bead(i)
            const shown = i < made
            return (
              <g key={i} className="glide" style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${shown ? p.s : 0.4})`, opacity: shown ? 1 : 0 }}>
                <circle r="16" fill="#f5f5f8" stroke="#08080c" strokeWidth="1.5" />
                <text y={stage === 3 ? 2 : 6} textAnchor="middle" fontSize={stage === 3 ? 13 : 16} fontWeight="600" fontFamily="var(--font-mono)" fill="#0b0b10">{aa}</text>
                {stage === 3 && <text y="11" textAnchor="middle" fontSize="8.5" fill="#3c3d4b">{AMINO[aa].three}</text>}
              </g>
            )
          })}
          {stage === 2 && !t.hasStart && <text x={w / 2} y={h * 0.4} textAnchor="middle" fontSize="18" fill="#f5f5f8">No AUG start codon, so nothing is translated</text>}
          {stage === 3 && t.chain.length === 0 && <text x={w / 2} y={h / 2} textAnchor="middle" fontSize="20" fill="#f5f5f8">No chain was made</text>}
        </svg>
      )}
    </div>
  )
}
