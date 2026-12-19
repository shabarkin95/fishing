import { aim, cancel, cast, hook, tick } from '../src/core/fishing'
import { settle, value } from '../src/core/economy'
import { deployNet, liftNet, netCount } from '../src/core/shore'
import { initial, random, type Game } from '../src/core/model'
import { eco, lakes } from '../src/data/catalog'

const duration = (eco.dayLengthSec * 3) / 24
const tiers = [
  { title: 'Любительский', fee: 45, split: [50, 30, 20], fish: 5, grams: 1200, gear: 1 },
  { title: 'Профессиональный', fee: 90, split: [52, 30, 18], fish: 7, grams: 1800, gear: 2 },
  { title: 'Экспертный', fee: 170, split: [55, 30, 15], fish: 9, grams: 2500, gear: 3 },
]
type Tier = (typeof tiers)[number]
type Lake = (typeof lakes)[number]
type Result = { grams: number; count: number; biggest: number; market: number }
const styles = {
  player: { turn: 3.2, idle: 5, miss: 0.086, press: 0.82, net: 1 },
  rival: { turn: 3.6, idle: 7.5, miss: 0.1, press: 0.82, net: 1 },
  ordinary: { turn: 7.3, idle: 22, miss: 0.24, press: 0.87, net: 0.58 },
  rodOnly: { turn: 3.2, idle: 5, miss: 0.086, press: 0.82, net: 0 },
}

function fishRound(seed: number, lake: Lake, tier: Tier, policy: (typeof styles)[keyof typeof styles]) {
  const s = initial(seed)
  const choices = { seed: (seed ^ 0x7d13bd93) >>> 0 }
  s.journal.place = lake.id
  s.journal.open = lakes.map(({ id }) => id)
  s.conditions.sky = 'clear'
  const grade = tier.gear === 3 && lake.id === 'loc_05' ? 4 : tier.gear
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
  const result: Result = { grams: 0, count: 0, biggest: 0, market: 0 }
  function score(g: number) {
    result.grams += g
    result.count++
    result.biggest = Math.max(result.biggest, g)
  }
  function raise(s: Game) {
    const resultOfLift = liftNet(s)
    if (!resultOfLift) return
    resultOfLift.haul.forEach(({ g }) => score(g))
    result.market += resultOfLift.coins
  }
  const usingNet = random(choices) < policy.net
  if (usingNet) deployNet(s)
  while (s.time < duration) {
    if (netCount(s) === 9) {
      raise(s)
      deployNet(s)
    }
    s.gear.bait = baits[Math.floor(random(choices) * baits.length)]
    aim(s, { x: 2 + 5 * random(choices), y: 7 + 7 * random(choices) })
    if (!cast(s)) break
    const plan = s.plan!
    s.time += 1 + plan.wait + plan.nibble + (plan.fake ? 1.2 + plan.nibble : 0)
    if (s.time >= duration) {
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
      for (let i = 0; s.time < duration && ['FIGHT', 'SNAGGED'].includes(s.phase); i++) {
        if (i % 7 === 0) {
          if (s.rig.tension >= policy.press || String(s.phase) === 'SNAGGED') pull = false
          else if (s.rig.tension < 0.39) pull = true
        }
        tick(s, pull)
        if (i > 7200) cancel(s, true)
      }
      if (String(s.phase) === 'CAUGHT') {
        if (s.time <= duration) {
          score(plan.catch.g)
          result.market += value(plan.catch)
        }
        settle(s, 'release', plan.catch.id)
      }
    }
    s.time += policy.turn + policy.idle * random(choices)
  }
  if (usingNet) {
    s.time = duration
    raise(s)
  }
  return result
}

const seedFor = (index: number, lane: number) =>
  (Math.imul(index + 1, 0x726ab3a5) + Math.imul(lane + 1, 0x683c2357)) >>> 0
const poolSize = Number(process.argv[2] ?? 240)
const draws = 5000

function metrics(
  me: Result[],
  rivals: Result[],
  ordinary: Result[],
  mix: number,
  tier: Tier,
  seed: number,
) {
  const randomState = { seed }
  const places = [0, 0, 0]
  let gross = 0
  let qualified = 0
  const eligible = (r: Result) => r.grams >= tier.grams && r.count >= tier.fish
  for (let i = 0; i < draws; i++) {
    const sample = (pool: Result[]) => pool[Math.floor(random(randomState) * pool.length)]
    const player = sample(me)
    const opponents = Array.from({ length: 9 }, (_, slot) => {
      const isRival = random(randomState) < mix || slot === 0
      return sample(isRival ? rivals : ordinary)
    })
    if (!eligible(player)) continue
    qualified++
    const better = opponents.filter(
      (other) =>
        eligible(other) &&
        (other.grams > player.grams ||
          (other.grams === player.grams &&
            (other.count > player.count ||
              (other.count === player.count && other.biggest > player.biggest)))),
    ).length
    if (better >= 3) continue
    places[better]++
    gross += Math.floor((10 * tier.fee * tier.split[better]) / 100)
  }
  const podium = places.reduce((a, b) => a + b, 0) / draws
  return {
    podium,
    places: places.map((n) => n / draws),
    qualified: qualified / draws,
    netCoins: gross / draws - tier.fee,
  }
}

for (const [t, tier] of tiers.entries()) {
  for (const [l, lake] of lakes.entries()) {
    const [players, rivals, ordinary] = Object.values(styles)
      .slice(0, 3)
      .map((style, lane) =>
        Array.from({ length: poolSize * 2 }, (_, index) =>
          fishRound(seedFor(index, t * 20 + l * 4 + lane), lake, tier, style),
        ),
      )
    const rodOnly = Array.from({ length: poolSize }, (_, index) =>
      fishRound(seedFor(index, t * 20 + l * 4 + 3), lake, tier, styles.rodOnly),
    )
    const [trainingPlayer, trainingRivals, trainingOrdinary] = [players, rivals, ordinary].map((pool) =>
      pool.slice(0, poolSize),
    )
    const [testPlayer, testRivals, testOrdinary] = [players, rivals, ordinary].map((pool) =>
      pool.slice(poolSize),
    )
    let selected = 0
    let error = Infinity
    for (let i = 0; i <= 20; i++) {
      const mix = i / 20
      const train = metrics(trainingPlayer, trainingRivals, trainingOrdinary, mix, tier, seedFor(t, l))
      if (Math.abs(train.podium - 0.7) < error) {
        error = Math.abs(train.podium - 0.7)
        selected = mix
      }
    }
    const normal = metrics(testPlayer, testRivals, testOrdinary, selected, tier, seedFor(l, t + 6))
    const noNet = metrics(rodOnly, testRivals, testOrdinary, selected, tier, seedFor(t, l + 11))
    const avg = (values: Result[], key: keyof Result) =>
      values.reduce((n, value) => n + value[key], 0) / values.length
    const sparse = metrics(
      [{ grams: 25000, count: 2, biggest: 12000, market: 0 }],
      testRivals,
      testOrdinary,
      selected,
      tier,
      23,
    )
    if (sparse.podium !== 0) throw Error('Two fish reached the podium')
    console.log(
      JSON.stringify(
        {
          level: tier.title,
          lake: lake.name,
          rivalMix: selected,
          ...normal,
          rodOnlyPodium: noNet.podium,
          averageFish: avg(testPlayer, 'count'),
          averageKg: avg(testPlayer, 'grams') / 1000,
          market: avg(testPlayer, 'market'),
        },
        (_, value) => (typeof value === 'number' ? +value.toFixed(3) : value),
      ),
    )
  }
}
