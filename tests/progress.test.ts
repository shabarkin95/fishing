import { it, expect, vi } from 'vitest'
import { initial } from '../src/core/model'
import { left, registerCatch, spin, travel, wheelWindowMs } from '../src/core/progress'
import { validate } from '../src/storage/profile'
import { weights, plan, cast, hook, tick } from '../src/core/fishing'
import { questSpots } from '../src/core/bites'
import { eco, fish, lakes, baitAffinity, rankedBaits } from '../src/data/catalog'
import { buy, repair, priceFor, repairCost } from '../src/core/economy'

it('перенос старого профиля и платный переход только один раз', () => {
  const { journal, ...old } = initial(44)
  const s = validate(old)
  expect(s.journal).toEqual({ ...journal, kits: 0 })
  expect(travel(s, 'loc_02')).toBe(false)
  s.starCents = 1200
  expect(travel(s, 'loc_02')).toBe(true)
  expect(travel(s, 'loc_01')).toBe(true)
  expect(travel(s, 'loc_02')).toBe(true)
  expect(s.starCents).toBe(0)
  expect(validate(s)).toEqual(s)
  const w = weights(s)
  expect(w[fish.findIndex((f) => f.id === 'fish_002')]).toBe(0)
  const pool = new Set(Array.from({ length: 5000 }, () => plan(s).catch.fish))
  expect([...pool].every((id) => lakes[1].speciesIds.includes(id))).toBe(true)
  expect(pool.has('fish_064')).toBe(true)
})
it('пятый улов даёт одну награду, обычная редкость не пополняет кабинет', () => {
  const s = initial(15)
  for (let id = 1; id <= 5; id++)
    registerCatch(s, { id, g: 90, cm: 15, fish: 'fish_001', rarity: 3 }, 1000)
  const after = structuredClone(s)
  registerCatch(s, { id: 5, g: 90, cm: 15, fish: 'fish_001', rarity: 3 }, 2000)
  expect(s).toEqual(after)
  expect(s.journal.completed).toBe(1)
  expect(s.journal.pearls).toEqual({})
  expect(new Set(s.journal.tasks.map((t) => t.fish)).size).toBe(3)
  expect(s.coins > 50 || s.starCents > 0).toBe(true)
  expect(validate(s)).toEqual(s)
})
it('три попытки за три часа, сохранение результата и отсутствие досрочного сброса', () => {
  const s = initial(17),
    now = 86400000 - 60000
  for (let i = 0; i < 3; i++) expect(spin(s, now + i * 1000)).toBe(true)
  const next = validate(s)
  expect(spin(next, now + wheelWindowMs - 1)).toBe(false)
  expect(spin(next, 0)).toBe(false)
  expect(next).toEqual(s)
  expect(left(next, now + wheelWindowMs)).toBe(3)
  expect(spin(next, now + wheelWindowMs)).toBe(true)
  expect(left(next, now + wheelWindowMs)).toBe(2)
})
it('суточный профиль сохраняет валюты, предметы и потраченные попытки', () => {
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2026-07-26T14:30:00Z'))
    const now = Date.now()
    const s = initial(17)
    const { wheelResetAt, ...journal } = s.journal
    const restored = validate({
      ...s,
      coins: 515,
      journal: { ...journal, day: Math.floor(now / 86400000), spins: 2, prize: 8, kits: 1 },
    })
    expect(restored.coins).toBe(515)
    expect(restored.journal.kits).toBe(1)
    expect(restored.journal.wheelResetAt).toBe(now + wheelWindowMs)
    expect(restored.journal.prize).toBe(-1)
    expect(left(restored)).toBe(1)
    expect(validate(restored)).toEqual(restored)
  } finally {
    vi.useRealTimers()
  }
})
it('набор наживок колеса начисляется один раз и переживает сохранение', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const s = initial(seed)
    spin(s, 1000)
    if (eco.wheel.rewards[s.journal.prize].type !== 'baitPack') continue
    const restored = validate(s)
    expect(restored.stock.bait_01).toBe(33)
    expect(restored.stock.bait_03).toBe(23)
    expect(restored.stock.bait_08).toBe(2)
    return
  }
  throw Error('Набор наживок не выпал')
})
it('наживки ранжированы по клёву, подсказки для задания ведут на доступный водоём', () => {
  const s = initial(17)
  s.journal.open.push('loc_02')
  for (const f of fish) {
    const ids = rankedBaits(f.id).map((b) => b.id)
    const affinity = ids.map((id) => baitAffinity(f.id, id))
    expect(affinity.length).toBeGreaterThan(0)
    expect(affinity).toEqual([...affinity].sort((a, b) => b - a))
    const spots = questSpots(s, f.id)
    expect(spots.map(({ share }) => share)).toEqual(
      spots.map(({ share }) => share).sort((a, b) => b - a),
    )
    for (const { lake, bait, share } of spots) {
      expect(s.journal.open).toContain(lake.id)
      expect(lake.speciesIds).toContain(f.id)
      expect(ids).toContain(bait.id)
      expect(bait.qty).toBeGreaterThan(1)
      expect(share).toBeGreaterThan(0)
    }
  }
})
it('обе снасти изнашиваются на подмотке при малом натяжении и восстанавливаются за монеты', () => {
  const s = initial(14)
  cast(s)
  s.phase = 'BITE'
  hook(s)
  for (let i = 0; i < 30; i++) tick(s, true)
  expect(s.rig.tension).toBeLessThan(0.8)
  expect(s.health.rod_01).toBeLessThan(1)
  expect(s.health.reel_01).toBeLessThan(s.health.rod_01)
  const hp = { ...s.health }
  for (let i = 0; i < 30; i++) tick(s, false)
  expect(s.health).toEqual(hp)
  expect(repair(s, 'rod_01')).toBe(false)
  s.phase = 'AIM'
  expect(repairCost(s, 'rod_01')).toBe(1)
  s.health.rod_01 = 0.5
  expect(repairCost(s, 'rod_01')).toBe(5)
  expect(repair(s, 'rod_01')).toBe(true)
  expect(s.coins).toBe(45)
  expect(s.health.rod_01).toBe(1)
})
it('купон и ремнабор расходуются только на успешную операцию', () => {
  const s = initial(21),
    id = 'rod_02'
  s.journal.coupons = 1
  s.journal.kits = 1
  s.coins = 0
  expect(buy(s, id)).toBe(false)
  expect(s.journal.coupons).toBe(1)
  s.coins = priceFor(s, id)
  expect(buy(s, id)).toBe(true)
  expect(s.coins + s.journal.coupons).toBe(0)
  s.health[id] = 0.5
  expect(repair(s, id)).toBe(true)
  expect(s.journal.kits).toBe(0)
})
it('переходы по всем пяти водоёмам, состав улова, загрузка старого инвентаря', () => {
  const s = initial(418)
  s.starCents = 50000
  for (const l of lakes) {
    expect(travel(s, l.id)).toBe(true)
    expect(validate(s)).toEqual(s)
    const w = weights(s)
    expect(w.reduce((a, b) => a + b)).toBeGreaterThan(0)
    expect(w.every(Number.isFinite)).toBe(true)
    for (let n = 0; n < 100; n++) expect(l.speciesIds).toContain(plan(s).catch.fish)
  }
  const prev = initial(32)
  for (const storage of [prev.stock, prev.health])
    for (const id in storage)
      if (/^(rod|reel|float|line)_0[34]$|^bait_(02|05|08|09|10)$/.test(id)) delete storage[id]
  const { journal, ...old } = prev
  const expected = initial(32)
  expected.journal.kits = 0
  expect(validate(old)).toEqual(expected)
})
