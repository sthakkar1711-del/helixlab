import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'

/** Play, pause, step and reset, the same in every animated lab. */
export function Transport({ playing, done, onToggle, onBack, onNext, onReset, nextLabel = 'Next stage' }: {
  playing: boolean
  done: boolean
  onToggle: () => void
  onBack?: () => void
  onNext?: () => void
  onReset: () => void
  nextLabel?: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn btn-main min-w-24" onClick={onToggle}>
        {playing ? <Pause size={18} /> : <Play size={18} />}
        {playing ? 'Pause' : done ? 'Play again' : 'Play'}
      </button>
      {onBack && (
        <button type="button" className="btn btn-icon" onClick={onBack} aria-label="Previous stage" title="Previous stage">
          <SkipBack size={18} />
        </button>
      )}
      {onNext && (
        <button type="button" className="btn" onClick={onNext} disabled={done}>
          <SkipForward size={18} />
          {nextLabel}
        </button>
      )}
      <button type="button" className="btn" onClick={onReset}>
        <RotateCcw size={18} />
        <span className="@max-md:sr-only">Reset</span>
      </button>
    </div>
  )
}
