import { Bookmark, Check, RotateCcw, Trash2, Undo2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Helix } from '../components/Helix'
import { Chain, cx, Panel, rowKeys, Segmented, SequenceNote } from '../components/ui'
import { Workspace } from '../components/Workspace'
import { AMINO, applyEdit, BASE_NAME, BASES, chainText, changesBetween, classify, sequenceOf, translate, type Base, type Cell, type Codon, type Edit } from '../lib/genetics'
import { parseSequence, PRESETS, SEQUENCES } from '../lib/sequences'
import { useCalm, useSize, useStrand } from '../state/hooks'
import { useLab } from '../state/store'

const aaLabel = (c?: Codon) => (!c || c.aa === null ? '' : c.aa === '*' ? 'Stop' : AMINO[c.aa].three)

export default function Mutation() {
  const { original, cells, selected, set, replay, sequenceId, loadPreset, loadSequence, cinematic } = useLab()
  const calm = useCalm()
  const { bases, changed } = useStrand('modified')
  const before = useMemo(() => translate(original), [original])
  const after = useMemo(() => translate(sequenceOf(cells)), [cells])
  const verdict = useMemo(() => classify(original, cells), [original, cells])
  const active = PRESETS.find((p) => p.sequence === sequenceId && sequenceOf(applyEdit([...original].map((b, i) => ({ id: i, base: b as Base, origin: i })), p.edit)) === sequenceOf(cells))

  const chip = (p: (typeof PRESETS)[number]) => (
    <button key={p.id} type="button" className="btn shrink-0 px-2.5" aria-pressed={active?.id === p.id} onClick={() => loadPreset(p.id)}>{p.name}</button>
  )

  return (
    <Workspace
      tall
      title="Mutation Laboratory"
      intro="Change one letter and see what it does to the amino acid chain."
      caption={verdict.type === 'none' ? 'What happens if one letter changes?' : verdict.type === 'nonsense' ? 'One changed letter ends the chain early' : `${verdict.title} mutation`}
      stage={
        <div className={cx('flex flex-col', cinematic && 'my-auto')}>
          <div className={cx('relative', cinematic === 'wide' ? 'h-[34dvh]' : original.length > 36 ? 'h-[130px] @4xl:h-[clamp(96px,13dvh,200px)]' : 'h-[150px] @4xl:h-[clamp(120px,19dvh,240px)]')}>
            <Helix
              horizontal
              bases={bases}
              changed={changed}
              pick={{ index: Math.min(selected, bases.length - 1), strand: 0 }}
              onPick={(p) => set({ selected: p.index, pick: p })}
              separation={0}
              labels={false}
              rotate
              calm={calm}
            />
          </div>
          <div className="px-5 pb-6 @4xl:px-7">
            <Strands before={before.codons} after={after.codons} cells={cells} original={original} changed={changed} />
            <div className="mt-5 grid gap-4">
              <div>
                <h2 className="mb-2 text-[15px] font-semibold text-mute">Original chain</h2>
                <Chain chain={before} />
              </div>
              <div>
                <h2 className="mb-2 text-[15px] font-semibold text-mute">Modified chain</h2>
                <Chain chain={after} against={before} replay={replay} animate={!calm} />
              </div>
            </div>
          </div>
        </div>
      }
      dock={
        <div className="quiet-scroll -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 py-1 @2xl:flex-wrap">
          <span className="shrink-0 text-[15px] text-mute">Toy</span>
          {PRESETS.filter((p) => p.sequence !== 'kras').map(chip)}
          <span className="ml-1 shrink-0 text-[15px] text-mute">KRAS</span>
          {PRESETS.filter((p) => p.sequence === 'kras').map(chip)}
        </div>
      }
      aside={
        <>
          <Editor />
          <Panel>
            <div aria-live="polite">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className={cx('text-2xl', verdict.type === 'nonsense' && 'text-stop')}>{verdict.title}</h2>
                {verdict.protein && <span className="font-mono text-lg">{verdict.protein}</span>}
              </div>
              <p className="mt-2">{verdict.text}</p>
            </div>
            <Changes original={original} cells={cells} />
          </Panel>
          <Panel title="Sequence">
            <div className="grid gap-3">
              <select id="mutation-sequence" aria-label="Sequence" className="field" value={sequenceId} onChange={(e) => loadSequence(e.target.value)}>
                {SEQUENCES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                {sequenceId === 'custom' && <option value="custom">Your sequence</option>}
              </select>
              <SequenceNote />
              <CustomSequence />
            </div>
          </Panel>
          <Saved />
          <Panel>
            <p className="text-sm text-faint">A sequence alone does not tell you how a protein folds or whether it still works. This model covers reading the code and nothing more.</p>
          </Panel>
        </>
      }
    />
  )
}

function Changes({ original, cells }: { original: string; cells: Cell[] }) {
  const changes = changesBetween(original, cells)
  if (!changes.length) return null
  return (
    <ul className="mt-3 grid gap-1 text-[15px] text-mute">
      {changes.map((c) => (
        <li key={c.code} className="flex justify-between gap-3">
          <span>{c.label}</span>
          <span className="font-mono text-ink">{c.code}</span>
        </li>
      ))}
    </ul>
  )
}

/** Original codons above, modified codons below, codon by codon. */
function Strands({ before, after, cells, original, changed }: { before: Codon[]; after: Codon[]; cells: Cell[]; original: string; changed: Set<number> }) {
  const selected = useLab((s) => s.selected)
  const set = useLab((s) => s.set)
  const [ref, { width }] = useSize<HTMLDivElement>()
  const count = Math.max(before.length, after.length)
  const gap = 8
  const perRow = Math.max(2, Math.min(count, Math.floor(((width || 700) + gap) / ((width < 480 ? 100 : 78) + gap))))
  const survivors = new Map(cells.flatMap((c) => (c.origin === null ? [] : [[c.origin, c.base] as const])))

  return (
    <div ref={ref}>
      <p className="mb-3 text-[15px] text-mute">Original codons on top, modified codons below. Tap a base in the lower row to select it.</p>
      <div
        className="grid gap-x-2 gap-y-5"
        style={{ gridTemplateColumns: `repeat(${perRow}, minmax(0, 132px))` }}
        role="group"
        aria-label="Modified strand"
        onKeyDown={rowKeys(cells.length, selected, (i) => set({ selected: i, pick: { index: i, strand: 0 } }))}
      >
        {Array.from({ length: count }, (_, k) => {
          const a = before[k]
          const b = after[k]
          const early = b?.status === 'stop' && a?.status !== 'stop'
          return (
            <div key={k} className="grid content-start gap-1.5">
              <div className="flex justify-between px-0.5 text-[13px] text-faint">
                <span>{k + 1}</span>
                <span>{aaLabel(a)}</span>
              </div>
              <div className="grid h-8 grid-cols-3 rounded-lg border border-line">
                {a && [...a.dna].map((base, j) => {
                  const o = k * 3 + j
                  const hitHere = survivors.get(o) !== original[o]
                  return <span key={j} className={cx('nt grid place-content-center text-[17px]', `nt-${base}`, hitHere && 'underline decoration-2 underline-offset-4')}>{base}</span>
                })}
              </div>
              {b && (
                <>
                  <div className={cx('grid h-12 grid-cols-3 overflow-hidden rounded-lg border', b.status === 'stop' ? 'border-stop bg-stop/12' : 'border-edge bg-raise', b.status === 'unread' && 'opacity-45', early && 'ring-2 ring-stop/50')}>
                    {[...b.dna].map((base, j) => {
                      const i = k * 3 + j
                      const on = i === selected
                      return (
                        <button
                          key={j}
                          type="button"
                          data-i={i}
                          data-testid={`base-${i + 1}`}
                          tabIndex={on ? 0 : -1}
                          aria-pressed={on}
                          aria-label={`Base ${i + 1}, ${BASE_NAME[base as Base]}${changed.has(i) ? ', changed' : ''}`}
                          onClick={() => set({ selected: i, pick: { index: i, strand: 0 } })}
                          className={cx('nt relative m-0.5 grid place-content-center rounded-md text-xl hover:bg-white/8', `nt-${base}`, changed.has(i) && 'nt-solid hover:bg-(--c)', on && 'ring-2 ring-ink')}
                        >
                          {base}
                        </button>
                      )
                    })}
                  </div>
                  <span className={cx('px-0.5 text-[15px] font-semibold', b.status === 'stop' && 'text-stop', b.status === 'unread' && 'font-normal text-faint')}>
                    {b.status === 'unread' ? 'Not read' : aaLabel(b)}
                  </span>
                </>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Editor() {
  const { cells, selected, operation, newBase, history, set, apply, undo, reset } = useLab()
  const at = Math.min(selected, cells.length - 1)
  const current = cells[at].base
  const edit: Edit = operation === 'delete' ? { kind: 'delete', at } : { kind: operation, at, base: newBase }
  const next = applyEdit(cells, edit)
  const codonAt = Math.floor((operation === 'insert' ? at + 1 : at) / 3)
  const now = translate(sequenceOf(cells)).codons[codonAt]?.dna
  const then = translate(sequenceOf(next)).codons[codonAt]?.dna

  return (
    <Panel title={<>Base {at + 1} of {cells.length}: {BASE_NAME[current].toLowerCase()} <span className={`nt nt-${current}`}>{current}</span></>}>
      <div className="grid gap-3">
        <Segmented
          label="Kind of edit"
          value={operation}
          onChange={(v) => set({ operation: v })}
          options={[{ value: 'substitute', label: 'Substitute' }, { value: 'insert', label: 'Insert' }, { value: 'delete', label: 'Delete' }]}
        />
        {operation !== 'delete' && (
          <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label={operation === 'insert' ? 'Base to insert' : 'New base'}>
            {BASES.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={newBase === b} aria-label={BASE_NAME[b]} onClick={() => set({ newBase: b })} className="btn px-0">
                <span className={`nt nt-${b} text-lg`}>{b}</span>
              </button>
            ))}
          </div>
        )}
        <p className="text-[15px] text-mute">
          {next === cells
            ? operation === 'delete' ? 'Only one codon is left, so nothing more can be deleted.' : `Base ${at + 1} is already ${current}. Choose a different letter.`
            : <>{operation === 'insert' && <>Goes in after base {at + 1}. </>}Codon {codonAt + 1}: <span className="font-mono text-ink">{now ?? 'none'}</span> becomes <span className="font-mono text-ink">{then ?? 'nothing'}</span></>}
        </p>
        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <button type="button" className="btn btn-main" disabled={next === cells} onClick={() => apply(edit)}><Check size={18} />Apply</button>
          <button type="button" className="btn" disabled={!history.length} onClick={undo}><Undo2 size={18} />Undo</button>
          <button type="button" className="btn" disabled={!history.length} onClick={reset}><RotateCcw size={18} />Reset</button>
        </div>
      </div>
    </Panel>
  )
}

function CustomSequence() {
  const loadCustom = useLab((s) => s.loadCustom)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = parseSequence(text)
    if ('error' in r) return setError(r.error)
    setError('')
    setText('')
    loadCustom(r.dna)
  }
  return (
    <form onSubmit={submit} className="grid gap-2">
      <label htmlFor="custom-sequence" className="text-[15px] text-mute">Or type your own, starting with ATG</label>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input id="custom-sequence" className="field font-mono" value={text} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="ATG GCT TAA" aria-invalid={!!error} aria-describedby="custom-error" onChange={(e) => { setText(e.target.value); setError('') }} />
        <button type="submit" className="btn">Load</button>
      </div>
      <p id="custom-error" role="alert" className="text-[15px] text-stop empty:hidden">{error}</p>
    </form>
  )
}

function Saved() {
  const { saved, save, restore, forget, original, cells } = useLab()
  const already = saved.some((s) => s.original === original && sequenceOf(s.cells) === sequenceOf(cells))
  return (
    <Panel title="Saved experiments">
      <button type="button" className="btn w-full" disabled={already || saved.length >= 6} onClick={save}><Bookmark size={18} />{already ? 'Saved' : 'Save this result'}</button>
      {saved.length === 0 ? (
        <p className="mt-3 text-[15px] text-mute">Save two or more results to compare them side by side here.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {saved.map((s) => {
            const v = classify(s.original, s.cells)
            return (
              <li key={s.id} className="grid grid-cols-[1fr_auto] items-center gap-1 rounded-xl border border-line pr-1">
                <button type="button" className="px-3 py-2 text-left hover:text-cyan" onClick={() => restore(s.id)}>
                  <span className="flex flex-wrap justify-between gap-x-3 text-[15px] font-semibold"><span>{v.title}</span><span className="font-mono">{v.protein}</span></span>
                  <span className="block font-mono text-[13px] break-words text-mute">{chainText(translate(sequenceOf(s.cells)))}</span>
                </button>
                <button type="button" className="btn btn-icon border-transparent bg-transparent" aria-label={`Remove saved ${v.title.toLowerCase()} result`} onClick={() => forget(s.id)}><Trash2 size={17} /></button>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
