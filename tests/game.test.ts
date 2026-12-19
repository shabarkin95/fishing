import { describe, it, expect } from 'vitest'
import {
  aim,
  cast,
  hook,
  cancel,
  plan,
  pearlChance,
  rarityOdds,
  tick,
  weights,
} from '../src/core/fishing'
import { hazard, risk } from '../src/core/physics'
import { initial, dt, type Game } from '../src/core/model'
import { value, buy, repair, repairCost, settle, equip, rescue } from '../src/core/economy'
import { fish, eco } from '../src/data/catalog'
import { pack, unpack, validate } from '../src/storage/profile'
import { projection } from '../src/scenes/projection'
function active(seed = 4) {
  const s = initial(seed)
  cast(s)
  s.phase = 'BITE'
  hook(s)
  return s
}
function caught() {
  const s = active()
  Object.assign(s.rig, { x: 0.1, y: 0.2, z: 0.08, vy: -1, line: 0.7, tension: 0.5 })
  tick(s, true)
  expect(s.phase).toBe('CAUGHT')
  return s
}
const snap = (s: Game) => ({
  profileId: crypto.randomUUID(),
  savedAt: new Date().toISOString(),
  revision: 2,
  payload: s,
})
describe('Пруд', () => {
  it('10 соседних точек и обратная проекция при повороте', () => {
    const s = initial(1),
      pts = new Set<number>()
    for (let i = 0; i < 10; i++) {
      const a = { x: 1.123 + i / 100, y: 8.0234 }
      for (const [w, h] of [
        [320, 568],
        [768, 1024],
        [1366, 768],
      ]) {
        const proj = projection(w, h),
          b = proj.invert(proj.project(a))
        expect(b.x).toBeCloseTo(a.x, 9)
        expect(b.y).toBeCloseTo(a.y, 9)
      }
      expect(aim(s, a)).toBe(true)
      pts.add(s.rig.x)
    }
    expect(pts.size).toBe(10)
    expect(aim(s, { x: 14, y: 1.7 })).toBe(false)
    expect(aim(s, { x: 0, y: 33 })).toBe(false)
    expect(s.stock.bait_03).toBe(20)
  })
  it('одинаковое зерно сохраняет прогноз', () => {
    expect(plan(initial(123))).toEqual(plan(initial(123)))
  })
  it('даже маленькая рыба имеет все статусы, а шанс двух высших не превышает 15%', () => {
    for (let n = 0; n <= 100; n++) {
      const odds = rarityOdds(n / 100)
      expect(Math.min(...odds)).toBeGreaterThan(0)
      expect(odds.reduce((sum, p) => sum + p, 0)).toBeCloseTo(1)
      expect(odds[2] + odds[3]).toBeLessThanOrEqual(0.15)
    }
    for (const f of fish) {
      const rewards = [0, 1, 2, 3].map((rarity) =>
        value({ fish: f.id, g: Math.round(f.minWeightKg * 1000), cm: 1, id: 1, rarity }),
      )
      expect(rewards.slice(1).every((v, i) => v > rewards[i])).toBe(true)
    }
  })
  it('100 000 прогнозов согласуются с весами места и наживки', () => {
    const s = initial(1234),
      w = weights(s),
      counts = fish.map(() => 0),
      r = [0, 0, 0, 0]
    let empty = 0,
      fast = 0,
      slow = 0,
      fake = 0
    for (let i = 0; i < 1e5; i++) {
      const p = plan(s)
      counts[fish.findIndex((f) => f.id === p.catch.fish)]++
      r[p.catch.rarity]++
      if (p.wait < 0) empty++
      else if (p.wait < 4) fast++
      else if (p.wait > 5.5) slow++
      if (p.fake) fake++
    }
    const q = pearlChance(s)
    w.forEach((v, i) => {
      const expected = ((1 - q) * v) / w.reduce((a, b) => a + b) + (fish[i].id === 'fish_010' ? q : 0)
      expect(Math.abs(counts[i] / 1e5 - expected)).toBeLessThan(0.005)
    })
    r.forEach((n, i) => expect(Math.abs(n / 1e5 - eco.rarityProbabilities[i])).toBeLessThan(0.005))
    expect(empty).toBe(0)
    expect(Math.min(fast, slow, fake)).toBeGreaterThan(1000)
  })
  it('нулевое предпочтение исключает хищника', () => {
    const s = initial(1)
    s.gear.bait = 'bait_01'
    expect(weights(s)[fish.findIndex((f) => f.id === 'fish_021')]).toBe(0)
  })
  it('ранняя и поздняя подсечка, ложная поклёвка', () => {
    const s = initial(2)
    cast(s)
    s.phase = 'WAIT'
    hook(s)
    expect(s.phase).toBe('AIM')
    cast(s)
    s.phase = 'NIBBLE'
    s.plan!.fake = true
    s.timer = 3
    tick(s)
    expect(s.phase).toBe('WAIT')
    s.phase = 'BITE'
    s.timer = 6
    tick(s)
    expect(s.phase).toBe('AIM')
    expect(s.stats.lost).toBe(2)
  })
  it('сильная усталость в 12 м не приносит улов', () => {
    const s = active()
    s.rig.fatigue = 1
    s.rig.y = 12
    tick(s)
    expect(s.phase).toBe('FIGHT')
  })
  it('30, 60 и 120 кадров дают одинаковый результат', () => {
    const run = (fps: number) => {
      const s = active()
      let carry = 0
      for (let frame = 0; frame < fps * 6; frame++) {
        carry += 60
        while (carry >= fps) {
          tick(s, frame < fps * 2 || frame >= fps * 3)
          carry -= fps
        }
      }
      return s
    }
    expect(run(30)).toEqual(run(60))
    expect(run(120)).toEqual(run(60))
  })
  it('вероятность перегрузки пересчитывается в один шаг', () => {
    expect(hazard(risk(0.91))).toBeCloseTo(1 - 0.995 ** dt, 10)
    expect(hazard(risk(1), 5)).toBeCloseTo(0.67232)
  })
  it('зацеп снимается отпусканием, слабина даёт сход', () => {
    const s = active()
    s.phase = 'SNAGGED'
    s.rig.snag = true
    s.timer = 1.09
    tick(s)
    expect(s.phase).not.toBe('SNAGGED')
    const t = active()
    t.rig.line = 36
    for (let i = 0; i < 1800 && t.phase === 'FIGHT'; i++) tick(t)
    expect(t.stats.lost).toBe(1)
  })
  it('даёт время сбросить натяжение, а длинная пауза имеет случайный предел', () => {
    const limits = new Set<number>()
    for (let seed = 1; seed <= 12; seed++) {
      const s = active(seed)
      s.rig.tension = 0.92
      for (let i = 0; i < 7 / dt; i++) tick(s)
      expect(s.stats.lost).toBe(0)
      expect(s.rig.tension).toBe(0)
      expect(s.rig.slackLimit).toBeGreaterThanOrEqual(8)
      expect(s.rig.slackLimit).toBeLessThan(14)
      limits.add(s.rig.slackLimit)
      tick(s, true)
      expect(s.rig.slack).toBe(0)
      expect(s.rig.slackLimit).toBe(0)
      let elapsed = 0
      while (s.stats.lost === 0 && elapsed < 15) {
        tick(s)
        elapsed += dt
      }
      expect(elapsed).toBeGreaterThanOrEqual(8)
      expect(elapsed).toBeLessThan(14.03)
      expect(s.stats.lost).toBe(1)
      expect(s.stats.breaks).toBe(0)
    }
    expect(limits.size).toBeGreaterThan(1)
  })
  it('даёт полную паузу старому сохранению без таймера и сохраняет новый отсчёт', () => {
    const s = active()
    const old = JSON.parse(JSON.stringify(s))
    delete old.rig.slackLimit
    delete old.settings.radio
    old.rig.slack = 6.5
    const migrated = validate(old)
    expect(migrated.settings.radio).toBe(initial(1).settings.radio)
    tick(migrated)
    expect(migrated.rig.slack).toBeCloseTo(dt)
    expect(validate(migrated).rig.slackLimit).toBe(migrated.rig.slackLimit)
  })
  it('при полной нагрузке рыба уходит, иногда с одной леской', () => {
    const seen = new Set()
    for (let i = 0; i < 300; i++) {
      const s = active(i)
      s.stock.line_01 = 3
      s.stock.rod_02 = 1
      s.gear.rod = 'rod_02'
      if (i % 2) {
        s.stock.line_02 = 1
        s.gear.line = 'line_02'
        s.health.rod_02 = 0.001
      }
      s.rig.tension = 1.2
      s.rig.line = 0.3
      for (let j = 0; j < 90 && s.phase === 'FIGHT'; j++) tick(s, true)
      if (s.stock.line_01 < 3) {
        expect(s.stock.line_01).toBe(2)
        seen.add('line')
      } else seen.add('lost')
      expect(s.stats.lost).toBe(1)
      expect(s.stats.caught).toBe(0)
    }
    expect(seen.size).toBe(2)
  })
})
describe('Покупки и сохранения', () => {
  it('щука 8 кг', () =>
    expect(value({ fish: 'fish_021', g: 8000, rarity: 2, id: 1, cm: 100 })).toBe(463))
  it('упаковка, отказ без списания, бесплатная страховка', () => {
    const s = initial(3)
    s.coins = 15
    expect(buy(s, 'bait_03')).toBe(true)
    expect(s.coins).toBe(5)
    expect(s.stock.bait_03).toBe(30)
    expect(buy(s, 'bait_03')).toBe(false)
    s.stock.line_01 = 0
    s.stock.bait_03 = 0
    s.stock.bait_01 = 0
    rescue(s)
    rescue(s)
    expect(s.stock.line_01).toBe(1)
    expect(s.gear.bait).toBe('free')
    expect(cast(s)).toBe(true)
  })
  it('ремонт и блокировка смены во время заброса', () => {
    const s = initial(3)
    s.journal.kits = 0
    s.coins = 1200
    buy(s, 'rod_02')
    s.health.rod_02 = 0.5
    expect(repairCost(s, 'rod_02')).toBe(18)
    repair(s, 'rod_02')
    expect(s.coins).toBe(282)
    cast(s)
    expect(equip(s, 'rod_02')).toBe(false)
    s.phase = 'WAIT'
    cancel(s)
    expect(equip(s, 'rod_02')).toBe(true)
  })
  for (const payment of ['coins', 'starCents', 'release'] as const)
    it(payment + ' после переноса и повторный клик', async () => {
      const original = caught(),
        s = (await unpack(new Blob([await pack(snap(original))]))).payload,
        v = value(s.plan!.catch)
      expect(s.stock.bait_03).toBe(19)
      expect(settle(s, payment, 1)).toBe(true)
      expect(settle(s, 'coins', 1)).toBe(false)
      expect(s.stats.caught).toBe(1)
      expect(s.coins).toBe(50 + (payment === 'coins' ? v : 0))
      expect(s.starCents).toBe(payment === 'starCents' ? v : 0)
      expect(cast(s)).toBe(true)
    })
  it('пауза и восстановление таймера и RNG', async () => {
    const s = initial(44)
    cast(s)
    s.phase = 'BITE'
    s.timer = 0.52
    const copy = await unpack(new Blob([await pack(snap(s))]))
    expect(copy.payload).toEqual(s)
    hook(s)
    hook(copy.payload)
    tick(s, true)
    tick(copy.payload, true)
    expect(copy.payload).toEqual(s)
  })
  it('ошибки формата, ссылки, суммы и размера', async () => {
    const v = snap(initial(2)),
      e = JSON.parse(await pack(v))
    for (const change of [{ checksum: 'bad' }, { schemaVersion: 2 }])
      await expect(unpack(new Blob([JSON.stringify({ ...e, ...change })]))).rejects.toThrow()
    await expect(unpack(new Blob([new Uint8Array(5000001)]))).rejects.toThrow()
    for (const change of [
      { coins: -1 },
      { time: Infinity },
      { gear: { ...v.payload.gear, rod: 'bad' } },
    ])
      expect(() => validate({ ...v.payload, ...change })).toThrow()
  })
})
