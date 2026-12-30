import { ArrowRight, Check, RotateCcw, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { cx, Letter } from '../components/ui'
import { makeRound } from '../lib/quiz'
import { useLab, type View } from '../state/store'

const LAB_FOR: Record<string, View> = {
  'Base pairing': 'explorer',
  Mutations: 'mutation',
  'Gel electrophoresis': 'gel',
  'Gene expression': 'expression',
}

export default function Quiz() {
  const go = useLab((s) => s.go)
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9))
  const questions = useMemo(() => makeRound(seed), [seed])
  const [at, setAt] = useState(0)
  const [answers, setAnswers] = useState<number[]>([])
  const q = questions[at]
  const chosen = answers[at]
  const answered = chosen !== undefined
  const score = answers.filter((a, i) => a === questions[i].answer).length
  const finished = at >= questions.length

  const again = () => {
    setSeed(Math.floor(Math.random() * 1e9))
    setAnswers([])
    setAt(0)
  }

  return (
    <div className="mx-auto flex min-h-full max-w-2xl flex-col px-5 pt-5 pb-10 md:pt-8">
      <h1 className="text-[28px] leading-tight md:text-[34px]">Quiz</h1>
      <div className="mt-4 flex gap-1.5" role="img" aria-label={`Question ${Math.min(at + 1, questions.length)} of ${questions.length}, ${score} right so far`}>
        {questions.map((x, i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full', answers[i] === undefined ? (i === at ? 'bg-mute' : 'bg-line') : answers[i] === x.answer ? 'bg-cyan' : 'bg-stop')} />
        ))}
      </div>

      {finished ? (
        <section className="my-auto py-10">
          <p className="font-display text-6xl font-bold">{score} of {questions.length}</p>
          <p className="mt-3 text-lg text-mute">{score === questions.length ? 'Every one right.' : 'These are worth another look in the lab:'}</p>
          <ul className="mt-5 grid gap-2">
            {[...new Set(questions.filter((x, i) => answers[i] !== x.answer).map((x) => x.topic))].map((topic) => (
              <li key={topic}><button type="button" className="btn w-full justify-between" onClick={() => go(LAB_FOR[topic])}>{topic}<ArrowRight size={18} /></button></li>
            ))}
          </ul>
          <button type="button" className="btn btn-main mt-6" onClick={again}><RotateCcw size={18} />New round</button>
        </section>
      ) : (
        <section className="my-auto py-8" key={`${seed}-${at}`}>
          <p className="text-mute">Question {at + 1} of {questions.length}. {q.topic}.</p>
          <h2 className="mt-2 text-2xl leading-snug">{q.prompt}</h2>
          {q.figure && (
            <div className="mt-5 flex flex-wrap items-center gap-2" aria-label={q.figure.join(' ')} role="img">
              {q.figure.map((codon, i) => (
                <span key={i} className="flex rounded-lg border border-line bg-raise px-1.5 py-1">
                  {[...codon].map((b, j) => <Letter key={j} base={b} className="h-9 w-7 text-xl" />)}
                </span>
              ))}
            </div>
          )}
          <div className={cx('mt-6 grid gap-2', q.options.length > 2 && 'sm:grid-cols-2')}>
            {q.options.map((o, i) => {
              const right = answered && i === q.answer
              const wrong = answered && i === chosen && i !== q.answer
              return (
                <button
                  key={o}
                  type="button"
                  disabled={answered}
                  onClick={() => setAnswers([...answers, i])}
                  className={cx('btn justify-between px-4 text-base disabled:opacity-100', right && 'border-cyan bg-cyan/15', wrong && 'border-stop bg-stop/15', answered && !right && !wrong && 'text-faint')}
                >
                  <span className={/^[ATCGU]+$/.test(o) ? 'font-mono text-lg' : undefined}>{o}</span>
                  {right && <Check size={18} aria-label="Correct answer" />}
                  {wrong && <X size={18} aria-label="Your answer" />}
                </button>
              )
            })}
          </div>
          <div className="mt-6 min-h-32" aria-live="polite">
            {answered && (
              <div className="rise-in">
                <p className="text-lg"><strong>{chosen === q.answer ? 'Right.' : 'Not quite.'}</strong> {q.why}</p>
                <button type="button" autoFocus className="btn btn-main mt-4" onClick={() => setAt(at + 1)}>
                  {at + 1 === questions.length ? 'See the score' : 'Next question'}<ArrowRight size={18} />
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
