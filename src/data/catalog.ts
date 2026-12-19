import raw from '../../data/fish.json'
import loc from '../../data/locations.json'
import equipment from '../../data/equipment.json'
import baits from '../../data/baits.json'
import affinity from '../../data/bait_affinity.json'
import eco from '../../data/economy.json'
export { eco }
export const pond = loc.find((l) => l.id === 'loc_01')!
const lengthIds = new Set(
  [
    1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 60, 61, 64, 66, 69, 70, 71,
  ].map((n) => 'fish_' + String(n).padStart(3, '0')),
)
export const scenery: Record<string, string> = {
  loc_01: 'shore',
  loc_02: 'forest',
  loc_03: 'oka',
  loc_04: 'seliger',
  loc_05: 'don',
}
export const lakes = loc
  .slice(0, 5)
  .map((l) => ({ ...l, speciesIds: l.speciesIds.filter((id) => lengthIds.has(id)) }))
export const fish = raw.filter((f) => lakes.some((l) => l.speciesIds.includes(f.id)))
export const lakeName = (id: string) => lakes.find((l) => l.id === id)!.name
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
    .filter((x) => /_0[1234]$/.test(x.id))
    .map((x) => ({
      ...x,
      castM: x.castM
        ? x.id.endsWith('_01')
          ? 32
          : x.id.endsWith('_02')
            ? 36
            : x.id.endsWith('_03')
              ? 38
              : 40
        : undefined,
      qty: 1,
      type: x.type as Kind,
    })),
  ...baits
    .filter((x) =>
      [
        'bait_01',
        'bait_03',
        'bait_06',
        'bait_23',
        'bait_02',
        'bait_05',
        'bait_08',
        'bait_09',
        'bait_10',
      ].includes(x.id),
    )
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
export const baitAffinity = (fishId: string, baitId: string) =>
  strengths[fishId][baitId === 'free' ? 'bait_01' : baitId] ?? 0
export const rankedBaits = (fishId: string) =>
  items
    .filter((i) => i.type === 'bait' && i.id !== 'free' && baitAffinity(fishId, i.id) > 0)
    .sort((a, b) => baitAffinity(fishId, b.id) - baitAffinity(fishId, a.id))
export const rarities = ['Обычная', 'Редкая', 'Эпическая', 'Легендарная']
export const lengths: Record<string, number[]> = {
  fish_003: [9, 25],
  fish_007: [12, 47],
  fish_011: [14, 55],
  fish_064: [12, 35],
  fish_008: [12, 36],
  fish_009: [10, 30],
  fish_014: [20, 80],
  fish_015: [18, 75],
  fish_016: [20, 80],
  fish_017: [18, 58],
  fish_018: [26, 100],
  fish_019: [23, 115],
  fish_020: [29, 125],
  fish_060: [9, 25],
  fish_061: [8, 22],
  fish_066: [6, 11],
  fish_069: [15, 55],
  fish_070: [17, 48],
  fish_071: [16, 42],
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
