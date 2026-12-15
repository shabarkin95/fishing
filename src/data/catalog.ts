import raw from '../../data/fish.json'
import loc from '../../data/locations.json'
import equipment from '../../data/equipment.json'
import baits from '../../data/baits.json'
import affinity from '../../data/bait_affinity.json'
import eco from '../../data/economy.json'
export { eco }
export const pond = loc.find((l) => l.id === 'loc_01')!
export const fish = raw.filter((f) => pond.speciesIds.includes(f.id))
export const species = (id: string) => fish.find((f) => f.id === id)!
export const kinds = ['rod', 'reel', 'line', 'float', 'bait'] as const
export type Kind = (typeof kinds)[number]
export const labels = {
  rod: 'Удочки',
  reel: 'Катушки',
  line: 'Леска',
  float: 'Поплавки',
  bait: 'Наживки',
  repair: 'Ремонт',
}
export const items = [
  ...equipment
    .filter((x) => /_0[12]$/.test(x.id))
    .map((x) => ({
      ...x,
      castM: x.castM ? (x.id.endsWith('_01') ? 32 : 36) : undefined,
      qty: 1,
      type: x.type as Kind,
    })),
  ...baits
    .filter((x) => ['bait_01', 'bait_03', 'bait_06', 'bait_23'].includes(x.id))
    .map((x) => ({
      id: x.id,
      type: 'bait' as Kind,
      name: x.name,
      qty: x.packQty,
      priceCoins: x.packPrice,
      starter: false,
      nominalKg: null,
      castM: undefined,
      sensitivity: undefined,
      reelSpeedMps: undefined,
    })),
  {
    id: 'free',
    name: 'Крошка',
    type: 'bait' as Kind,
    priceCoins: 0,
    qty: 1,
    starter: true,
    nominalKg: null,
    castM: undefined,
    sensitivity: undefined,
    reelSpeedMps: undefined,
  },
]
export const item = (id: string) => items.find((q) => q.id === id)!
export const strengths = Object.fromEntries(
  fish.map((f) => [
    f.id,
    Object.fromEntries(affinity.filter((a) => a.fishId === f.id).map((a) => [a.baitId, a.affinity])),
  ]),
)
export const rarities = ['Обычная', 'Редкая', 'Эпическая', 'Легендарная']
export const lengths: Record<string, number[]> = {
  fish_001: [10, 20],
  fish_002: [11, 21],
  fish_004: [11, 29],
  fish_006: [13, 49],
  fish_010: [14, 50],
  fish_012: [14, 57],
  fish_013: [22, 70],
  fish_021: [31, 145],
}
export const canSell = (id: string) =>
  ['pending_review', 'allowed'].includes(species(id).restrictedPolicy)
