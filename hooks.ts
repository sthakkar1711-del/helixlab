import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { sequenceOf, type Base } from '../lib/genetics'
import { useLab, type Source } from './store'

const query = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null

/** True when the system asks for less motion, or the viewer switched it off here. */
export function useCalm(): boolean {
  const system = useSyncExternalStore(
    (fn) => {
      query?.addEventListener('change', fn)
      return () => query?.removeEventListener('change', fn)
    },
    () => query?.matches ?? false,
  )
  return useLab((s) => s.calm) || system
}

/** Size of an element, kept up to date. */
export function useSize<T extends Element>() {
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [node, setNode] = useState<T | null>(null)
  useEffect(() => {
    if (!node) return
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setSize((old) => (Math.abs(old.width - width) < 1 && Math.abs(old.height - height) < 1 ? old : { width, height }))
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])
  const ref = useCallback((el: T | null) => setNode(el), [])
  return [ref, size] as const
}

/** The strand a view should show, plus which of its positions were changed. */
export function useStrand(source: Source) {
  const original = useLab((s) => s.original)
  const cells = useLab((s) => s.cells)
  return useMemo(() => {
    if (source === 'original') {
      return { dna: original, bases: [...original] as Base[], changed: new Set<number>() }
    }
    const changed = new Set<number>()
    cells.forEach((c, i) => {
      if (c.origin === null || original[c.origin] !== c.base) changed.add(i)
    })
    return { dna: sequenceOf(cells), bases: cells.map((c) => c.base), changed }
  }, [original, cells, source])
}

export function useEdited(): boolean {
  return useLab((s) => sequenceOf(s.cells) !== s.original)
}

export const hasWebGL = (() => {
  let known: boolean | null = null
  return () => {
    if (known === null) {
      try {
        const gl = document.createElement('canvas').getContext('webgl2')
        known = !!gl
        gl?.getExtension('WEBGL_lose_context')?.loseContext()
      } catch {
        known = false
      }
    }
    return known
  }
})()
