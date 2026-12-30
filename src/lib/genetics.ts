/**
 * Sequence logic for HelixLab. Pure functions, no React.
 *
 * Every strand here is the coding strand, written 5' to 3', and is read in
 * frame from its first base.
 */

export type Base = 'A' | 'T' | 'C' | 'G'
export const BASES: Base[] = ['A', 'T', 'C', 'G']

const PARTNER: Record<Base, Base> = { A: 'T', T: 'A', C: 'G', G: 'C' }
export const complement = (base: Base): Base => PARTNER[base]
export const hydrogenBonds = (base: Base): 2 | 3 => (base === 'A' || base === 'T' ? 2 : 3)
export const isPurine = (base: Base) => base === 'A' || base === 'G'
export const BASE_NAME: Record<Base, string> = { A: 'Adenine', T: 'Thymine', C: 'Cytosine', G: 'Guanine' }

/** Messenger RNA has the coding strand's letters, with U in place of T. */
export const toRna = (dna: string) => dna.replace(/T/g, 'U')

/** tRNA anticodon for an mRNA codon, written 3' to 5' so it lines up under the codon. */
export const anticodon = (codon: string) =>
  [...codon].map((b) => ({ A: 'U', U: 'A', G: 'C', C: 'G' })[b] ?? '?').join('')

// ---------------------------------------------------------------------------
// Standard genetic code (NCBI translation table 1), in TCAG order
// ---------------------------------------------------------------------------
const ORDER = 'TCAG'
const TABLE = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG'
export const CODON_TABLE: Record<string, string> = {}
for (let i = 0; i < 64; i++) {
  CODON_TABLE[ORDER[i >> 4] + ORDER[(i >> 2) & 3] + ORDER[i & 3]] = TABLE[i]
}

export interface AminoAcid {
  name: string
  three: string
  kind: 'nonpolar' | 'polar' | 'acidic' | 'basic'
}
export const AMINO: Record<string, AminoAcid> = {
  A: { name: 'Alanine', three: 'Ala', kind: 'nonpolar' },
  R: { name: 'Arginine', three: 'Arg', kind: 'basic' },
  N: { name: 'Asparagine', three: 'Asn', kind: 'polar' },
  D: { name: 'Aspartate', three: 'Asp', kind: 'acidic' },
  C: { name: 'Cysteine', three: 'Cys', kind: 'polar' },
  Q: { name: 'Glutamine', three: 'Gln', kind: 'polar' },
  E: { name: 'Glutamate', three: 'Glu', kind: 'acidic' },
  G: { name: 'Glycine', three: 'Gly', kind: 'nonpolar' },
  H: { name: 'Histidine', three: 'His', kind: 'basic' },
  I: { name: 'Isoleucine', three: 'Ile', kind: 'nonpolar' },
  L: { name: 'Leucine', three: 'Leu', kind: 'nonpolar' },
  K: { name: 'Lysine', three: 'Lys', kind: 'basic' },
  M: { name: 'Methionine', three: 'Met', kind: 'nonpolar' },
  F: { name: 'Phenylalanine', three: 'Phe', kind: 'nonpolar' },
  P: { name: 'Proline', three: 'Pro', kind: 'nonpolar' },
  S: { name: 'Serine', three: 'Ser', kind: 'polar' },
  T: { name: 'Threonine', three: 'Thr', kind: 'polar' },
  W: { name: 'Tryptophan', three: 'Trp', kind: 'nonpolar' },
  Y: { name: 'Tyrosine', three: 'Tyr', kind: 'polar' },
  V: { name: 'Valine', three: 'Val', kind: 'nonpolar' },
}

// ---------------------------------------------------------------------------
// Translation
// ---------------------------------------------------------------------------
export interface Codon {
  index: number
  dna: string
  rna: string
  /** One-letter amino acid, '*' for stop, null for a trailing partial codon. */
  aa: string | null
  /** 'read' is translated, 'stop' ends the chain, 'unread' is never reached. */
  status: 'read' | 'stop' | 'unread'
}

export interface Translation {
  codons: Codon[]
  /** One-letter amino acids, without the stop. */
  chain: string[]
  /** Index of the first in-frame stop codon, or null when none is reached. */
  stopIndex: number | null
  hasStart: boolean
}

