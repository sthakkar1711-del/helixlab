/**
 * Illustrative gel model. Distance falls with the logarithm of fragment size,
 * which is the usual textbook approximation. Nothing here is measured data.
 */
export interface Fragment {
  bp: number
  /** Relative brightness, 0 to 1. */
  amount: number
}
export interface Sample {
  id: string
  name: string
  about: string
  fragments: Fragment[]
}

export const LADDER: Sample = {
  id: 'L',
  name: 'Size ladder',
  about: 'Known sizes to compare against.',
  fragments: [3000, 2000, 1500, 1000, 800, 600, 500, 400, 300, 200, 100].map((bp) => ({
    bp,
    amount: bp === 1000 || bp === 500 ? 0.95 : 0.55,
  })),
}

export const SAMPLES: Sample[] = [
  { id: 'A', name: 'Sample A', about: 'One uncut piece.', fragments: [{ bp: 1500, amount: 1 }] },
  {
    id: 'B',
    name: 'Sample B',
    about: 'The same piece, cut once.',
    fragments: [
      { bp: 1000, amount: 0.95 },
      { bp: 500, amount: 0.75 },
    ],
  },
  {
    id: 'C',
    name: 'Sample C',
    about: 'The same piece, cut twice.',
    fragments: [
      { bp: 800, amount: 0.9 },
      { bp: 450, amount: 0.75 },
      { bp: 250, amount: 0.6 },
    ],
  },
  {
    id: 'D',
    name: 'Sample D',
    about: 'A different mixture of pieces.',
    fragments: [
      { bp: 2200, amount: 0.8 },
      { bp: 650, amount: 0.9 },
      { bp: 150, amount: 0.6 },
    ],
  },
]

const LARGEST = 5200
const SMALLEST = 85

/** Fraction of the gel a fragment has crossed when the run is complete, 0 to 1. */
export function mobility(bp: number): number {
  const m = (Math.log10(LARGEST) - Math.log10(bp)) / (Math.log10(LARGEST) - Math.log10(SMALLEST))
  return Math.min(1, Math.max(0, m))
}

/** Position after `progress` (0 to 1) of the run. */
export const distance = (bp: number, progress: number) => mobility(bp) * Math.min(1, Math.max(0, progress))

export const totalLength = (sample: Sample) => sample.fragments.reduce((sum, f) => sum + f.bp, 0)
export const formatBp = (bp: number) => `${bp.toLocaleString('en-CA')} bp`
