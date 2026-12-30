import { BASES, CODON_TABLE, AMINO, complement, toRna, translate, type Base } from './genetics'
import { formatBp } from './gel'

export interface Question {
  topic: string
  prompt: string
  /** Sequence or codons to show above the answers. */
  figure?: string[]
  options: string[]
  answer: number
  why: string
}

/** Small seeded generator, so a round can be reproduced in tests. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Rng = () => number
const pick = <T,>(rng: Rng, list: T[]): T => list[Math.floor(rng() * list.length)]
function shuffle<T>(rng: Rng, list: T[]): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const SENSE = Object.keys(CODON_TABLE).filter((c) => CODON_TABLE[c] !== '*')
const STOPS = ['TAA', 'TAG', 'TGA']

function pairing(rng: Rng): Question {
  const base = pick(rng, BASES)
  const options = shuffle(rng, BASES)
  return {
    topic: 'Base pairing',
    prompt: `Which base sits opposite ${base} on the partner strand?`,
    options,
    answer: options.indexOf(complement(base)),
    why: 'A pairs with T through two hydrogen bonds. C pairs with G through three.',
  }
}

function partnerStrand(rng: Rng): Question {
  const dna = pick(rng, SENSE)
  const right = [...dna].map((b) => complement(b as Base)).join('')
  const wrong = new Set<string>()
  while (wrong.size < 3) {
    const at = Math.floor(rng() * 3)
    const c = [...right].map((b, i) => (i === at ? pick(rng, BASES) : b)).join('')
    if (c !== right) wrong.add(c)
  }
  const options = shuffle(rng, [right, ...wrong])
  return {
    topic: 'Base pairing',
    prompt: 'What does the partner strand read, letter under letter?',
    figure: [dna],
    options,
    answer: options.indexOf(right),
    why: `Swap each letter for its partner: ${dna} lines up with ${right}.`,
  }
}

function transcription(rng: Rng): Question {
  const dna = pick(rng, SENSE.filter((c) => c.includes('T')))
  const right = toRna(dna)
  const partner = toRna([...dna].map((b) => complement(b as Base)).join(''))
  const options = shuffle(rng, [...new Set([right, dna, partner])])
  return {
    topic: 'Gene expression',
    prompt: 'This is the coding strand. What does the messenger RNA read?',
    figure: [dna],
    options,
    answer: options.indexOf(right),
    why: `Messenger RNA matches the coding strand, with U in place of T: ${right}.`,
  }
}

function mutationKind(rng: Rng): Question {
  const want = pick(rng, ['Silent', 'Missense', 'Nonsense'])
  for (;;) {
    const from = pick(rng, SENSE)
    const at = Math.floor(rng() * 3)
    const to = [...from].map((b, i) => (i === at ? pick(rng, BASES) : b)).join('')
    if (to === from) continue
    const a = CODON_TABLE[from]
    const b = CODON_TABLE[to]
    const kind = b === '*' ? 'Nonsense' : a === b ? 'Silent' : 'Missense'
    if (kind !== want) continue
    const options = ['Silent', 'Missense', 'Nonsense']
    const after = b === '*' ? 'a stop' : AMINO[b].name.toLowerCase()
    return {
      topic: 'Mutations',
      prompt: `${from} spells ${AMINO[a].name.toLowerCase()}. It changes to ${to}, which spells ${after}. What kind of mutation is this?`,
      figure: [from, to],
      options,
      answer: options.indexOf(kind),
      why: {
        Silent: 'The amino acid stays the same, so the change is silent.',
        Missense: 'One amino acid is swapped for another, so it is missense.',
        Nonsense: 'An amino acid codon became a stop codon, so it is nonsense.',
      }[kind],
    }
  }
}

function earlyStop(rng: Rng): Question {
  const early = rng() < 0.5
  const middle = Array.from({ length: 4 }, () => pick(rng, SENSE))
  if (early) middle[1 + Math.floor(rng() * 3)] = pick(rng, STOPS)
  const codons = ['ATG', ...middle, pick(rng, STOPS)]
  const t = translate(codons.join(''))
  const isEarly = t.stopIndex! < codons.length - 1
  return {
    topic: 'Mutations',
    prompt: 'Does this toy sequence stop before its last codon?',
    figure: codons,
    options: ['Yes, it stops early', 'No, it reads to the end'],
    answer: isEarly ? 0 : 1,
    why: isEarly
      ? `Codon ${t.stopIndex! + 1} is ${codons[t.stopIndex!]}, a stop. Nothing after it is translated.`
      : `The only stop is the last codon, ${codons[codons.length - 1]}. The three stop codons are TAA, TAG and TGA.`,
  }
}

function gelOrder(rng: Rng): Question {
  const sizes = shuffle(rng, [120, 250, 400, 700, 1100, 1800, 2600]).slice(0, 4)
  const far = rng() < 0.5
  const target = far ? Math.min(...sizes) : Math.max(...sizes)
  return {
    topic: 'Gel electrophoresis',
    prompt: far ? 'Which fragment travels farthest from the well?' : 'Which fragment stays closest to the well?',
    options: sizes.map(formatBp),
    answer: sizes.indexOf(target),
    why: 'Smaller fragments slip through the gel more easily, so they travel farther in the same time.',
  }
}

export function makeRound(seed: number): Question[] {
  const rng = seeded(seed)
  return [pairing, earlyStop, mutationKind, gelOrder, transcription, mutationKind, partnerStrand, earlyStop].map((make) =>
    make(rng),
  )
}
