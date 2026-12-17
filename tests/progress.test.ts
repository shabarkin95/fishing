import { it, expect } from 'vitest'
import { initial } from '../src/core/model'
import { left, registerCatch, spin, travel } from '../src/core/progress'
import { validate } from '../src/storage/profile'
import { weights, plan } from '../src/core/fishing'
import { fish, lakes } from '../src/data/catalog'
import { buy, repair, priceFor } from '../src/core/economy'

it('перенос старого профиля и платный переход только один раз', () => {
  const { journal, ...old } = initial(44)
  const s = validate(old)
  expect(s.journal).toEqual(journal)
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
it('пятый улов даёт одну награду, трофей заменяется только более тяжёлым', () => {
  const s = initial(15)
  const record = (id: number, g: number, rarity: number) =>
    registerCatch(s, { id, g, cm: 15, fish: 'fish_001', rarity }, 1000 + id)
  record(1, 140, 1)
  expect(Object.keys(s.journal.trophies)).toHaveLength(0)
  record(2, 80, 2)
  record(3, 80, 3)
  record(4, 70, 3)
  expect(s.journal.trophies.fish_001.id).toBe(2)
  record(5, 90, 3)
  const after = structuredClone(s)
  record(5, 90, 3)
  expect(s).toEqual(after)
  expect(s.journal.completed).toBe(1)
  expect(s.journal.trophies.fish_001.id).toBe(5)
  expect(new Set(s.journal.tasks.map((t) => t.fish)).size).toBe(3)
  expect(s.coins > 50 || s.starCents > 0).toBe(true)
  expect(validate(s)).toEqual(s)
})
it('три попытки по UTC, сохранение результата, защита от отката времени', () => {
  const s = initial(17),
    day = 86400000
  for (let i = 0; i < 3; i++) expect(spin(s, day)).toBe(true)
  const next = validate(s)
  expect(spin(next, day)).toBe(false)
  expect(spin(next, 0)).toBe(false)
  expect(next).toEqual(s)
  expect(left(next, day * 2)).toBe(3)
  expect(spin(next, day * 2)).toBe(true)
  expect(left(next, day * 2)).toBe(2)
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
  expect(validate(old)).toEqual(initial(32))
})
