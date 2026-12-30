import { Check } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Transport } from '../components/Transport'
import { cx, Panel, Slider } from '../components/ui'
import { Workspace } from '../components/Workspace'
import { distance, formatBp, LADDER, SAMPLES, totalLength, type Sample } from '../lib/gel'
import { useSize } from '../state/hooks'
import { useLab } from '../state/store'

const SECONDS = 9
type Spot = { lane: string; bp: number }
interface Placed extends Spot { x: number; y: number; w: number }

function drawGel(canvas: HTMLCanvasElement, width: number, height: number, lanes: Sample[], progress: number, focus: Spot | null): Placed[] {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  if (canvas.width !== Math.round(width * dpr)) canvas.width = Math.round(width * dpr)
  if (canvas.height !== Math.round(height * dpr)) canvas.height = Math.round(height * dpr)
  const g = canvas.getContext('2d')!
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.clearRect(0, 0, width, height)

  const labelW = 62
  const left = Math.max(14, (width - 860) / 2) + labelW
  const right = width - Math.max(14, (width - 860) / 2)
  const top = 34
  const bottom = height - 14
  const slab = g.createLinearGradient(0, top, 0, bottom)
  slab.addColorStop(0, '#17132e')
  slab.addColorStop(1, '#0c0a1b')
  g.fillStyle = slab
  g.strokeStyle = '#3b3566'
  g.lineWidth = 1
  g.beginPath()
  g.roundRect(left + 0.5, top + 0.5, right - left - 1, bottom - top - 1, 14)
  g.fill()
  g.stroke()

  const laneW = (right - left) / lanes.length
  const slotW = Math.min(laneW * 0.66, 118)
  const well = top + 20
  const start = well + 9
  const run = bottom - 18 - start
  const placed: Placed[] = []

  g.textBaseline = 'middle'
  lanes.forEach((sample, k) => {
    const cx = left + laneW * (k + 0.5)
    const isLadder = sample.id === 'L'
    g.textAlign = 'center'
    g.font = '600 15px "Red Hat Text", system-ui, sans-serif'
    g.fillStyle = '#f5f5f8'
    g.fillText(isLadder ? 'Ladder' : sample.id, cx, 16)

    g.fillStyle = '#050409'
    g.strokeStyle = '#5a5290'
    g.lineWidth = 1
    g.beginPath()
    g.roundRect(cx - slotW / 2, well - 6, slotW, 13, 3)
    g.fill()
    g.stroke()

    for (const f of sample.fragments) {
      const y = start + distance(f.bp, progress) * run
      const hot = focus?.lane === sample.id && focus.bp === f.bp
      const tint = isLadder ? '167,139,255' : '110,226,247'
      const strength = (0.35 + f.amount * 0.65) * (focus && !hot ? 0.45 : 1)
      const sag = 2.5 * progress
      g.shadowColor = `rgba(${tint},${strength})`
      g.shadowBlur = (12 + progress * 8) * dpr
      g.strokeStyle = `rgba(${tint},${0.5 * strength})`
      g.lineWidth = 9
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(cx - slotW / 2 + 7, y)
      g.quadraticCurveTo(cx, y + sag, cx + slotW / 2 - 7, y)
      g.stroke()
      g.shadowBlur = 0
      g.strokeStyle = `rgba(${isLadder ? '222,212,255' : '226,252,255'},${strength})`
      g.lineWidth = hot ? 5 : 3.4
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(cx - slotW / 2 + 5, y)
      g.quadraticCurveTo(cx, y + sag, cx + slotW / 2 - 5, y)
      g.stroke()
      placed.push({ lane: sample.id, bp: f.bp, x: cx, y, w: slotW })
    }
  })

  // Sizes beside the ladder, once the bands are far enough apart to read.
  if (progress > 0.35) {
    g.globalAlpha = Math.min(1, (progress - 0.35) / 0.2)
    g.textAlign = 'right'
    g.font = '500 13px "Red Hat Mono", monospace'
    let lastY = -99
    for (const f of LADDER.fragments) {
      const y = start + distance(f.bp, progress) * run
      if (y - lastY < 14) continue
      lastY = y
      g.fillStyle = '#c9bfff'
      g.fillText(f.bp.toLocaleString('en-CA'), left - 9, y)
    }
    g.globalAlpha = 1
  }

  if (focus) {
    const p = placed.find((q) => q.lane === focus.lane && q.bp === focus.bp)
    if (p) {
      g.font = '600 14px "Red Hat Text", system-ui, sans-serif'
      const text = formatBp(p.bp)
      const w = g.measureText(text).width + 18
      const x = Math.min(right - w - 4, Math.max(left + 4, p.x - w / 2))
      const y = p.y > top + 60 ? p.y - 36 : p.y + 12
      g.fillStyle = '#f5f5f8'
      g.beginPath()
      g.roundRect(x, y, w, 25, 7)
      g.fill()
      g.fillStyle = '#0b0b10'
      g.textAlign = 'center'
      g.fillText(text, x + w / 2, y + 13)
    }
  }
  return placed
}

