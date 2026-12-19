import { random } from '../src/core/model'
import { lakes } from '../src/data/catalog'
import { compareScores, eligible, levels as tiers, type Score, type Tier } from '../src/core/tournament'
import { fishRound, tournamentStyles as styles } from '../src/core/tournament-bots'

type Result = Score & { market: number }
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
  for (let i = 0; i < draws; i++) {
    const sample = (pool: Result[]) => pool[Math.floor(random(randomState) * pool.length)]
    const player = sample(me)
    const opponents = Array.from({ length: 9 }, (_, slot) => {
      const isRival = random(randomState) < mix || slot === 0
      return sample(isRival ? rivals : ordinary)
    })
    if (!eligible(player, tier)) continue
    qualified++
    const better = opponents.filter(
      (other) => eligible(other, tier) && compareScores(other, player) < 0,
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
