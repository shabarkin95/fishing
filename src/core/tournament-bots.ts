import { aim, cancel, cast, hook, tick } from './fishing'
import { settle, value } from './economy'
import { deployNet, liftNet, netCount } from './shore'
import { initial, random, type Game } from './model'
import { lakes } from '../data/catalog'
import {
  botNames,
  levels,
  recommendedClass,
  tournamentDuration,
  type FishEvent,
  type Level,
  type Tier,
} from './tournament'

type Lake = (typeof lakes)[number]
export const tournamentStyles = {
  player: { turn: 3.2, idle: 5, miss: 0.086, press: 0.82, net: 1 },
  rival: { turn: 3.6, idle: 7.5, miss: 0.1, press: 0.82, net: 1 },
  ordinary: { turn: 7.3, idle: 22, miss: 0.24, press: 0.87, net: 0.58 },
  rodOnly: { turn: 3.2, idle: 5, miss: 0.086, press: 0.82, net: 0 },
}

export function fishRound(
  seed: number,
  lake: Lake,
  tier: Tier,
  policy: (typeof tournamentStyles)[keyof typeof tournamentStyles],
  start = 0,
  conditions?: Game['conditions'],
) {
  const s = initial(seed)
  const choices = { seed: (seed ^ 0x7d13bd93) >>> 0 }
  s.journal.place = lake.id
  s.journal.open = lakes.map(({ id }) => id)
  s.time = start
  const end = start + tournamentDuration
  s.conditions = conditions ? { ...conditions } : { ...s.conditions, sky: 'clear' }
  const grade = recommendedClass(tier, lake.id)
  for (const kind of ['rod', 'reel', 'line'] as const) {
    const id = kind + '_0' + grade
    s.stock[id] = kind === 'line' ? 4 : 1
    s.gear[kind] = id
  }
  const baits =
    tier.gear === 1
      ? ['bait_03', 'bait_01']
      : tier.gear === 2
        ? ['bait_03', 'bait_08', 'bait_02']
        : ['bait_03', 'bait_08', 'bait_10', 'bait_09']
  // At most one additional full package is needed in a round with a higher cadence.
  for (const id of baits) s.stock[id] = 30
  const result = { grams: 0, count: 0, biggest: 0, market: 0, events: [] as FishEvent[] }
  function score(g: number) {
    result.grams += g
    result.count++
    result.biggest = Math.max(result.biggest, g)
    result.events.push({ at: Math.max(0, Math.min(tournamentDuration, s.time - start)), g })
  }
  function raise(s: Game) {
    const resultOfLift = liftNet(s)
    if (!resultOfLift) return
    resultOfLift.haul.forEach(({ g }) => score(g))
    result.market += resultOfLift.coins
  }
  const usingNet = random(choices) < policy.net
  if (usingNet) deployNet(s)
  while (s.time < end) {
    if (netCount(s) === 9) {
      raise(s)
      deployNet(s)
    }
    s.gear.bait = baits[Math.floor(random(choices) * baits.length)]
    aim(s, { x: 2 + 5 * random(choices), y: 7 + 7 * random(choices) })
    if (!cast(s)) break
    const plan = s.plan!
    s.time += 1 + plan.wait + plan.nibble + (plan.fake ? 1.2 + plan.nibble : 0)
    if (s.time >= end) {
      s.phase = 'WAIT'
      break
    }
    s.phase = 'BITE'
    s.timer = 0
    if (random(choices) < policy.miss) {
      s.time += plan.window
      s.timer = plan.window
      tick(s)
    } else {
      const reaction = 0.18 + 0.62 * random(choices)
      for (let i = 0; i < reaction * 60 && s.phase === 'BITE'; i++) tick(s)
      hook(s)
      let pull = true
      for (let i = 0; s.time < end && ['FIGHT', 'SNAGGED'].includes(s.phase); i++) {
        if (i % 7 === 0) {
          if (s.rig.tension >= policy.press || String(s.phase) === 'SNAGGED') pull = false
          else if (s.rig.tension < 0.39) pull = true
        }
        tick(s, pull)
        if (i > 7200) cancel(s, true)
      }
      if (String(s.phase) === 'CAUGHT') {
        if (s.time <= end) {
          score(plan.catch.g)
          result.market += value(plan.catch)
        }
        settle(s, 'release', plan.catch.id)
      }
    }
    s.time += policy.turn + policy.idle * random(choices)
  }
  if (usingNet) {
    s.time = end
    raise(s)
  }
  return result
}

const rivalMix: Record<string, readonly number[]> = {
  loc_01: [0.25, 0.25, 0.2],
  loc_02: [0.15, 0.25, 0.25],
  loc_03: [0.15, 0.2, 0.15],
  loc_04: [0.1, 0.1, 0.15],
  loc_05: [0.1, 0.2, 0.15],
}

export function prepareBots(s: Game, level: Level, place: string, seed: number) {
  const lake = lakes.find((l) => l.id === place)!
  const rng = { seed }
  const roster = botNames.map((_, id) => id)
  for (let i = roster.length - 1; i > 0; i--) {
    const j = Math.floor(random(rng) * (i + 1))
    ;[roster[i], roster[j]] = [roster[j], roster[i]]
  }
  return roster.map((id, i) => {
    const experienced = random(rng) < rivalMix[place][level] || i === 0
    const style = experienced ? tournamentStyles.rival : tournamentStyles.ordinary
    const castSeed = Math.floor(random(rng) * 4294967296)
    return { id, fish: fishRound(castSeed, lake, levels[level], style, s.time, s.conditions).events }
  })
}
