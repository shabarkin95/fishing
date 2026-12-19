import { canSell, fish, lakes } from '../data/catalog'
import { log } from './economy'
import { tournamentCatch } from './tournament'
import { clamp, random, type Game } from './model'

export const netLife = 7200
export const netCapacity = 9
const netFullRepair = 16

function soak(s: Game) {
  const { net } = s.shore
  return net.setAt === null ? 0 : Math.min(netLife - net.used, Math.max(0, s.time - net.setAt))
}

export const netHealth = (s: Game) => Math.max(0, 1 - (s.shore.net.used + soak(s)) / netLife)
export const netRepairCost = (s: Game) => Math.ceil((netFullRepair * s.shore.net.used) / netLife)

const netArrival = (index: number, rolls: { seed: number }) => (index + 1) * 19 - 4 + random(rolls) * 13

export function netCount(s: Game) {
  const elapsed = soak(s)
  const rolls = { seed: s.shore.net.seed }
  let count = 0
  while (count < netCapacity && elapsed >= netArrival(count, rolls)) count++
  return count
}

export function netBuoyDepths(s: Game) {
  const elapsed = soak(s)
  const rolls = { seed: s.shore.net.seed }
  const depths: number[] = []
  for (let i = 0; i < netCapacity; i++) {
    const arrival = netArrival(i, rolls)
    if (i % 3 === 2) depths.push(clamp((elapsed - arrival) / 0.62))
  }
  return depths
}

export function deployNet(s: Game) {
  const { net } = s.shore
  if (s.phase !== 'AIM' && s.phase !== 'WAIT') return false
  if (net.setAt !== null || netHealth(s) <= 0) return false
  random(net)
  net.setAt = s.time
  return true
}

const candidates = Object.fromEntries(
  lakes.map((lake) => [
    lake.id,
    fish.filter((f) => lake.speciesIds.includes(f.id) && canSell(f.id) && f.minWeightKg <= 0.22),
  ]),
)

export function liftNet(s: Game) {
  const { net } = s.shore
  if (net.setAt === null || s.phase === 'CAUGHT') return null
  const local = candidates[s.journal.place]
  const rolls = { seed: (net.seed ^ 0x1337d1e5) >>> 0 }
  const haul = Array.from({ length: netCount(s) }, () => {
    const f = local[Math.floor(random(rolls) * local.length)]
    const medium = f.maxWeightKg > 0.23 && random(rolls) < 0.12
    const lower = medium ? 0.23 : f.minWeightKg
    const upper = Math.min(f.maxWeightKg, medium ? 0.45 : 0.22)
    const g = Math.round((lower + (upper - lower) * random(rolls)) * 1000)
    const rarity = random(rolls) < 0.12 ? 1 : 0
    return { fish: f.id, g, rarity, coins: 1 + Number(medium) + rarity }
  })
  net.used += soak(s)
  net.setAt = null
  const coins = haul.reduce((sum, f) => sum + f.coins, haul.length === netCapacity ? 5 : 0)
  s.coins += coins
  s.stats.coins += coins
  for (const fish of haul) tournamentCatch(s, fish.g)
  log(s, 'net/lift/' + haul.length)
  return { haul, coins }
}

export function repairNet(s: Game) {
  if (s.phase !== 'AIM' || s.shore.net.setAt !== null) return false
  const cost = netRepairCost(s)
  if (cost === 0 || s.coins < cost) return false
  s.coins -= cost
  s.shore.net.used = 0
  log(s, 'net/repair')
  return true
}

const flightSeconds = 9
export const flyReward = 20
function scheduleFly(s: Game) {
  s.shore.fly.next = s.time + 120 + 180 * random(s.shore.fly)
}

export function advanceFly(s: Game) {
  if (s.time >= s.shore.fly.next + flightSeconds) scheduleFly(s)
}

export const flyIsActive = (s: Game) =>
  s.time >= s.shore.fly.next && s.time < s.shore.fly.next + flightSeconds

export function strikeFly(s: Game) {
  if (!flyIsActive(s) || s.phase === 'CAUGHT') return false
  s.starCents += flyReward
  s.stats.starCents += flyReward
  scheduleFly(s)
  log(s, 'fly/hit')
  return true
}

export function flyPosition(s: Game) {
  if (!flyIsActive(s)) return null
  const elapsed = s.time - s.shore.fly.next
  const rng = { seed: s.shore.fly.seed }
  const direction = random(rng) < 0.5 ? 1 : -1
  const [a, b, c] = [0.25, 0.52, 0.76].map((x, i) => ({
    x: direction > 0 ? x + random(rng) * 0.07 : 1 - x - random(rng) * 0.07,
    y: 0.27 + (i % 2) * 0.17 + random(rng) * 0.15,
  }))
  const route = [a, b, c]
  const leg = Math.min(2, Math.floor(elapsed / 3))
  const at = elapsed % 3
  let from = route[leg - 1] ?? { x: direction > 0 ? -0.05 : 1.05, y: a.y + 0.13 }
  let to = route[leg]
  let u = clamp(at / 0.85)
  if (leg === 2 && at >= 2.25) {
    from = c
    to = { x: direction > 0 ? 1.07 : -0.07, y: c.y - 0.19 }
    u = (at - 2.25) / 0.75
  }
  const t = u * u * (3 - 2 * u)
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t + (s.settings.reduce ? 0 : 0.006 * Math.sin(elapsed * 9)),
    direction: Math.sign(to.x - from.x) || direction,
  }
}
