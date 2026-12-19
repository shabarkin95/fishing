import { eco, item, items, species, canSell, type Kind } from '../data/catalog'
import { rig, type Game, type Catch } from './model'
export const value = (c: Catch) => {
  const f = species(c.fish)
  return Math.round(
    (f.basePrice + f.weightPrice * (c.g / 1000) ** eco.weightExponent) *
      eco.rarityMultipliers[c.rarity],
  )
}
export function log(s: Game, id: string) {
  s.ledger.push(id)
  if (s.ledger.length > 128) s.ledger.shift()
}
export function settle(s: Game, choice: 'coins' | 'starCents' | 'release', id: number) {
  const c = s.plan?.catch
  if (s.phase !== 'CAUGHT' || !c || c.id !== id || s.ledger.includes('done/' + id)) return false
  if (choice !== 'release') {
    if (!canSell(c.fish)) return false
    s[choice] += value(c)
    s.stats[choice] += value(c)
  }
  log(s, 'done/' + id)
  s.plan = null
  s.rig = rig()
  s.timer = 0
  s.phase = 'AIM'
  s.message = choice === 'release' ? 'Рыба отпущена' : 'Улов продан'
  return true
}
export function priceFor(s: Game, id: string) {
  const i = item(id)
  return (
    i.priceCoins -
    (s.journal.coupons && i.type !== 'bait' ? Math.min(100, Math.floor(i.priceCoins / 10)) : 0)
  )
}
export function buy(s: Game, id: string) {
  const i = item(id)
  if (
    !i ||
    s.phase !== 'AIM' ||
    !i.priceCoins ||
    s.coins < priceFor(s, id) ||
    (!['bait', 'line'].includes(i.type) && s.stock[id])
  )
    return false
  const cost = priceFor(s, id)
  if (cost < i.priceCoins) s.journal.coupons--
  s.coins -= cost
  s.stock[id] += i.qty
  log(s, 'buy/' + id)
  return true
}
export function equip(s: Game, id: string) {
  if (s.phase !== 'AIM' || !s.stock[id] || s.health[id] === 0) return false
  s.gear[item(id).type] = id
  s.message = ''
  return true
}
function repairQuote(s: Game, id: string) {
  const fullPrice = Math.min(
    eco.repairMax,
    Math.max(eco.repairMin, item(id).priceCoins * eco.repairFraction),
  )
  const wear = 1 - s.health[id]
  const price = wear > 0 ? Math.max(1, Math.ceil(fullPrice * wear - 1e-8)) : 0
  const kit = s.journal.kits > 0 && (price >= eco.repairMin || price > s.coins)
  return { price: kit ? 0 : price, kit }
}
export const repairCost = (s: Game, id: string) => repairQuote(s, id).price
export function repair(s: Game, id: string) {
  if (s.phase !== 'AIM' || !s.stock[id] || !(s.health[id] < 1)) return false
  const { price, kit } = repairQuote(s, id)
  if (price > s.coins) return false
  if (kit) s.journal.kits--
  s.coins -= price
  s.health[id] = 1
  log(s, 'repair/' + id)
  return true
}
export function rescue(s: Game) {
  for (const type of ['rod', 'reel', 'line', 'bait'] as Kind[]) {
    const id = s.gear[type]
    if (s.stock[id] && s.health[id] !== 0) continue
    let next = items.find((i) => i.type === type && s.stock[i.id] && s.health[i.id] !== 0)
    if (!next) {
      if (type === 'reel') continue
      next = items.find((i) => i.type === type && i.starter)!
      s.stock[next.id] = 1
      if (next.id in s.health) s.health[next.id] = 0.2
    }
    s.gear[type] = next.id
  }
}

export const packPrice = 25
export const packSize = 20
export const drawsPerStick = 5
export const canSmoke = (s: Game) => s.phase === 'AIM' || s.phase === 'WAIT'
export function buyPack(s: Game) {
  if (!canSmoke(s) || s.coins < packPrice) return false
  s.coins -= packPrice
  s.cigarettes += packSize
  log(s, 'buy/cigarettes')
  return true
}
export function consumePuff(s: Game) {
  if (!canSmoke(s)) return false
  if (!s.puffs) {
    if (!s.cigarettes) return false
    s.cigarettes--
    s.puffs = drawsPerStick
  }
  s.puffs--
  return true
}
