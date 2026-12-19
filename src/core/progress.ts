import { pearls } from '../data/pearls'
import { eco, lakes, species, canSell, fish } from '../data/catalog'
import { random, pick, type Game, type Catch } from './model'
import { questSpots } from './bites'

export function travel(s: Game, id: string) {
  const lake = lakes.find((x) => x.id === id)
  if (!lake || s.phase !== 'AIM' || (id !== s.journal.place && s.shore.net.setAt !== null)) return false
  const p = s.journal
  if (!p.open.includes(id)) {
    const cost = lake.unlockStars * 100
    if (s.starCents < cost) return false
    s.starCents -= cost
    p.open.push(id)
  }
  p.place = id
  return true
}
function replaceQuest(s: Game, index: number) {
  const p = s.journal
  const choices = fish.filter(
    (f) =>
      f.minWeightKg < 0.2 &&
      canSell(f.id) &&
      !p.tasks.some((t) => t.fish === f.id) &&
      (questSpots(s, f.id)[0]?.share ?? 0) >= 0.09,
  )
  if (choices.length)
    p.tasks[index] = { fish: choices[Math.floor(random(p) * choices.length)].id, count: 0 }
  else p.tasks[index].count = 0
}
export function registerCatch(s: Game, c: Catch, now = Date.now()) {
  const p = s.journal
  if (c.id <= p.last) return
  p.last = c.id
  p.reward = ''
  if (c.pearl && pearls[p.place]?.fish === c.fish && !p.pearls[p.place])
    p.pearls[p.place] = {
      ...c,
      place: p.place,
      date: now,
      seconds: Math.round(s.rig.elapsed),
      gear: { ...s.gear },
    }
  const index = p.tasks.findIndex((t) => t.fish === c.fish)
  if (index < 0 || ++p.tasks[index].count < eco.quest.target) return
  const pool = eco.quest.rewards,
    r =
      pool[
        pick(
          p,
          pool.map((x) => x.p),
        )
      ]
  const amount = r.min + Math.floor(random(p) * (r.max - r.min + 1))
  const currency = r.currency === 'coins' ? 'coins' : 'starCents'
  s[currency] += amount
  p.completed++
  p.reward =
    species(c.fish).name +
    ' · +' +
    (currency === 'coins' ? amount + ' монет' : (amount / 100).toFixed(2) + ' ★')
  replaceQuest(s, index)
}
export const wheelWindowMs = eco.wheel.windowHours * 3600000
export const wheelAngle = (prize: number) =>
  prize < 0 ? 0 : (prize + 0.5) * (360 / eco.wheel.rewards.length)
export function left(s: Game, now = Date.now()) {
  const p = s.journal
  return eco.wheel.spinsPerWindow - (now >= p.wheelResetAt ? 0 : p.spins)
}
export function spin(s: Game, now = Date.now()) {
  const p = s.journal
  if (!left(s, now) || s.phase !== 'AIM') return false
  if (now >= p.wheelResetAt) {
    p.wheelResetAt = now + wheelWindowMs
    p.spins = 0
  }
  p.spins++
  const rewards = eco.wheel.rewards
  p.prize = pick(
    p,
    rewards.map((x) => x.p),
  )
  const { type, amount } = rewards[p.prize]
  if (type === 'coins' || type === 'starCents') s[type] += amount
  else if (type === 'repairKit') p.kits += amount
  else if (type === 'coupon10pctCap100') p.coupons += amount
  else if (type === 'baitPack') {
    for (const [id, stock] of Object.entries(eco.wheel.baitPack)) s.stock[id] += stock * amount
  }
  return true
}
