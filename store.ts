import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { applyEdit, cellsFrom, sequenceOf, type Base, type Cell, type Edit } from '../lib/genetics'
import type { Strand } from '../lib/helix'
import { PRESETS, sequenceById, SEQUENCES } from '../lib/sequences'

export const VIEWS = ['explorer', 'mutation', 'gel', 'expression', 'editing', 'extraction', 'quiz'] as const
export type View = (typeof VIEWS)[number]
export type Source = 'original' | 'modified'
export interface Pick { index: number; strand: Strand }

export interface Experiment {
  id: number
  sequenceId: string
  name: string
  original: string
  cells: Cell[]
}

export interface Lab {
  view: View
  cinematic: false | 'wide' | 'vertical'
  calm: boolean
  demo: number | null

  // The sequence shared by the helix, the mutation lab and gene expression
  sequenceId: string
  name: string
  original: string
  cells: Cell[]
  history: Cell[][]
  selected: number
  operation: Edit['kind']
  newBase: Base
  /** Goes up whenever the chain comparison should play again. */
  replay: number
  saved: Experiment[]

  pick: Pick | null
  labels: boolean
  rotate: boolean
  flat: boolean
  separation: number
  helixSource: Source

  lanes: string[]
  gelProgress: number
  gelPlaying: boolean

  exprSource: Source
  exprStage: number
  exprStep: number
  exprPlaying: boolean

  set: (patch: Partial<Lab>) => void
  go: (view: View) => void
  loadSequence: (id: string) => void
  loadCustom: (dna: string) => void
  loadPreset: (id: string) => void
  apply: (edit: Edit) => void
  undo: () => void
  reset: () => void
  save: () => void
  restore: (id: number) => void
  forget: (id: number) => void
}

const fresh = (id: string, name: string, dna: string) => ({
  sequenceId: id,
  name,
  original: dna,
  cells: cellsFrom(dna),
  history: [] as Cell[][],
  selected: Math.min(6, dna.length - 1),
  pick: { index: Math.min(6, dna.length - 1), strand: 0 as Strand },
  helixSource: 'modified' as Source,
  ...restart,
})
const restart = { exprStage: 0, exprStep: 0, exprPlaying: false }

// Storage can be missing or blocked (private windows, embedded pages).
const safeStorage = {
  getItem: (k: string) => { try { return localStorage.getItem(k) } catch { return null } },
  setItem: (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* keep working without it */ } },
  removeItem: (k: string) => { try { localStorage.removeItem(k) } catch { /* same */ } },
}

export const useLab = create<Lab>()(
  persist(
    (set, get) => ({
      view: 'explorer',
      cinematic: false,
      calm: false,
      demo: null,

      ...fresh('toy-1', SEQUENCES[0].name, SEQUENCES[0].dna),
      operation: 'substitute',
      newBase: 'T',
      replay: 0,
      saved: [],

      labels: true,
      rotate: true,
      flat: false,
      separation: 0,

      lanes: ['A', 'B', 'C'],
      gelProgress: 0,
      gelPlaying: false,

      exprSource: 'modified',

      set: (patch) => set(patch),
      go: (view) => set({ view, gelPlaying: false, exprPlaying: false }),

      loadSequence: (id) => {
        const s = sequenceById(id)
        if (s) set({ ...fresh(s.id, s.name, s.dna), replay: get().replay + 1 })
      },
      loadCustom: (dna) => set({ ...fresh('custom', 'Your sequence', dna), replay: get().replay + 1 }),
      loadPreset: (id) => {
        const p = PRESETS.find((x) => x.id === id)
        const s = p && sequenceById(p.sequence)
        if (!p || !s) return
        const start = fresh(s.id, s.name, s.dna)
        const at = p.edit.kind === 'insert' ? p.edit.at + 1 : p.edit.at
        set({
          ...start,
          cells: applyEdit(start.cells, p.edit),
          history: [start.cells],
          selected: at,
          pick: { index: at, strand: 0 },
          operation: p.edit.kind,
          newBase: p.edit.kind === 'delete' ? get().newBase : p.edit.base,
          replay: get().replay + 1,
        })
      },
      apply: (edit) => {
        const { cells, history, replay } = get()
        const next = applyEdit(cells, edit)
        if (next === cells) return
        const at = Math.min(edit.kind === 'insert' ? edit.at + 1 : edit.at, next.length - 1)
        set({
          cells: next,
          history: [...history, cells].slice(-100),
          selected: at,
          pick: { index: at, strand: 0 },
          helixSource: 'modified',
          replay: replay + 1,
          ...restart,
        })
      },
      undo: () => {
        const { history, replay, selected } = get()
        const previous = history.at(-1)
        if (!previous) return
        const at = Math.min(selected, previous.length - 1)
        set({ cells: previous, history: history.slice(0, -1), selected: at, pick: { index: at, strand: 0 }, replay: replay + 1, ...restart })
      },
      reset: () => {
        const { original, cells, history, replay } = get()
        if (sequenceOf(cells) === original && history.length === 0) return
        const at = Math.min(6, original.length - 1)
        set({ cells: cellsFrom(original), history: [], selected: at, pick: { index: at, strand: 0 }, replay: replay + 1, ...restart })
      },
      save: () => {
        const { saved, sequenceId, name, original, cells } = get()
        const id = Math.max(0, ...saved.map((s) => s.id)) + 1
        set({ saved: [{ id, sequenceId, name, original, cells }, ...saved].slice(0, 6) })
      },
      restore: (id) => {
        const e = get().saved.find((s) => s.id === id)
        if (!e) return
        set({ ...fresh(e.sequenceId, e.name, e.original), cells: e.cells, history: [cellsFrom(e.original)], replay: get().replay + 1 })
      },
      forget: (id) => set({ saved: get().saved.filter((s) => s.id !== id) }),
    }),
    {
      name: 'helixlab-1',
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ calm, sequenceId, name, original, cells, history, selected, saved, lanes, labels }) => ({
        calm, sequenceId, name, original, cells, history, selected, saved, lanes, labels,
      }),
    },
  ),
)
