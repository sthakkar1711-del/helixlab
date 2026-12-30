import type { Edit } from './genetics'

export interface Sequence {
  id: string
  name: string
  dna: string
  /** Only the KRAS example is real; everything else is invented. */
  real?: boolean
  note: string
}

export const SEQUENCES: Sequence[] = [
  {
    id: 'toy-1',
    name: 'Toy gene 1',
    dna: 'ATGGCTGAATTTCCGAAATGA',
    note: 'Fictional teaching sequence, seven codons.',
  },
  {
    id: 'toy-2',
    name: 'Toy gene 2',
    dna: 'ATGTGGCATTCTGGAAACTAA',
    note: 'Fictional teaching sequence, seven codons.',
  },
  {
    id: 'toy-3',
    name: 'Toy gene 3',
    dna: 'ATGAAACTGTACGATCCAGGTTGCATTTAG',
    note: 'Fictional teaching sequence, ten codons.',
  },
  {
    id: 'kras',
    name: 'KRAS, first 15 codons',
    dna: 'ATGACTGAATATAAACTTGTGGTAGTTGGAGCTGGTGGCGTAGGC',
    real: true,
    note: 'Real human coding sequence, shown for its well-known codon 12 and 13 changes. It is only the opening of the gene, so no stop codon is reached. Not for clinical use.',
  },
]
export const sequenceById = (id: string) => SEQUENCES.find((s) => s.id === id)

export interface Preset {
  id: string
  sequence: string
  name: string
  /** 0-based positions, as applyEdit expects. */
  edit: Edit
}

export const PRESETS: Preset[] = [
  { id: 'silent', sequence: 'toy-1', name: 'Silent', edit: { kind: 'substitute', at: 5, base: 'C' } },
  { id: 'missense', sequence: 'toy-1', name: 'Missense', edit: { kind: 'substitute', at: 7, base: 'T' } },
  { id: 'nonsense', sequence: 'toy-1', name: 'Nonsense', edit: { kind: 'substitute', at: 6, base: 'T' } },
  { id: 'frameshift-ins', sequence: 'toy-1', name: 'Frameshift +1', edit: { kind: 'insert', at: 2, base: 'A' } },
  { id: 'frameshift-del', sequence: 'toy-1', name: 'Frameshift −1', edit: { kind: 'delete', at: 3 } },
  { id: 'g12d', sequence: 'kras', name: 'G12D', edit: { kind: 'substitute', at: 34, base: 'A' } },
  { id: 'g12v', sequence: 'kras', name: 'G12V', edit: { kind: 'substitute', at: 34, base: 'T' } },
  { id: 'g13d', sequence: 'kras', name: 'G13D', edit: { kind: 'substitute', at: 37, base: 'A' } },
]

export const MIN_LENGTH = 9
export const MAX_LENGTH = 60

/** Cleans typed input. Returns the sequence, or a message saying what to fix. */
export function parseSequence(input: string): { dna: string } | { error: string } {
  const dna = input.toUpperCase().replace(/[\s\d-]/g, '').replace(/U/g, 'T')
  if (!dna) return { error: 'Type a sequence using the letters A, T, C and G.' }
  const bad = dna.match(/[^ATCG]/)
  if (bad) return { error: `"${bad[0]}" is not a DNA base. Use only A, T, C and G.` }
  if (dna.length < MIN_LENGTH) return { error: `Use at least ${MIN_LENGTH} bases. This has ${dna.length}.` }
  if (dna.length > MAX_LENGTH) return { error: `Use at most ${MAX_LENGTH} bases. This has ${dna.length}.` }
  if (!dna.startsWith('ATG')) return { error: 'Start with ATG so there is a start codon to read from.' }
  return { dna }
}
