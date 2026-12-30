import { Box, RotateCcw, RotateCw, Square, Tag, ZoomIn, ZoomOut } from 'lucide-react'
import { useState } from 'react'
import { Helix } from '../components/Helix'
import { cx, PairFigure, Panel, rowKeys, SequenceNote, Slider, SourceSwitch } from '../components/ui'
import { Workspace } from '../components/Workspace'
import { AMINO, BASE_NAME, BASES, complement, hydrogenBonds, isPurine, translate, type Base } from '../lib/genetics'
import { SEQUENCES } from '../lib/sequences'
import { hasWebGL, useCalm, useStrand } from '../state/hooks'
import { useLab } from '../state/store'

export default function Explorer() {
  const { pick, labels, rotate, flat: chosenFlat, separation, helixSource, set, sequenceId, loadSequence } = useLab()
  const calm = useCalm()
  const flat = chosenFlat || !hasWebGL()
  const { dna, bases, changed } = useStrand(helixSource)
  const [zoom, setZoom] = useState<{ n: number; dir: 1 | -1 | 0 }>({ n: 0, dir: 0 })
  const nudge = (dir: 1 | -1 | 0) => setZoom((z) => ({ n: z.n + 1, dir }))

  const at = pick && pick.index < bases.length ? pick : null
  const own = at ? (at.strand === 0 ? bases[at.index] : complement(bases[at.index])) : null
  const codon = at ? translate(dna).codons[Math.floor(at.index / 3)] : null

  const find = (base: Base) => {
    const from = at?.index ?? -1
    for (let k = 1; k <= bases.length; k++) {
      const i = (from + k) % bases.length
      if (bases[i] === base) return set({ pick: { index: i, strand: 0 } })
      if (complement(bases[i]) === base) return set({ pick: { index: i, strand: 1 } })
    }
  }

  return (
    <Workspace
      title="DNA Explorer"
      intro="Drag to turn the helix, scroll or pinch to zoom, and pick any base to see its partner."
      caption={own && at ? `${BASE_NAME[own]} pairs with ${BASE_NAME[complement(own)].toLowerCase()}` : 'Two strands, one matching rule'}
      stage={
        <>
          <Helix
            flat={chosenFlat}
            bases={bases}
            changed={changed}
            pick={at}
            onPick={(p) => set({ pick: p })}
            separation={separation / 100}
            labels={labels}
            rotate={rotate}
            calm={calm}
            zoom={zoom}
          />
          {!flat && (
            <div className="fades absolute right-4 bottom-4 flex flex-col gap-2">
              <button type="button" className="btn btn-icon" aria-label="Zoom in" title="Zoom in" onClick={() => nudge(1)}><ZoomIn size={18} /></button>
              <button type="button" className="btn btn-icon" aria-label="Zoom out" title="Zoom out" onClick={() => nudge(-1)}><ZoomOut size={18} /></button>
              <button type="button" className="btn btn-icon" aria-label="Reset the camera" title="Reset the camera" onClick={() => nudge(0)}><RotateCcw size={18} /></button>
            </div>
          )}
        </>
      }
      dock={
        <div className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn" aria-pressed={rotate} onClick={() => set({ rotate: !rotate })} disabled={flat || calm}><RotateCw size={18} />Rotate</button>
            <button type="button" className="btn" aria-pressed={labels} onClick={() => set({ labels: !labels })}><Tag size={18} />Labels</button>
            <button type="button" className="btn" aria-pressed={flat} disabled={!hasWebGL()} onClick={() => set({ flat: !chosenFlat })}>{flat ? <Box size={18} /> : <Square size={18} />}Flat view</button>
            <div className="min-w-56 flex-1"><Slider id="separation" label="Separate strands" value={separation} text={`${separation}% open`} onChange={(v) => set({ separation: v })} /></div>
          </div>
        </div>
      }
      aside={
        <>
          <Panel title={at ? `Position ${at.index + 1}, ${at.strand === 0 ? 'coding' : 'partner'} strand` : 'Pick a base'}>
            {own && at && codon && (
              <>
                <PairFigure left={own} right={complement(own)} bonds={hydrogenBonds(own)} />
                <p className="mt-4">
                  <strong>{BASE_NAME[own]}</strong> always pairs with <strong>{BASE_NAME[complement(own)].toLowerCase()}</strong>, held by {hydrogenBonds(own) === 2 ? 'two' : 'three'} hydrogen bonds.
                </p>
                <p className="mt-2 text-mute">
                  {own} is a {isPurine(own) ? 'purine, with two rings' : 'pyrimidine, with one ring'}. Each pair joins one of each, which keeps the helix the same width.
                </p>
                <p className="mt-2 text-mute">
                  It sits in codon {codon.index + 1}, <span className="font-mono text-ink">{codon.dna}</span>
                  {codon.aa === '*' ? ', a stop codon.' : codon.aa ? `, which spells ${AMINO[codon.aa].name.toLowerCase()}.` : ', which is incomplete.'}
                </p>
              </>
            )}
            <div className="mt-4 grid grid-cols-4 gap-2" role="group" aria-label="Find the next base of each kind">
              {BASES.map((b) => (
                <button key={b} type="button" className="btn px-0" onClick={() => find(b)} aria-label={`Find the next ${BASE_NAME[b].toLowerCase()}`}>
                  <span className={`nt nt-${b} text-lg`}>{b}</span>
                </button>
              ))}
            </div>
          </Panel>
          <Panel title="Sequence">
            <PairStrip bases={bases} changed={changed} />
            <div className="mt-4 grid gap-3">
              <select id="explorer-sequence" aria-label="Sequence" className="field" value={sequenceId} onChange={(e) => loadSequence(e.target.value)}>
                {SEQUENCES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {sequenceId === 'custom' && <option value="custom">Your sequence</option>}
              </select>
              <SourceSwitch value={helixSource} onChange={(v) => set({ helixSource: v })} />
              <SequenceNote />
            </div>
          </Panel>
        </>
      }
    />
  )
}

/** Both strands as letters: a keyboard and touch route to every base. */
function PairStrip({ bases, changed }: { bases: Base[]; changed: Set<number> }) {
  const pick = useLab((s) => s.pick)
  const set = useLab((s) => s.set)
  const index = Math.min(pick?.index ?? 0, bases.length - 1)
  return (
    <div>
      <div className="flex flex-wrap gap-y-3" role="group" aria-label="Base pairs, coding strand above partner strand" onKeyDown={rowKeys(bases.length, index, (i) => set({ pick: { index: i, strand: pick?.strand ?? 0 } }))}>
        {bases.map((b, i) => (
          <button
            key={i}
            type="button"
            data-i={i}
            tabIndex={i === index ? 0 : -1}
            aria-label={`Position ${i + 1}: ${b} with ${complement(b)}${changed.has(i) ? ', changed' : ''}`}
            aria-pressed={pick?.index === i}
            onClick={() => set({ pick: { index: i, strand: pick?.strand ?? 0 } })}
            className={cx('grid w-[28px] gap-0.5 rounded-md border py-1 text-center text-[17px] leading-6', i % 3 === 2 && 'mr-1.5', pick?.index === i ? 'border-ink bg-raise' : 'border-transparent hover:border-edge')}
          >
            <span className={cx('nt mx-0.5 rounded', `nt-${b}`, changed.has(i) && 'nt-solid')}>{b}</span>
            <span className={cx('nt mx-0.5 rounded', `nt-${complement(b)}`, changed.has(i) && 'nt-solid')}>{complement(b)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
