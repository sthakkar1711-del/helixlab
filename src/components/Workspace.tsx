import type { ReactNode } from 'react'
import { useLab } from '../state/store'
import { cx } from './ui'

/**
 * The frame every lab shares: a large stage, a dock of controls under it and a
 * side panel. It responds to its own width, so the vertical recording frame
 * gets the phone layout on any screen.
 */
export function Workspace({ title, intro, stage, dock, aside, caption, tall }: {
  title: string
  intro: string
  stage: ReactNode
  dock?: ReactNode
  aside?: ReactNode
  /** The one line worth reading in a recording. */
  caption?: ReactNode
  /** Lets the stage grow with its content rather than fill the screen. */
  tall?: boolean
}) {
  const cinematic = useLab((s) => s.cinematic)
  if (cinematic) {
    return (
      <div className="@container flex h-full flex-col">
        <div className={cx('relative min-h-0 flex-1', tall && 'quiet-scroll flex flex-col overflow-y-auto')}>{stage}</div>
        {caption && <div className="px-5 pt-3 pb-2 text-center font-display text-xl font-semibold text-balance @3xl:text-3xl">{caption}</div>}
        {dock && <div className="fades px-4 py-3">{dock}</div>}
      </div>
    )
  }
  return (
    <div className="@container h-full">
      <div className="flex min-h-full flex-col @4xl:grid @4xl:h-full @4xl:grid-cols-[minmax(0,1fr)_336px]">
        <div className="flex flex-col @4xl:h-full @4xl:overflow-hidden">
          <header className="px-5 pt-5 pb-2 @4xl:px-7 @4xl:pt-6">
            <h1 className="text-[28px] leading-tight @4xl:text-[34px]">{title}</h1>
            <p className="mt-1 max-w-[62ch] text-mute">{intro}</p>
          </header>
          <div className={cx('relative', tall ? 'quiet-scroll @4xl:min-h-0 @4xl:flex-1 @4xl:overflow-y-auto' : 'h-[max(320px,52dvh)] @4xl:h-auto @4xl:min-h-0 @4xl:flex-1')}>{stage}</div>
          {dock && <div className="border-t border-line bg-panel/70 px-5 py-3 @4xl:px-7">{dock}</div>}
        </div>
        {aside && <aside className="quiet-scroll border-t border-line bg-panel @4xl:h-full @4xl:overflow-y-auto @4xl:border-t-0 @4xl:border-l">{aside}</aside>}
      </div>
    </div>
  )
}
