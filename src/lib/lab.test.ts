import { describe, expect, it } from 'vitest'
import { distance, LADDER, mobility, SAMPLES, totalLength } from './gel'
import {
  anticodon, applyEdit, BASES, cellsFrom, chainText, changesBetween, classify, CODON_TABLE, complement,
  hydrogenBonds, sequenceOf, toRna, translate, type Edit,
} from './genetics'
import { backbone, openness, RADIUS } from './helix'
import { makeRound } from './quiz'
import { parseSequence, PRESETS, sequenceById, SEQUENCES } from './sequences'

const TOY = 'ATGGCTGAATTTCCGAAATGA'
const after = (dna: string, ...edits: Edit[]) => edits.reduce(applyEdit, cellsFrom(dna))
const preset = (id: string) => {
  const p = PRESETS.find((x) => x.id === id)!
  const dna = sequenceById(p.sequence)!.dna
  const cells = after(dna, p.edit)
  return { dna, cells, verdict: classify(dna, cells), chain: chainText(translate(sequenceOf(cells))) }
}

describe('base pairing', () => {
  it('pairs A with T and C with G, both ways', () => {
    expect(BASES.map(complement).join('')).toBe('TAGC')
    for (const b of BASES) expect(complement(complement(b))).toBe(b)
  })
  it('uses two hydrogen bonds for A-T and three for C-G', () => {
    expect(BASES.map(hydrogenBonds)).toEqual([2, 2, 3, 3])
  })
})

describe('genetic code', () => {
  it('has 64 codons, 3 stops and all 20 amino acids', () => {
    const aa = Object.values(CODON_TABLE)
    expect(aa).toHaveLength(64)
    expect(Object.keys(CODON_TABLE).filter((c) => CODON_TABLE[c] === '*').sort()).toEqual(['TAA', 'TAG', 'TGA'])
    expect(new Set(aa.filter((a) => a !== '*')).size).toBe(20)
  })
  it('matches known codons', () => {
    const known = { ATG: 'M', TGG: 'W', GCT: 'A', GAA: 'E', TTT: 'F', CCG: 'P', AAA: 'K', GGT: 'G', GAT: 'D', AGC: 'S', CGA: 'R', ATA: 'I' }
    for (const [codon, aa] of Object.entries(known)) expect(CODON_TABLE[codon]).toBe(aa)
  })
  it('writes mRNA with U and matches anticodons', () => {
    expect(toRna(TOY)).toBe('AUGGCUGAAUUUCCGAAAUGA')
    expect(anticodon('AUG')).toBe('UAC')
  })
})

describe('translation', () => {
  it('reads the toy sequence as M-A-E-F-P-K-STOP', () => {
    expect(chainText(translate(TOY))).toBe('M-A-E-F-P-K-STOP')
  })
  it('stops at the first in-frame stop and leaves later codons unread', () => {
    const t = translate('ATGGCTTAATTTCCGAAATGA')
    expect(chainText(t)).toBe('M-A-STOP')
    expect(t.stopIndex).toBe(2)
    expect(t.codons.slice(3).every((c) => c.status === 'unread')).toBe(true)
  })
  it('ignores stop letters that are out of frame', () => {
    expect(chainText(translate('ATGCTAACATGA'))).toBe('M-L-T-STOP')
  })
  it('handles partial codons and a missing start', () => {
    expect(translate('ATGGC').codons[1].aa).toBeNull()
    expect(translate('TTGGCTTAA').chain).toEqual([])
  })
})

