import { useEffect, useState, type ReactNode } from 'react'
import { Transport } from './Transport'
import { cx, Panel } from './ui'
import { Workspace } from './Workspace'

export interface Stage { name: string; text: string }

/** A short concept animation told in stages. */
export function Staged({ title, intro, stages, scene, notes, pace = 3400 }: {
  title: string
  intro: string
  stages: Stage[]
  scene: (stage: number) => ReactNode
  notes: ReactNode
  pace?: number
}) {
  const [stage, setStage] = useState(0)
  const [playing, setPlaying] = useState(false)
  const last = stages.length - 1
  useEffect(() => {
    if (!playing) return
    if (stage >= last) return setPlaying(false)
    const timer = setTimeout(() => setStage(stage + 1), stage === 0 ? 1200 : pace)
    return () => clearTimeout(timer)
  }, [playing, stage, last, pace])

  return (
    <Workspace
      title={title}
      intro={intro}
      caption={stages[stage].name}
      stage={scene(stage)}
      dock={
        <Transport
          playing={playing}
          done={stage === last}
          onToggle={() => {
            if (!playing && stage === last) setStage(0)
            setPlaying(!playing)
          }}
          onBack={() => { setPlaying(false); setStage(Math.max(0, stage - 1)) }}
          onNext={() => { setPlaying(false); setStage(Math.min(last, stage + 1)) }}
          onReset={() => { setPlaying(false); setStage(0) }}
        />
      }
      aside={
        <>
          <Panel>
            <ol className="grid gap-1">
              {stages.map((s, i) => (
                <li key={s.name}>
                  <button
                    type="button"
                    aria-current={i === stage ? 'step' : undefined}
                    onClick={() => { setPlaying(false); setStage(i) }}
                    className={cx('w-full rounded-xl px-3 py-2.5 text-left transition-colors', i === stage ? 'bg-raise' : 'text-mute hover:text-ink')}
                  >
                    <span className="block font-display text-lg font-bold">{s.name}</span>
                    {i === stage && <span className="mt-1 block text-ink">{s.text}</span>}
                  </button>
                </li>
              ))}
            </ol>
          </Panel>
          {notes}
        </>
      }
    />
  )
}
