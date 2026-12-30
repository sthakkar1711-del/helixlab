/** Geometry of the 3D model: a right-handed double helix with antiparallel strands. */
export const RADIUS = 2
export const RISE = 0.68 // B-DNA rises about 0.34 nm per pair for a 1 nm radius
export const TWIST = (Math.PI * 2) / 10.5 // about 10.5 pairs per turn
const GROOVE = 2.5 // strands sit less than half a turn apart, giving two groove widths
const SPREAD = 2.4

export type Vec3 = [number, number, number]
export type Strand = 0 | 1

const smooth = (t: number) => {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

/** How far pair `i` has opened, 0 to 1. The strands open from the top down. */
export function openness(i: number, count: number, separation: number): number {
  const wave = 0.6
  const at = count > 1 ? i / (count - 1) : 0
  return smooth((separation * (1 + wave) - at * wave) / 1)
}

/** Backbone position. `i` may be fractional, for drawing a smooth curve. */
export function backbone(i: number, strand: Strand, count: number, separation = 0): Vec3 {
  const angle = i * TWIST + (strand === 1 ? GROOVE : 0)
  const open = openness(i, count, separation)
  const side = strand === 0 ? -1 : 1
  // y runs downward with i, so the turn is reversed to stay right-handed.
  return [
    Math.sin(-angle) * RADIUS * (1 - open * 0.45) + side * open * SPREAD,
    ((count - 1) / 2 - i) * RISE,
    Math.cos(-angle) * RADIUS * (1 - open * 0.45),
  ]
}
