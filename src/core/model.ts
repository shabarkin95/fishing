import { eco, items, type Kind } from '../data/catalog'
import type { Conditions } from './conditions'
import type { TournamentState } from './tournament'
export const initialConditions = (seed: number): Conditions => ({
  clock: 'auto',
  sky: 'auto',
  seed: (seed ^ 0x7f4a15b3) >>> 0,
})

export type Point = { x: number; y: number }
export type Catch = { id: number; fish: string; g: number; cm: number; rarity: number; pearl?: true }
export type Trophy = Catch & {
  date: number
  seconds: number
  place: string
  gear: Record<Kind, string>
}
export type Phase = 'AIM' | 'CASTING' | 'WAIT' | 'NIBBLE' | 'BITE' | 'FIGHT' | 'SNAGGED' | 'CAUGHT'
export type ReelOverloads = { reel: string; times: number[] }
export const rig = () => ({
  x: 4.7,
  y: 10,
  z: 0,
  vx: 0,
  vy: 0,
  angle: 0,
  burst: 1,
  next: 0,
  fatigue: 0,
  tension: 0,
  line: 0,
  slack: 0,
  slackLimit: 0,
  elapsed: 0,
  spin: 0,
  last: false,
  snag: false,
  weak: 'line' as Kind,
})
export const initialShore = (seed: number, time = 0) => ({
  net: { used: 0, setAt: null as number | null, seed: (seed ^ 0x7d1263c3) >>> 0 },
  fly: { next: time + 120 + ((seed >>> 0) % 18001) / 100, seed: (seed ^ 0x9425b1d3) >>> 0 },
})
const starterStock: Record<string, number> = {
  line_01: 2,
  bait_01: eco.starterBread,
  bait_03: eco.starterWorms,
  free: 0,
}
export const initialTournament = (): TournamentState => ({ nextEntryAt: 0, round: null, result: null })
export function journal(seed: number) {
  return {
    seed: (seed ^ 0x372af6) >>> 0,
    place: 'loc_01',
    open: ['loc_01'],
    last: 0,
    completed: 0,
    reward: '',
    wheelResetAt: 0,
    spins: 0,
    prize: -1,
    kits: 0,
    coupons: 0,
    tasks: ['fish_001', 'fish_006', 'fish_010'].map((fish) => ({ fish, count: 0 })),
    trophies: {} as Record<string, Trophy>,
    pearls: {} as Record<string, Trophy>,
  }
}
export function initial(seed: number) {
  return {
    journal: { ...journal(seed), kits: 1 },
    conditions: initialConditions(seed),
    shore: initialShore(seed),
    tournament: initialTournament(),
    seed: seed >>> 0,
    phase: 'AIM' as Phase,
    timer: 0,
    time: 0,
    rig: rig(),
    plan: null as null | { catch: Catch; wait: number; window: number; nibble: number; fake: boolean },
    message: '',
    record: false,
    reelOverloads: null as ReelOverloads | null,
    coins: eco.starterCoins,
    starCents: 0,
    cigarettes: 0,
    puffs: 0,
    gear: {
      rod: 'rod_01',
      reel: 'reel_01',
      line: 'line_01',
      float: 'float_01',
      bait: 'bait_03',
    } as Record<Kind, string>,
    stock: Object.fromEntries(items.map((i) => [i.id, starterStock[i.id] ?? Number(i.starter)])),
    health: Object.fromEntries(
      items.filter((i) => ['rod', 'reel'].includes(i.type)).map((i) => [i.id, 1]),
    ),
    stats: { casts: 0, hooks: 0, lost: 0, breaks: 0, caught: 0, g: 0, coins: 0, starCents: 0 },
    records: {} as Record<string, Catch & { count: number; place?: string }>,
    ledger: [] as string[],
    settings: {
      master: 55,
      water: 45,
      nature: 50,
      insects: 20,
      gear: 60,
      ui: 40,
      radio: 35,
      mute: false,
      vibration: false,
      assist: false,
      reduce: false,
      eco: false,
      immersive: false,
    },
  }
}
export type Game = ReturnType<typeof initial>
export function random(s: { seed: number }) {
  s.seed = (s.seed + 0x6d2b79f5) >>> 0
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed)
  t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
export function pick(s: Pick<Game, 'seed'>, w: number[]) {
  let n = random(s) * w.reduce((a, b) => a + b, 0)
  for (let i = 0; i < w.length; i++) if ((n -= w[i]) < 0) return i
  return w.length - 1
}
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n))
export const dt = 1 / 60
export const distance = (p: Point) => Math.hypot(p.x, p.y)
export const depth = (p: Point) => 0.35 + p.y * 0.08 + 0.18 * Math.cos(p.x * 0.45)
export const landingDistance = 0.25
export const pondWidth = 40
export const pondLength = 34
export const shore = (y: number) => Math.min(pondWidth / 2, 7 + y * 1.65, 36 - y * 0.51)
export const water = (p: Point) => p.y >= 0 && p.y <= pondLength && Math.abs(p.x) <= shore(p.y)