export default function Gel() {
  const lanes = useLab((s) => s.lanes)
  const playing = useLab((s) => s.gelPlaying)
  const percent = useLab((s) => Math.round(s.gelProgress * 100))
  const set = useLab((s) => s.set)
  const [box, size] = useSize<HTMLDivElement>()
  const canvas = useRef<HTMLCanvasElement>(null)
  const placed = useRef<Placed[]>([])
  const [focus, setFocus] = useState<Spot | null>(null)
  const chosen = SAMPLES.filter((s) => lanes.includes(s.id))
  const done = percent >= 100

  // The canvas follows the store directly, so React does not re-render each frame.
  useEffect(() => {
    const draw = () => {
      if (!canvas.current || size.width < 10) return
      placed.current = drawGel(canvas.current, size.width, size.height, [LADDER, ...chosen], useLab.getState().gelProgress, focus)
    }
    draw()
    let live = true
    document.fonts?.ready.then(() => live && draw())
    const stop = useLab.subscribe((s, old) => { if (s.gelProgress !== old.gelProgress) draw() })
    return () => { live = false; stop() }
  }, [size, lanes, focus])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const next = Math.min(1, useLab.getState().gelProgress + Math.min(0.1, (now - last) / 1000) / SECONDS)
      last = now
      set(next >= 1 ? { gelProgress: 1, gelPlaying: false } : { gelProgress: next })
      if (next < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, set])

  const near = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    let best: Placed | null = null
    for (const p of placed.current) {
      if (Math.abs(p.x - x) < p.w / 2 + 6 && Math.abs(p.y - y) < 14 && (!best || Math.abs(p.y - y) < Math.abs(best.y - y))) best = p
    }
    setFocus((old) => (best ? (old?.lane === best.lane && old.bp === best.bp ? old : { lane: best.lane, bp: best.bp }) : null))
  }

  const toggle = (id: string) => set({ lanes: lanes.includes(id) ? lanes.filter((l) => l !== id) : [...lanes, id].sort() })

  return (
    <Workspace
      title="Gel Electrophoresis"
      intro="Pull DNA through a gel. Small pieces slip through faster, so the mixture sorts itself by size."
      caption={done ? 'Smaller pieces travel farther' : 'DNA sorting itself by size'}
      stage={
        <div className="absolute inset-0 flex flex-col px-2 pt-2 @4xl:px-5">
          <div ref={box} className="relative min-h-0 flex-1">
            <canvas
              ref={canvas}
              className="absolute inset-0 size-full"
              role="img"
              aria-label={`Simulated gel, ${percent}% through its run. Lanes: ladder${chosen.map((s) => `, ${s.id}`).join('')}.`}
              onPointerMove={near}
              onPointerDown={near}
              onPointerLeave={() => setFocus(null)}
            />
          </div>
        </div>
      }
      dock={
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Samples to load">
            {SAMPLES.map((s) => (
              <button key={s.id} type="button" className="btn" aria-pressed={lanes.includes(s.id)} onClick={() => toggle(s.id)}>
                {lanes.includes(s.id) && <Check size={16} />}<span><span className="@max-md:sr-only">Sample </span>{s.id}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Transport
              playing={playing}
              done={done}
              onToggle={() => set(playing ? { gelPlaying: false } : { gelPlaying: true, gelProgress: done ? 0 : useLab.getState().gelProgress })}
              onReset={() => set({ gelPlaying: false, gelProgress: 0 })}
            />
            <div className="min-w-48 flex-1"><Slider id="gel-progress" label="Run" value={percent} text={`${percent}% complete`} onChange={(v) => set({ gelPlaying: false, gelProgress: v / 100 })} /></div>
          </div>
        </div>
      }
      aside={
        <>
          <Panel title={done ? 'What the gel shows' : percent === 0 ? 'Ready to run' : 'Running'}>
            {done ? (
              <p>
                {chosen.length === 0 && 'Only the ladder was loaded. Add a sample to compare it.'}
                {lanes.includes('A') && 'Sample A is one piece, so it makes one band. '}
                {lanes.includes('B') && 'Sample B makes two bands. '}
                {lanes.includes('C') && 'Sample C makes three. '}
                {['A', 'B', 'C'].filter((x) => lanes.includes(x)).length > 1 && 'Their sizes add up to the same 1,500 base pairs: it is the same DNA, cut a different number of times. '}
                {lanes.includes('D') && 'Sample D adds up to a different total, so it is different DNA.'}
              </p>
            ) : (
              <p>DNA carries a negative charge, so it moves from the wells toward the positive end at the bottom. Compare each band with the ladder to read its size.</p>
            )}
          </Panel>
          <Panel title="Bands">
            <ul className="grid gap-4">
              {chosen.map((s) => (
                <li key={s.id}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-semibold">{s.name}</span>
                    <span className="text-[15px] text-mute">{formatBp(totalLength(s))} in all</span>
                  </div>
                  <p className="text-[15px] text-mute">{s.about}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {s.fragments.map((f) => {
                      const on = focus?.lane === s.id && focus.bp === f.bp
                      return (
                        <button key={f.bp} type="button" className={cx('btn px-3 font-mono text-sm')} aria-pressed={on} onClick={() => setFocus(on ? null : { lane: s.id, bp: f.bp })}>
                          {f.bp.toLocaleString('en-CA')}
                        </button>
                      )
                    })}
                  </div>
                </li>
              ))}
              {chosen.length === 0 && <li className="text-mute">No samples loaded.</li>}
            </ul>
          </Panel>
          <Panel title="What a gel cannot see">
            <p>Swapping one letter leaves the piece the same length, so a nonsense mutation like the one in the Mutation Laboratory would not move the band. Finding it takes sequencing.</p>
          </Panel>
          <Panel>
            <p className="text-sm text-faint">All samples and sizes are fictional. Distances follow a simple textbook curve, not a real experiment.</p>
          </Panel>
        </>
      }
    />
  )
}
