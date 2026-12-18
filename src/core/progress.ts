import { pearls } from '../data/pearls'
import { eco, lakes, species, strengths, fish } from '../data/catalog'
import { random, pick, type Game, type Catch } from './model'

export function travel(s: Game, id: string) {
  const lake = lakes.find((x) => x.id === id)
  if (!lake || s.phase !== 'AIM') return false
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
      p.open.some((id) => lakes.find((x) => x.id === id)!.speciesIds.includes(f.id)) &&
      f.minWeightKg < 0.2 &&
      strengths[f.id].bait_01 > 0 &&
      !p.tasks.some((t) => t.fish === f.id),
  )
  if (choices.length)
    p.tasks[index] = { fish: choices[Math.floor(random(p) * choices.length)].id, count: 0 }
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
export const utcDay = (now = Date.now()) => Math.floor(now / 86400000)
export function left(s: Game, now = Date.now()) {
  const p = s.journal
  return eco.wheel.spinsPerUtcDay - (utcDay(now) > p.day ? 0 : p.spins)
}
export function spin(s: Game, now = Date.now()) {
  const p = s.journal
  if (!left(s, now) || s.phase !== 'AIM') return false
  if (utcDay(now) > p.day) {
    p.day = utcDay(now)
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
  else if (type === 'repairKit') p.kits++
  else p.coupons++
  return true
}
