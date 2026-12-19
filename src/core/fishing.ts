import { biteActivity, clock } from './conditions'
import { pearls } from '../data/pearls'
import { clamp, distance, dt, pick, random, rig, water, type Game, type Point } from './model'
import { eco, item, items, fish, baitAffinity, lengths } from '../data/catalog'
import { registerCatch } from './progress'
import { log, rescue } from './economy'
import { fight, takeBait } from './physics'
import { tournamentCatch } from './tournament'
import { weights } from './bites'
export { weights } from './bites'

export const emptyWait = 10
export const range = (s: Game) => Math.min(item(s.gear.rod).castM!, item(s.gear.reel).castM!)
export const valid = (s: Game, p: Point) => water(p) && p.y >= 1.6 && distance(p) <= range(s)
export function aim(s: Game, p: Point) {
  if (s.phase !== 'AIM' || !valid(s, p)) return false
  s.rig = { ...rig(), ...p }
  s.message = ''
  return true
}
// The percentile is uniform within the species' available weight range.
// Centering its square keeps the average probabilities in economy.json.
export function rarityOdds(percentile: number) {
  const shift = clamp(percentile) ** 2 - 1 / 3
  const [common, rare, epic, legendary] = eco.rarityProbabilities
  return [
    common - 0.24 * shift,
    rare + 0.105 * shift,
    epic + 0.1275 * shift,
    legendary + 0.0075 * shift,
  ]
}
export function pearlChance(s: Game) {
  const trophy = pearls[s.journal.place]
  if (!trophy || !baitAffinity(trophy.fish, s.gear.bait)) return 0
  return Math.min(0.012, trophy.chance * biteActivity(trophy.fish, clock(s).index))
}
export function plan(s: Game) {
  const w = weights(s),
    sum = w.reduce((x, y) => x + y),
    ordinary = fish[pick(s, sum ? w : weights(s, 'free'))],
    trophy = pearls[s.journal.place],
    pearl = random({ seed: s.seed ^ 0x31a25a7f }) < pearlChance(s),
    f = pearl ? fish.find(({ id }) => id === trophy.fish)! : ordinary,
    band = pick(s, eco.weightBandProbabilities)
  const bounds = [0, 0.35, 0.65, 0.88, 1],
    within = random(s),
    t = bounds[band] + (bounds[band + 1] - bounds[band]) * within ** 2,
    bands = eco.weightBandProbabilities,
    percentile = bands.slice(0, band).reduce((sum, p) => sum + p, 0) + bands[band] * within
  let kg = f.minWeightKg + (f.maxWeightKg - f.minWeightKg) * t
  if (f.id === 'fish_021' && s.gear.bait !== 'bait_23') kg = 0.3 + 1.2 * t
  const g = pearl ? trophy.g : Math.round(kg * 1000),
    [a, b] = lengths[f.id]
  const cm = Math.round(
    a +
      ((b - a) * (Math.cbrt(g / 1000) - Math.cbrt(f.minWeightKg))) /
        (Math.cbrt(f.maxWeightKg) - Math.cbrt(f.minWeightKg)),
  )
  const scenario =
    eco.biteScenarios[
      pick(
        s,
        eco.biteScenarios.map((b) => b.p),
      )
    ]
  const timing = scenario.minSec ?? 12
  const wait = clamp(
    (timing + random(s) * ((scenario.maxSec ?? timing) - timing)) *
      clamp(64 / (sum || 40), 0.65, 1.4) *
      0.65,
    3,
    8.5,
  )
  const quick = f.behavior === 'bursts',
    silent = quick && random(s) < 0.38
  return {
    catch: {
      fish: f.id,
      ...(pearl ? { pearl: true as const } : {}),
      id: s.stats.casts,
      g,
      cm,
      // Keep the bite timing and fight RNG unchanged for the same cast.
      rarity: pick({ seed: s.seed ^ 0x4d83ab39 }, rarityOdds(percentile)),
    },
    wait,
    window:
      (silent
        ? 0.7 + random(s) * 0.8
        : quick
          ? 0.8 + random(s)
          : f.behavior === 'cautious'
            ? 2 + random(s) * 1.5
            : 1.5 + random(s)) * (s.settings.assist ? 1.5 : 1),
    nibble: silent ? 0 : 0.9 + random(s) * 0.85,
    fake: !silent && random(s) < 0.16,
  }
}
export function cast(s: Game) {
  if (s.phase !== 'AIM' || s.health[s.gear.reel] === 0 || !valid(s, s.rig) || !s.stock[s.gear.bait])
    return false
  s.stats.casts++
  s.rig = { ...rig(), x: s.rig.x, y: s.rig.y }
  s.plan = plan(s)
  s.phase = 'CASTING'
  s.timer = 0
  s.message = ''
  return true
}
function finish(
  s: Game,
  outcome: 'caught' | 'line' | 'rod' | 'reel' | 'lost' | 'cancel' | 'miss' | 'empty',
) {
  const c = s.plan!.catch,
    id = s.gear.bait
  const emergencyLine =
    outcome === 'line' &&
    s.stock[s.gear.line] === 1 &&
    !items.some((i) => i.type === 'line' && i.id !== s.gear.line && s.stock[i.id])
  if (
    id !== 'free' &&
    random(s) < (outcome === 'cancel' ? 0.05 : outcome === 'miss' ? 0.35 : outcome === 'empty' ? 0 : 1)
  )
    s.stock[id]--
  log(s, 'catch/' + c.id)
  if (outcome === 'line') s.stock[s.gear.line]--
  if (outcome === 'rod') s.health[s.gear.rod] = 0
  if (outcome === 'reel') s.health[s.gear.reel] = 0
  if (outcome === 'rod' || outcome === 'line' || outcome === 'reel') s.stats.breaks++
  if (outcome === 'caught') {
    registerCatch(s, c)
    tournamentCatch(s, c.g)
  }
  rescue(s)
  if (outcome === 'caught') {
    s.stats.caught++
    s.stats.g += c.g
    const prev = s.records[c.fish]
    s.record = !prev || prev.g < c.g
    s.records[c.fish] = {
      ...(s.record ? { ...c, place: s.journal.place } : prev),
      count: (prev?.count || 0) + 1,
    }
    s.phase = 'CAUGHT'
    return
  }
  if (!['cancel', 'empty'].includes(outcome)) s.stats.lost++
  s.message = {
    line: emergencyLine
      ? 'Рыба сорвалась · Обрыв лески. Поставлена аварийная'
      : 'Рыба сорвалась · Обрыв лески. Поставлена запасная',
    rod: 'Удочка сломалась · Снасть заменена',
    reel:
      s.health[s.gear.reel] === 0
        ? 'Рыба сорвалась · Катушка сломалась. Нужен ремонт'
        : 'Рыба сорвалась · Катушка сломалась и заменена',
    lost: 'Рыба сорвалась',
    cancel: 'Снасть смотана',
    miss: 'Рыба ушла',
    empty: 'Тихо… Попробуйте другую точку',
  }[outcome]
  s.plan = null
  s.phase = 'AIM'
  s.rig = rig()
  s.timer = 0
}
export function cancel(s: Game, confirm = false) {
  if (['NIBBLE', 'WAIT', 'BITE'].includes(s.phase)) finish(s, s.phase === 'WAIT' ? 'cancel' : 'miss')
  else if (confirm && ['FIGHT', 'SNAGGED'].includes(s.phase)) finish(s, 'lost')
}
export function hook(s: Game) {
  if (s.phase === 'BITE') {
    s.phase = 'FIGHT'
    s.stats.hooks++
    s.rig.line = distance(s.rig) - 0.32
    s.rig.tension = 0.16
    s.rig.z = 0.25
    s.timer = 0
  } else if (['WAIT', 'NIBBLE'].includes(s.phase)) finish(s, 'miss')
}
export function tick(s: Game, pull = false) {
  if (s.phase === 'CAUGHT') return
  s.time += dt
  s.timer += dt
  const p = s.plan
  if (!p) return
  const go = (phase: Game['phase']) => {
    s.phase = phase
    s.timer = 0
  }
  switch (s.phase) {
    case 'CASTING':
      if (s.timer >= 1) go('WAIT')
      break
    case 'WAIT':
      if (p.wait < 0) {
        if (s.timer >= emptyWait) {
          if (!s.stock[s.gear.bait]) finish(s, 'empty')
          else go(p.nibble ? 'NIBBLE' : 'BITE')
        }
      } else if (s.timer >= p.wait) go(p.nibble ? 'NIBBLE' : 'BITE')
      break
    case 'NIBBLE':
      if (s.timer >= p.nibble) {
        if (p.fake) {
          p.fake = false
          p.wait = 0.6 + random(s) * 1.2
          go('WAIT')
        } else go('BITE')
      }
      break
    case 'BITE':
      takeBait(s)
      if (s.timer >= p.window) finish(s, 'miss')
      break
    case 'FIGHT':
    case 'SNAGGED': {
      const result = fight(s, pull)
      if (result) finish(s, result)
      break
    }
  }
}