export function translate(dna: string): Translation {
  const codons: Codon[] = []
  const chain: string[] = []
  const hasStart = dna.startsWith('ATG')
  let stopIndex: number | null = null

  for (let i = 0; i < dna.length; i += 3) {
    const triplet = dna.slice(i, i + 3)
    const aa = triplet.length === 3 ? CODON_TABLE[triplet] : null
    let status: Codon['status'] = 'unread'
    if (hasStart && stopIndex === null && aa !== null) {
      if (aa === '*') {
        status = 'stop'
        stopIndex = codons.length
      } else {
        status = 'read'
        chain.push(aa)
      }
    }
    codons.push({ index: codons.length, dna: triplet, rna: toRna(triplet), aa, status })
  }
  return { codons, chain, stopIndex, hasStart }
}

/** "M-A-STOP". A chain that never meets a stop codon ends in an ellipsis. */
export function chainText(t: Translation): string {
  if (!t.hasStart) return 'No chain'
  return [...t.chain, t.stopIndex === null ? '…' : 'STOP'].join('-')
}

// ---------------------------------------------------------------------------
// Editing. Each base remembers where it came from, so a change can still be
// pointed out after insertions and deletions have moved everything along.
// ---------------------------------------------------------------------------
export interface Cell {
  id: number
  base: Base
  /** 0-based position in the original strand, or null for an inserted base. */
  origin: number | null
}

export type Edit =
  | { kind: 'substitute'; at: number; base: Base }
  | { kind: 'insert'; at: number; base: Base } // placed after position `at`
  | { kind: 'delete'; at: number }

export const cellsFrom = (dna: string): Cell[] =>
  [...dna].map((b, i) => ({ id: i, base: b as Base, origin: i }))

export const sequenceOf = (cells: Cell[]) => cells.map((c) => c.base).join('')

/** `at` is 0-based in the current strand. Returns a new array. */
export function applyEdit(cells: Cell[], edit: Edit): Cell[] {
  if (edit.at < 0 || edit.at >= cells.length) return cells
  if (edit.kind === 'substitute') {
    if (cells[edit.at].base === edit.base) return cells
    return cells.map((c, i) => (i === edit.at ? { ...c, base: edit.base } : c))
  }
  if (edit.kind === 'delete') {
    if (cells.length <= 3) return cells
    return cells.filter((_, i) => i !== edit.at)
  }
  const id = Math.max(0, ...cells.map((c) => c.id)) + 1
  return [...cells.slice(0, edit.at + 1), { id, base: edit.base, origin: null }, ...cells.slice(edit.at + 1)]
}

export interface Change {
  kind: 'substitute' | 'insert' | 'delete'
  /** 1-based position in the original strand (for insertions, the base before). */
  position: number
  from?: Base
  to?: Base
  label: string
  /** Coding-DNA shorthand in the style of HGVS, e.g. c.7G>T */
  code: string
}

export function changesBetween(original: string, cells: Cell[]): Change[] {
  const out: Change[] = []
  const kept = new Set(cells.map((c) => c.origin).filter((o): o is number => o !== null))
  let last = 0
  for (const cell of cells) {
    if (cell.origin === null) {
      out.push({
        kind: 'insert',
        position: last,
        to: cell.base,
        label: `${cell.base} inserted after base ${last}`,
        code: `c.${last}_${last + 1}ins${cell.base}`,
      })
      continue
    }
    last = cell.origin + 1
    const from = original[cell.origin] as Base
    if (from !== cell.base) {
      out.push({
        kind: 'substitute',
        position: last,
        from,
        to: cell.base,
        label: `Base ${last}: ${from} to ${cell.base}`,
        code: `c.${last}${from}>${cell.base}`,
      })
    }
  }
  for (let i = 0; i < original.length; i++) {
    if (!kept.has(i)) {
      const from = original[i] as Base
      out.push({ kind: 'delete', position: i + 1, from, label: `Base ${i + 1} (${from}) deleted`, code: `c.${i + 1}del` })
    }
  }
  return out.sort((a, b) => a.position - b.position)
}

// ---------------------------------------------------------------------------
// Classification
// ---------------------------------------------------------------------------
export type MutationType =
  | 'none'
  | 'silent'
  | 'missense'
  | 'nonsense'
  | 'frameshift'
  | 'in-frame'
  | 'stop-lost'
  | 'start-lost'

export interface Verdict {
  type: MutationType
  title: string
  /** Protein shorthand such as E3V, or null when a single label would mislead. */
  protein: string | null
  text: string
}

