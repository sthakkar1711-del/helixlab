import { Clapperboard, Dna, Ellipsis, ListChecks, PencilLine, Play, Rows4, Scissors, Sparkle, Spline, TestTubeDiagonal, X, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Demo } from './components/Demo'
import { cx, Segmented } from './components/ui'
import { useCalm } from './state/hooks'
import { useLab, VIEWS, type View } from './state/store'
import Editing from './views/Editing'
import Explorer from './views/Explorer'
import Expression from './views/Expression'
import Extraction from './views/Extraction'
import Gel from './views/Gel'
import Mutation from './views/Mutation'
import Quiz from './views/Quiz'

interface Item { id: View; name: string; short: string; icon: LucideIcon }
const LABS: Item[] = [
  { id: 'explorer', name: 'DNA Explorer', short: 'Helix', icon: Dna },
  { id: 'mutation', name: 'Mutation Laboratory', short: 'Mutate', icon: PencilLine },
  { id: 'gel', name: 'Gel Electrophoresis', short: 'Gel', icon: Rows4 },
  { id: 'expression', name: 'Gene Expression', short: 'Express', icon: Spline },
]
const MORE: Item[] = [
  { id: 'editing', name: 'Gene Editing', short: 'Editing', icon: Scissors },
  { id: 'extraction', name: 'DNA Extraction', short: 'Extraction', icon: TestTubeDiagonal },
  { id: 'quiz', name: 'Quiz', short: 'Quiz', icon: ListChecks },
]
const SCREENS: Record<View, () => React.JSX.Element> = {
  explorer: Explorer, mutation: Mutation, gel: Gel, expression: Expression, editing: Editing, extraction: Extraction, quiz: Quiz,
}

export default function App() {
  const view = useLab((s) => s.view)
  const cinematic = useLab((s) => s.cinematic)
  const demo = useLab((s) => s.demo)
  const set = useLab((s) => s.set)
  const go = useLab((s) => s.go)
  const calm = useCalm()
  const main = useRef<HTMLElement>(null)
  const Screen = SCREENS[view]

  // The address keeps the open lab, so a link can point straight at it.
  useEffect(() => {
    const read = () => {
      const name = location.hash.slice(1) as View
      if (VIEWS.includes(name) && name !== useLab.getState().view) go(name)
    }
    read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [go])
  useEffect(() => {
    if (location.hash.slice(1) !== view && (location.hash || view !== 'explorer')) location.hash = view
    main.current?.scrollTo(0, 0)
  }, [view])

  useEffect(() => {
    if (!cinematic) return
    const leave = (e: KeyboardEvent) => { if (e.key === 'Escape') set({ cinematic: false }) }
    addEventListener('keydown', leave)
    return () => removeEventListener('keydown', leave)
  }, [cinematic, set])
  const idle = useIdle(!!cinematic)

  return (
    <div className={cx('flex h-dvh flex-col', calm && 'calm', idle && 'idle')}>
      <div className={cx('flex min-h-0 flex-1', cinematic ? 'justify-center' : 'flex-col sm:flex-row')}>
        {!cinematic && <Sidebar />}
        <main ref={main} className={cx('quiet-scroll relative min-h-0 flex-1 overflow-y-auto', cinematic === 'vertical' && 'aspect-9/16 max-w-[calc(100dvh*9/16)] border-x border-line')}>
          {cinematic && <CinemaBar />}
          <Screen />
        </main>
      </div>
      <Demo />
      {!cinematic && <BottomBar hidden={demo !== null} />}
    </div>
  )
}

/** True after the pointer and keyboard have been still for a moment. */
function useIdle(on: boolean) {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (!on) return setIdle(false)
    let timer = 0
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), 2600)
    }
    wake()
    const events = ['pointermove', 'pointerdown', 'keydown'] as const
    events.forEach((e) => addEventListener(e, wake))
    return () => { clearTimeout(timer); events.forEach((e) => removeEventListener(e, wake)) }
  }, [on])
  return idle
}

function CinemaBar() {
  const cinematic = useLab((s) => s.cinematic)
  const set = useLab((s) => s.set)
  return (
    <div className="fades absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
      <Segmented
        label="Recording shape"
        value={cinematic || 'wide'}
        onChange={(v) => set({ cinematic: v })}
        options={[{ value: 'wide', label: 'Wide' }, { value: 'vertical', label: 'Vertical' }]}
      />
      <button type="button" className="btn" onClick={() => set({ cinematic: false })}><X size={18} />Exit</button>
    </div>
  )
}

function Mark() {
  return (
    <svg width="26" height="30" viewBox="0 0 26 30" fill="none" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true">
      <path d="M6 2c0 9 14 9 14 17 0 4-2 6-5 9" stroke="#5ad7ee" />
      <path d="M20 2c0 9-14 9-14 17 0 4 2 6 5 9" stroke="#a78bff" />
      <path d="M8.5 6h9M8.5 22h9" stroke="#f5f5f8" strokeOpacity=".6" strokeWidth="1.8" />
    </svg>
  )
}

