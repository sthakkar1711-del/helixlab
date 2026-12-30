import { ArrowLeft, ArrowRight, Pause, Play, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLab, type Lab } from '../state/store'
import { cx } from './ui'

interface Step { title: string; text: string; seconds: number; run: (lab: Lab) => void }

export const STEPS: Step[] = [
  {
    title: 'Two strands, one rule',
    text: 'Every A faces a T and every C faces a G. Know one strand and you know the other.',
    seconds: 9,
    run: (l) => { l.go('explorer'); l.loadSequence('toy-1'); l.set({ separation: 0, labels: true, rotate: true, flat: false }) },
  },
  {
    title: 'The strands come apart',
    text: 'Weak bonds hold the pairs together, so the helix can open and each strand can be read or copied.',
    seconds: 8,
    run: (l) => { l.go('explorer'); l.set({ separation: 100 }) },
  },
  {
    title: 'Read in threes',
    text: 'Each group of three letters is a codon, and each codon names an amino acid. This toy gene spells M-A-E-F-P-K, then stop.',
    seconds: 10,
    run: (l) => { l.go('mutation'); l.loadSequence('toy-1'); l.set({ separation: 0 }) },
  },
  {
    title: 'One letter, an early stop',
    text: 'Base 7 changes from G to T. GAA becomes TAA, which means stop, and the chain ends after two amino acids.',
    seconds: 10,
    run: (l) => { l.go('mutation'); l.loadPreset('nonsense'); l.set({ separation: 0 }) },
  },
  {
    title: 'From DNA to RNA',
    text: 'The edited gene is copied into messenger RNA, letter by letter, with U in place of T.',
    seconds: 8,
    run: (l) => { if (l.sequenceId !== 'toy-1') l.loadPreset('nonsense'); l.go('expression'); l.set({ exprSource: 'modified', exprStage: 1, exprStep: 0, exprPlaying: true }) },
  },
  {
    title: 'The ribosome meets the stop',
    text: 'It adds M, then A, then reaches the new stop codon and lets go. Four amino acids are never added.',
    seconds: 9,
    run: (l) => { l.go('expression'); l.set({ exprSource: 'modified', exprStage: 2, exprStep: 0, exprPlaying: true }) },
  },
  {
    title: 'Sorting by size',
    text: 'A gel separates DNA by length. A, B and C are the same piece, left whole, cut once and cut twice.',
    seconds: 12,
    run: (l) => { l.go('gel'); l.set({ lanes: ['A', 'B', 'C'], gelProgress: 0, gelPlaying: true }) },
  },
  {
    title: 'Your turn',
    text: 'Try the other mutation examples, type your own sequence, or test yourself with the quiz.',
    seconds: 0,
    run: (l) => { l.go('mutation') },
  },
]

/** Sits in the page flow above the navigation, so it never covers a control. */
export function Demo() {
  const demo = useLab((s) => s.demo)
  const set = useLab((s) => s.set)
  const [auto, setAuto] = useState(false)
  const step = demo === null ? null : STEPS[demo]

  useEffect(() => {
    if (demo !== null) STEPS[demo].run(useLab.getState())
  }, [demo])
  useEffect(() => {
    if (!auto || demo === null || demo >= STEPS.length - 1) return
    const timer = setTimeout(() => set({ demo: demo + 1 }), STEPS[demo].seconds * 1000)
    return () => clearTimeout(timer)
  }, [auto, demo, set])

  if (!step || demo === null) return null
  const last = demo === STEPS.length - 1
  return (
    <section aria-label="Guided demo" className="border-t border-violet/50 bg-[#12101f] px-4 py-3 md:px-6">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-60 flex-1" aria-live="polite">
          <h2 className="text-lg">{step.title}</h2>
          <p className="text-[15px] text-mute">{step.text}</p>
          <div className="mt-2 flex gap-1" role="img" aria-label={`Step ${demo + 1} of ${STEPS.length}`}>
            {STEPS.map((_, i) => <span key={i} className={cx('h-1 w-6 rounded-full', i <= demo ? 'bg-violet' : 'bg-edge')} />)}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-icon" aria-label="Previous step" disabled={demo === 0} onClick={() => set({ demo: demo - 1 })}><ArrowLeft size={18} /></button>
          {!last && (
            <button type="button" className="btn btn-icon" aria-label={auto ? 'Pause the demo' : 'Advance on its own'} title={auto ? 'Pause the demo' : 'Advance on its own'} aria-pressed={auto} onClick={() => setAuto(!auto)}>
              {auto ? <Pause size={18} /> : <Play size={18} />}
            </button>
          )}
          {last
            ? <button type="button" className="btn btn-main" onClick={() => { set({ demo: null }); useLab.getState().go('quiz') }}>Take the quiz</button>
            : <button type="button" className="btn btn-main" onClick={() => set({ demo: demo + 1 })}>Next<ArrowRight size={18} /></button>}
          <button type="button" className="btn btn-icon" aria-label="End the demo" title="End the demo" onClick={() => { setAuto(false); set({ demo: null }) }}><X size={18} /></button>
        </div>
      </div>
    </section>
  )
}