const three = (aa: string) => (aa === '*' ? 'a stop' : AMINO[aa].name.toLowerCase())
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`

export function classify(original: string, cells: Cell[]): Verdict {
  const changes = changesBetween(original, cells)
  if (changes.length === 0) {
    return {
      type: 'none',
      title: 'No change yet',
      protein: null,
      text: 'The two strands match. Pick a base in the modified strand, choose an edit and apply it.',
    }
  }

  const modified = sequenceOf(cells)
  const before = translate(original)
  const after = translate(modified)
  const indels = changes.filter((c) => c.kind !== 'substitute').length
  const shift = modified.length - original.length

  if (!after.hasStart) {
    return {
      type: 'start-lost',
      title: 'Start codon lost',
      protein: null,
      text: 'The strand no longer opens with ATG, so this model does not begin translation. A real cell may start at another ATG further along.',
    }
  }

  const sameChain =
    before.chain.join('') === after.chain.join('') && (before.stopIndex === null) === (after.stopIndex === null)
  if (sameChain) {
    const c = changes[0]
    const codonIndex = Math.floor((c.position - 1) / 3)
    const aa = before.codons[codonIndex]?.aa
    const pastStop = before.stopIndex !== null && codonIndex > before.stopIndex
    const single = changes.length === 1 && c.kind === 'substitute' && aa && !pastStop
    return {
      type: 'silent',
      title: 'Silent',
      protein: single ? `${aa}${codonIndex + 1}=` : null,
      text: single
        ? `${before.codons[codonIndex].dna} and ${after.codons[codonIndex].dna} both spell ${three(aa)}, so the chain is the same. Not every DNA change alters an amino acid.`
        : 'The DNA changed but the amino acid chain did not.',
    }
  }

  const stopsEarlier = after.stopIndex !== null && (before.stopIndex === null || after.stopIndex < before.stopIndex)

  if (indels > 0) {
    const tail = stopsEarlier
      ? ` The new frame meets a stop at codon ${after.stopIndex! + 1}.`
      : after.stopIndex === null
        ? ' The new frame never meets a stop in this short sequence.'
        : ''
    if (shift % 3 !== 0) {
      return {
        type: 'frameshift',
        title: 'Frameshift',
        protein: null,
        text: `The strand is ${count(Math.abs(shift), 'base')} ${shift > 0 ? 'longer' : 'shorter'}, so every codon after the change is read in a new grouping.${tail}`,
      }
    }
    return {
      type: 'in-frame',
      title: 'In-frame change',
      protein: null,
      text:
        shift === 0
          ? `Insertions and deletions cancel out, so the frame recovers after the last one. Only the codons between them are read differently.${tail}`
          : `The strand is ${count(Math.abs(shift), 'base')} ${shift > 0 ? 'longer' : 'shorter'}, a whole number of codons, so the reading frame is kept.${tail}`,
    }
  }

  if (stopsEarlier) {
    const i = after.stopIndex!
    const aa = before.codons[i].aa!
    return {
      type: 'nonsense',
      title: 'Nonsense',
      protein: `${aa}${i + 1}*`,
      text: `Codon ${i + 1} changed from ${before.codons[i].dna} (${three(aa)}) to ${after.codons[i].dna}, a stop. The chain ends after ${count(after.chain.length, 'amino acid')} instead of ${before.chain.length}.`,
    }
  }

  if (before.stopIndex !== null && (after.stopIndex === null || after.stopIndex > before.stopIndex)) {
    const i = before.stopIndex
    return {
      type: 'stop-lost',
      title: 'Stop codon lost',
      protein: `*${i + 1}${after.codons[i].aa}`,
      text: `The stop codon ${before.codons[i].dna} became ${after.codons[i].dna} (${three(after.codons[i].aa!)}), so the ribosome reads on past the usual end.`,
    }
  }

  const swapped = before.chain.flatMap((aa, i) => (after.chain[i] !== aa ? [i] : []))
  const i = swapped[0]
  const from = before.chain[i]
  const to = after.chain[i]
  return {
    type: 'missense',
    title: 'Missense',
    protein: swapped.map((s) => `${before.chain[s]}${s + 1}${after.chain[s]}`).join(', '),
    text:
      swapped.length === 1
        ? `Codon ${i + 1} changed from ${before.codons[i].dna} to ${after.codons[i].dna}, so ${three(from)} (${AMINO[from].kind}) becomes ${three(to)} (${AMINO[to].kind}). The chain keeps its length.`
        : `${count(swapped.length, 'amino acid')} changed. The chain keeps its length.`,
  }
}
