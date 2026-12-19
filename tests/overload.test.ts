import { expect, it } from 'vitest'
import { cast, hook, tick } from '../src/core/fishing'
import { initial, type Game } from '../src/core/model'
import { equip, repair } from '../src/core/economy'
import { validate } from '../src/storage/profile'

function lostAtFull(s: Game) {
  expect(cast(s)).toBe(true)
  s.phase = 'BITE'
  hook(s)
  s.rig.next = 2
  s.rig.tension = 0.99999
  tick(s, true)
  expect(s.phase).toBe('AIM')
}

it('новый профиль получает ровно один запас лески, ремнабор, хлеб, червей и 50 монет', () => {
  const s = initial(18)
  expect(Object.fromEntries(Object.entries(s.stock).filter(([, qty]) => qty))).toEqual({
    rod_01: 1,
    reel_01: 1,
    line_01: 2,
    float_01: 1,
    bait_01: 30,
    bait_03: 20,
  })
  expect([s.journal.kits, s.coins, s.starCents, s.cigarettes]).toEqual([1, 50, 0, 0])
  const { reelOverloads, ...old } = s
  old.journal.kits = 0
  old.stock.bait_01 = 0
  expect(validate(old)).toEqual({ ...old, reelOverloads })
})

it('поломка катушки редка и возможна с четвёртого схода в пределах двух минут', () => {
  let failures = 0
  for (let seed = 0; seed < 1000; seed++) {
    let s = initial(seed)
    for (let attempt = 0; attempt < 4; attempt++) {
      s.time += 23
      lostAtFull(s)
      s = validate(s)
      if (attempt < 3) expect(s.health.reel_01).toBeGreaterThan(0)
    }
    if (s.health.reel_01 !== 0) continue
    failures++
    expect(s.stats.lost).toBe(4)
    expect(s.reelOverloads).toBeNull()
    expect(cast(s)).toBe(false)
    expect(repair(s, 'reel_01')).toBe(true)
    expect(s.journal.kits).toBe(0)
    expect(s.coins).toBe(50)
    expect(cast(s)).toBe(true)
  }
  expect(failures).toBeGreaterThan(24)
  expect(failures).toBeLessThan(56)
})

it('старые сходы и сходы другой катушки не дают права на поломку', () => {
  for (let seed = 0; seed < 100; seed++) {
    const s = initial(seed)
    s.time = 150
    s.reelOverloads = { reel: 'reel_01', times: [12, 14, 17] }
    lostAtFull(s)
    expect(s.health.reel_01).toBe(1)
    expect(s.reelOverloads?.times).toEqual([s.time])
    s.stock.reel_02 = 1
    expect(equip(s, 'reel_02')).toBe(true)
    s.reelOverloads = { reel: 'reel_01', times: [148, 149, 150] }
    lostAtFull(s)
    expect(s.health.reel_02).toBe(1)
    expect(s.reelOverloads).toEqual({ reel: 'reel_02', times: [s.time] })
  }
})