function NavButton({ item }: { item: Item }) {
  const on = useLab((s) => s.view === item.id)
  const go = useLab((s) => s.go)
  return (
    <button
      type="button"
      onClick={() => go(item.id)}
      aria-current={on ? 'page' : undefined}
      title={item.name}
      className={cx('flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors max-xl:justify-center', on ? 'bg-raise text-ink' : 'text-mute hover:text-ink')}
    >
      <item.icon size={20} className={cx('shrink-0', on && 'text-cyan')} />
      <span className="max-xl:sr-only">{item.name}</span>
    </button>
  )
}

function Tools({ onUse }: { onUse?: () => void }) {
  const set = useLab((s) => s.set)
  const calm = useLab((s) => s.calm)
  const wide = !onUse
  const label = wide ? 'max-xl:sr-only' : ''
  const shape = cx('btn w-full', wide ? 'max-xl:px-0 xl:justify-start' : 'justify-start')
  return (
    <>
      <button type="button" className={cx(shape, 'btn-main')} title="Guided demo" onClick={() => { set({ demo: 0 }); onUse?.() }}><Play size={18} /><span className={label}>Guided demo</span></button>
      <button type="button" className={shape} title="Cinematic mode" onClick={() => { set({ cinematic: 'wide' }); onUse?.() }}><Clapperboard size={18} /><span className={label}>Cinematic mode</span></button>
      <button type="button" className={shape} title="Reduce motion" aria-pressed={calm} onClick={() => set({ calm: !calm })}><Sparkle size={18} /><span className={label}>Reduce motion</span></button>
    </>
  )
}

function Sidebar() {
  return (
    <nav aria-label="Labs" className="quiet-scroll hidden shrink-0 flex-col gap-1 overflow-y-auto border-r border-line bg-panel p-3 sm:flex sm:w-[68px] xl:w-[226px]">
      <div className="mb-4 flex items-center gap-2.5 px-2 pt-2 max-xl:justify-center">
        <Mark />
        <span className="font-display text-xl font-bold max-xl:sr-only">HelixLab</span>
      </div>
      {LABS.map((i) => <NavButton key={i.id} item={i} />)}
      <div className="mx-2 my-2 border-t border-line" />
      {MORE.map((i) => <NavButton key={i.id} item={i} />)}
      <div className="mt-auto grid gap-2 pt-4">
        <Tools />
        <p className="px-1 pt-2 text-[13px] leading-snug text-faint max-xl:hidden">Simplified teaching simulations. Sequences are fictional unless marked as real.</p>
      </div>
    </nav>
  )
}

function BottomBar({ hidden }: { hidden: boolean }) {
  const view = useLab((s) => s.view)
  const go = useLab((s) => s.go)
  const [open, setOpen] = useState(false)
  const inMore = MORE.some((m) => m.id === view)
  useEffect(() => {
    if (!open) return
    const close = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', close)
    return () => removeEventListener('keydown', close)
  }, [open])
  if (hidden) return null
  const tab = 'flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-medium'
  return (
    <div className="relative sm:hidden">
      {open && (
        <>
          <button type="button" aria-label="Close menu" className="fixed inset-0 z-10 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-full z-20 grid gap-2 rounded-t-2xl border-t border-line bg-panel p-4">
            {MORE.map((m) => (
              <button key={m.id} type="button" className="btn w-full justify-start" aria-current={view === m.id ? 'page' : undefined} onClick={() => { go(m.id); setOpen(false) }}><m.icon size={18} />{m.name}</button>
            ))}
            <div className="my-1 border-t border-line" />
            <Tools onUse={() => setOpen(false)} />
            <p className="text-[13px] text-faint">Simplified teaching simulations. Sequences are fictional unless marked as real.</p>
          </div>
        </>
      )}
      <nav aria-label="Labs" className="relative z-20 grid grid-cols-5 border-t border-line bg-panel">
        {LABS.map((i) => (
          <button key={i.id} type="button" aria-label={i.name} aria-current={view === i.id ? 'page' : undefined} className={cx(tab, view === i.id && !open ? 'text-ink' : 'text-faint')} onClick={() => { go(i.id); setOpen(false) }}>
            <i.icon size={20} className={cx(view === i.id && !open && 'text-cyan')} />{i.short}
          </button>
        ))}
        <button type="button" aria-expanded={open} className={cx(tab, open || inMore ? 'text-ink' : 'text-faint')} onClick={() => setOpen(!open)}>
          <Ellipsis size={20} className={cx((open || inMore) && 'text-cyan')} />More
        </button>
      </nav>
    </div>
  )
}
