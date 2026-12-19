import { eco, fish, lakes, baitAffinity, rankedBaits } from '../data/catalog'
import { biteActivity, clock, weather } from './conditions'
import { clamp, depth, type Game, type Point } from './model'

const forest: Record<string, number> = {
  fish_001: 9,
  fish_003: 12,
  fish_004: 5,
  fish_006: 15,
  fish_007: 16,
  fish_010: 10,
  fish_011: 13,
  fish_012: 8,
  fish_013: 5,
  fish_021: 2,
  fish_064: 5,
}
const populations: Record<string, Record<string, number>> = {
  loc_01: eco.initialPondWeights,
  loc_02: forest,
}
for (const lake of lakes.slice(2)) {
  const pool = fish.filter((f) => lake.speciesIds.includes(f.id))
  const raw = pool.map((f) => 1 / Math.sqrt(f.maxWeightKg))
  const total = raw.reduce((n, v) => n + v, 0)
  populations[lake.id] = Object.fromEntries(pool.map((f, i) => [f.id, (100 * raw[i]) / total]))
}
export function weights(s: Game, b = s.gear.bait, place = s.journal.place, p: Point = s.rig) {
  const { index } = clock(s)
  const { rain, wind, fog } = weather(s)
  return fish.map((f) => {
    const base = populations[place][f.id] ?? 0,
      a = baitAffinity(f.id, b)
    const zone = Math.abs(p.x) > 7 ? (f.behavior === 'bursts' ? 1.5 : 0.92) : 1
    const bottom = clamp(1 + (depth(p) - 1.2) * (f.behavior === 'short' ? -0.24 : 0.12), 0.45, 1.4)
    const climate = 1 - 0.12 * wind + 0.1 * fog + rain * (f.behavior === 'cautious' ? -0.12 : 0.13)
    return (
      ((base * a) / 100) *
      zone *
      bottom *
      biteActivity(f.id, index) *
      climate *
      (b === 'free' ? 0.5 : 1)
    )
  })
}
export function questSpots(s: Game, fishId: string) {
  const index = fish.findIndex((f) => f.id === fishId)
  const baits = rankedBaits(fishId).filter((bait) => bait.qty > 1)
  if (!baits.length) return []
  return lakes
    .filter((l) => s.journal.open.includes(l.id) && l.speciesIds.includes(fishId))
    .map((lake) => {
      const options = baits.map((bait) => {
        const w = weights(s, bait.id, lake.id, { x: 4.7, y: 10 })
        return { bait, share: w[index] / w.reduce((sum, n) => sum + n, 0) }
      })
      options.sort((a, b) => b.share - a.share)
      return { lake, ...options[0] }
    })
    .sort((a, b) => b.share - a.share)
}
