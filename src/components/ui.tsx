import type { ReactNode, KeyboardEvent } from 'react'
import { AMINO, type Base, type Translation } from '../lib/genetics'
import { sequenceById } from '../lib/sequences'
import { useEdited } from '../state/hooks'
import { useLab, type Source } from '../state/store'

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

/** Arrow keys move through a row of letters; Home and End jump to its ends. */
export function rowKeys(count: number, at: number, move: (i: number) => void) {
  return (e: KeyboardEvent<HTMLElement>) => {
    const next = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: count - 1 }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const i = Math.min(count - 1, Math.max(0, next))
    const row = e.currentTarget
    move(i)
    requestAnimationFrame(() => row.querySelector<HTMLElement>(`[data-i="${i}"]`)?.focus())
  }
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (v: T) => void
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-line bg-panel p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cx(
            'min-h-10 rounded-lg px-2 text-[15px] font-medium transition-colors disabled:opacity-40',
            value === o.value ? 'bg-ink text-[#0b0b10]' : 'text-mute hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Panel({ title, children, className }: { title?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('border-b border-line px-5 py-5 last:border-b-0', className)}>
      {title && <h2 className="mb-3 text-[17px]">{title}</h2>}
      {children}
    </section>
  )
}

export function Letter({ base, solid, className }: { base: string; solid?: boolean; className?: string }) {
  return <span className={cx('nt inline-grid place-content-center rounded-md', `nt-${base}`, solid && 'nt-solid', className)}>{base}</span>
}

/** Bases joined by their hydrogen bonds, drawn large. */
export function PairFigure({ left, right, bonds }: { left: Base; right: Base; bonds: number }) {
  return (
    <div className="flex items-center" role="img" aria-label={`${left} pairs with ${right} through ${bonds} hydrogen bonds`}>
      <Letter base={left} solid className="size-16 rounded-xl text-3xl" />
      <span className="flex w-14 flex-col gap-2 px-2">
        {Array.from({ length: bonds }, (_, i) => (
          <span key={i} className="border-t-2 border-dotted border-ink/70" />
        ))}
      </span>
      <Letter base={right} className="size-16 rounded-xl border-2 border-(--c) text-3xl" />
    </div>
  )
}

export function Bead({ aa, tone = 'plain', delay, animate, small }: {
  aa: string
  small?: boolean
  tone?: 'plain' | 'changed' | 'lost'
  delay?: number
  animate?: boolean
}) {
  const stop = aa === '*'
  return (
    <span
      style={animate ? { animationDelay: `${delay ?? 0}ms` } : undefined}
      title={stop ? 'Stop' : AMINO[aa].name}
      className={cx(
        'relative grid shrink-0 place-content-center text-center leading-none',
        small ? 'size-10' : 'size-12',
        animate && 'bead-in',
        stop
          ? 'bg-stop text-[#160605] [clip-path:polygon(29%_0,71%_0,100%_29%,100%_71%,71%_100%,29%_100%,0_71%,0_29%)]'
          : 'rounded-full border',
        !stop && tone === 'plain' && 'border-edge bg-raise',
        !stop && tone === 'changed' && 'border-ink bg-ink text-[#0b0b10]',
        !stop && tone === 'lost' && 'border-dashed border-edge text-faint',
      )}
    >
      {stop ? (
        <span className={cx('font-bold', small ? 'text-[12px]' : 'text-[13px]')}>Stop</span>
      ) : (
        <>
          <span className={cx('font-mono font-semibold', small ? 'text-[15px]' : 'text-[17px]')}>{aa}</span>
          <span className={cx('mt-0.5 opacity-80', small ? 'text-[10px]' : 'text-[11px]')} aria-hidden="true">{AMINO[aa].three}</span>
        </>
      )}
    </span>
  )
}

/** An amino acid chain. With `against`, changed and lost amino acids are marked. */
export function Chain({ chain, against, replay, animate }: { chain: Translation; against?: Translation; replay?: number; animate?: boolean }) {
  if (!chain.hasStart) return <p className="py-3 text-mute">No start codon, so no chain is built.</p>
  const lost = against && chain.stopIndex !== null ? against.chain.slice(chain.stopIndex + 1) : []
  const items: { aa: string; tone: 'plain' | 'changed' | 'lost' }[] = [
    ...chain.chain.map((aa, i) => ({ aa, tone: against && against.chain[i] !== aa ? ('changed' as const) : ('plain' as const) })),
    ...(chain.stopIndex !== null ? [{ aa: '*', tone: 'plain' as const }] : []),
    ...lost.map((aa) => ({ aa, tone: 'lost' as const })),
  ]
  const small = items.length > 10
  const spoken = [...chain.chain.map((a) => AMINO[a].name), chain.stopIndex !== null ? 'stop' : 'no stop reached'].join(', ')
  return (
    <div className="flex flex-wrap items-center gap-y-2" role="img" aria-label={spoken}>
      {items.map((it, i) => (
        <span key={`${replay}-${i}`} className="flex items-center">
          {i > 0 && <span className={cx('h-0.5', small ? 'w-1.5' : 'w-2.5', it.tone === 'lost' ? 'bg-line' : 'bg-edge')} />}
          <Bead aa={it.aa} tone={it.tone} small={small} animate={animate} delay={i * (small ? 60 : 110)} />
        </span>
      ))}
      {chain.stopIndex === null && <span className="pl-3 text-xl tracking-widest text-faint">···</span>}
    </div>
  )
}

/** Which strand to show. Hidden until something has been edited. */
export function SourceSwitch({ value, onChange }: { value: Source; onChange: (v: Source) => void }) {
  const edited = useEdited()
  if (!edited) return null
  return (
    <Segmented
      label="Which strand to show"
      value={value}
      onChange={onChange}
      options={[{ value: 'original', label: 'Original' }, { value: 'modified', label: 'Modified' }]}
    />
  )
}

/** One line saying what the sequence is, so toy data is never mistaken for real data. */
export function SequenceNote() {
  const id = useLab((s) => s.sequenceId)
  const known = sequenceById(id)
  return <p className="text-sm text-faint">{known?.note ?? 'Your own sequence, treated here as a teaching example.'}</p>
}

export function Slider({ id, label, value, max = 100, onChange, text }: { id: string; label: string; value: number; max?: number; onChange: (v: number) => void; text?: string }) {
  return (
    <label htmlFor={id} className="flex w-full items-center gap-3 text-[15px]">
      <span className="shrink-0 text-mute">{label}</span>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        value={value}
        aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        className="slider"
        style={{ '--fill': `${(value / max) * 100}%` } as React.CSSProperties}
      />
    </label>
  )
}