describe('mutations', () => {
  it('G to T at base 7 is nonsense and shortens the chain', () => {
    const n = preset('nonsense')
    expect(sequenceOf(n.cells)).toBe('ATGGCTTAATTTCCGAAATGA')
    expect(n.chain).toBe('M-A-STOP')
    expect(n.verdict).toMatchObject({ type: 'nonsense', protein: 'E3*' })
    expect(changesBetween(n.dna, n.cells)[0].code).toBe('c.7G>T')
  })
  it('classifies the other toy presets', () => {
    expect(preset('silent')).toMatchObject({ chain: 'M-A-E-F-P-K-STOP', verdict: { type: 'silent', protein: 'A2=' } })
    expect(preset('missense')).toMatchObject({ chain: 'M-A-V-F-P-K-STOP', verdict: { type: 'missense', protein: 'E3V' } })
    expect(preset('frameshift-ins')).toMatchObject({ chain: 'M-S-STOP', verdict: { type: 'frameshift' } })
    expect(preset('frameshift-del')).toMatchObject({ chain: 'M-L-N-F-R-N-…', verdict: { type: 'frameshift' } })
  })
  it('recognises lost start, lost stop and in-frame changes', () => {
    expect(classify(TOY, after(TOY, { kind: 'substitute', at: 0, base: 'C' })).type).toBe('start-lost')
    expect(classify(TOY, after(TOY, { kind: 'substitute', at: 18, base: 'G' })).type).toBe('stop-lost')
    const three: Edit = { kind: 'delete', at: 3 }
    expect(classify(TOY, after(TOY, three, three, three)).type).toBe('in-frame')
  })
  it('sees an edit that is reversed as no change', () => {
    const cells = after(TOY, { kind: 'substitute', at: 6, base: 'T' }, { kind: 'substitute', at: 6, base: 'G' })
    expect(classify(TOY, cells).type).toBe('none')
  })
  it('keeps track of the original positions after an insertion', () => {
    const cells = after(TOY, { kind: 'insert', at: 2, base: 'A' }, { kind: 'substitute', at: 7, base: 'T' })
    expect(changesBetween(TOY, cells).map((c) => c.code)).toEqual(['c.3_4insA', 'c.7G>T'])
  })
  it('gives a sound verdict for every single edit of every sequence', () => {
    for (const { dna } of SEQUENCES) {
      const base = translate(dna)
      for (let at = 0; at < dna.length; at++) {
        for (const b of BASES) {
          for (const edit of [{ kind: 'substitute', at, base: b }, { kind: 'insert', at, base: b }, { kind: 'delete', at }] as Edit[]) {
            const cells = after(dna, edit)
            const v = classify(dna, cells)
            const t = translate(sequenceOf(cells))
            const same = t.hasStart && t.chain.join('') === base.chain.join('') && (t.stopIndex === null) === (base.stopIndex === null)
            if (sequenceOf(cells) === dna && edit.kind === 'substitute') expect(v.type).toBe('none')
            else if (!t.hasStart) expect(v.type).toBe('start-lost')
            else expect(v.type === 'silent').toBe(same)
            expect(v.text).not.toMatch(/undefined|NaN|null/)
          }
        }
      }
    }
  })
})

describe('KRAS example', () => {
  it('reads MTEYKLVVVGAGGVG with glycine at codons 12 and 13', () => {
    const t = translate(sequenceById('kras')!.dna)
    expect(t.chain.join('')).toBe('MTEYKLVVVGAGGVG')
    expect(t.codons[11].dna + t.codons[12].dna).toBe('GGTGGC')
  })
  it('names the three hotspot variants correctly', () => {
    for (const [id, protein, code] of [['g12d', 'G12D', 'c.35G>A'], ['g12v', 'G12V', 'c.35G>T'], ['g13d', 'G13D', 'c.38G>A']]) {
      const p = preset(id)
      expect(p.verdict).toMatchObject({ type: 'missense', protein })
      expect(changesBetween(p.dna, p.cells)[0].code).toBe(code)
    }
  })
})

describe('gel', () => {
  it('moves smaller fragments farther', () => {
    const d = LADDER.fragments.map((f) => distance(f.bp, 1))
    expect([...d].sort((a, b) => a - b)).toEqual(d)
    expect(mobility(100)).toBeGreaterThan(mobility(3000))
  })
  it('starts every band in the well', () => expect(distance(500, 0)).toBe(0))
  it('has samples A, B and C adding up to the same piece', () => {
    expect(SAMPLES.slice(0, 3).map(totalLength)).toEqual([1500, 1500, 1500])
  })
})

describe('helix model', () => {
  it('is right-handed', () => {
    const [ax, ay, az] = backbone(0, 0, 21)
    const [bx, by, bz] = backbone(1, 0, 21)
    // Moving along +y, a right-handed helix turns anticlockwise seen from the tip.
    const turn = az * bx - ax * bz
    expect(Math.sign(turn) * Math.sign(by - ay)).toBe(1)
  })
  it('keeps the backbone at its radius until the strands open', () => {
    const [x, , z] = backbone(7, 1, 21)
    expect(Math.hypot(x, z)).toBeCloseTo(RADIUS)
    expect(openness(20, 21, 0)).toBe(0)
    expect(openness(20, 21, 1)).toBe(1)
  })
})

describe('typed sequences and quiz', () => {
  it('cleans good input and explains bad input', () => {
    expect(parseSequence('aug gcu uaa')).toEqual({ dna: 'ATGGCTTAA' })
    expect(parseSequence('ATGXXXTAA')).toHaveProperty('error')
    expect(parseSequence('ATG')).toHaveProperty('error')
    expect(parseSequence('GGGATGTAA')).toHaveProperty('error')
  })
  it('always builds valid questions', () => {
    for (let seed = 0; seed < 500; seed++) {
      for (const q of makeRound(seed)) {
        expect(new Set(q.options).size).toBe(q.options.length)
        expect(q.options[q.answer]).toBeDefined()
      }
    }
  })
})
