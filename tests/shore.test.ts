import { expect, it, vi } from 'vitest'
import { PondAudio } from '../src/audio/pond'
import {
  advanceFly,
  deployNet,
  flyPosition,
  liftNet,
  netCount,
  netBuoyDepths,
  netHealth,
  netLife,
  netRepairCost,
  repairNet,
  strikeFly,
} from '../src/core/shore'
import { initial } from '../src/core/model'
import { travel } from '../src/core/progress'
import { aim, cast, hook, tick } from '../src/core/fishing'
import { Winding } from '../src/scenes/tackle'
import { lakes } from '../src/data/catalog'
import { validate } from '../src/storage/profile'

it('сеть заполняется последовательно, приносит только монеты и не повторяет выплату', () => {
  for (const lake of lakes) {
    for (let seed = 0; seed < 100; seed++) {
      const s = initial(seed)
      s.journal.open.push(...lakes.slice(1).map((l) => l.id))
      expect(travel(s, lake.id)).toBe(true)
      expect(deployNet(s)).toBe(true)
      expect(deployNet(s)).toBe(false)
      expect(netCount(s)).toBe(0)
      expect(travel(s, lake.id === 'loc_01' ? 'loc_02' : 'loc_01')).toBe(false)
      s.time += 60
      expect(netCount(s)).toBeGreaterThan(1)
      expect(netCount(s)).toBeLessThan(4)
      s.time += 69
      expect(netCount(s)).toBeGreaterThan(5)
      s.time += 51
      expect(netCount(s)).toBe(9)
      const snap = validate(s)
      const result = liftNet(snap)!
      expect(result.haul).toHaveLength(9)
      expect(result.coins).toBeGreaterThanOrEqual(14)
      expect(result.coins).toBeLessThanOrEqual(32)
      expect(snap.coins).toBe(s.coins + result.coins)
      expect(snap.starCents).toBe(s.starCents)
      expect(snap.stats.caught).toBe(0)
      expect(
        result.haul.every((f) => lake.speciesIds.includes(f.fish) && f.g <= 450 && f.rarity <= 1),
      ).toBe(true)
      expect(liftNet(snap)).toBeNull()
      expect(validate(snap)).toEqual(snap)
    }
  }
})

it('сеть можно поднять во время ловли, износ суммируется и ремонтируется отдельно', () => {
  const s = initial(23)
  expect(deployNet(s)).toBe(true)
  s.time += 32
  s.phase = 'FIGHT'
  expect(liftNet(s)?.haul).toHaveLength(1)
  s.phase = 'AIM'
  expect(netRepairCost(s)).toBe(1)
  expect(deployNet(s)).toBe(true)
  expect(repairNet(s)).toBe(false)
  s.time = netLife
  expect(netHealth(s)).toBe(0)
  expect(liftNet(s)?.haul).toHaveLength(9)
  expect(deployNet(s)).toBe(false)
  expect(netRepairCost(s)).toBe(16)
  const coins = s.coins
  expect(repairNet(s)).toBe(true)
  expect(s.coins).toBe(coins - 16)
  expect(netHealth(s)).toBe(1)
})

it('поплавки погружаются по одному при заполнении сети', () => {
  const s = initial(23)
  deployNet(s)
  for (const [time, depths] of [
    [0, [0, 0, 0]],
    [85, [1, 0, 0]],
    [145, [1, 1, 0]],
    [181, [1, 1, 1]],
  ] as const) {
    s.time = time
    expect(netBuoyDepths(s)).toEqual(depths)
  }
})

it('старому сохранению добавляется сеть и новый таймер стрекозы', () => {
  const { shore, ...previous } = initial(7)
  const s = validate({ ...previous, time: 3500 })
  expect(s.shore.net).toEqual(shore.net)
  expect(s.shore.fly.next).toBeGreaterThanOrEqual(3620)
  expect(s.shore.fly.next).toBeLessThanOrEqual(3800)
  s.shore.net.setAt = s.time + 1
  expect(() => validate(s)).toThrow()
})

it('стрекоза летит через три точки девять секунд и начисляет 0,20 звезды один раз', () => {
  const s = initial(741)
  const next = s.shore.fly.next
  s.time = next - 0.1
  expect(flyPosition(s)).toBeNull()
  const points = [1.4, 4.4, 7.4].map((t) => {
    s.time = next + t
    return flyPosition(s)!
  })
  expect(new Set(points.map((p) => p.x)).size).toBe(3)
  s.time = next + 9
  expect(flyPosition(s)).toBeNull()
  advanceFly(s)
  expect(s.shore.fly.next - s.time).toBeGreaterThanOrEqual(120)
  expect(s.shore.fly.next - s.time).toBeLessThanOrEqual(300)
  s.time = s.shore.fly.next + 4
  expect(strikeFly(s)).toBe(true)
  expect(strikeFly(s)).toBe(false)
  expect(validate(s).starCents).toBe(20)
})

it('катушка звучит при нажатии, а видимая намотка начинается на первом кадре', () => {
  const s = initial(34)
  aim(s, { x: 1.5, y: 8 })
  cast(s)
  s.phase = 'BITE'
  hook(s)
  const audio = new PondAudio(() => s)
  audio.ctx = { currentTime: 32 } as AudioContext
  Object.assign(audio, { paused: false })
  const sound = vi.spyOn(audio, 'sound').mockImplementation(() => {})
  const winding = new Winding()
  winding.step(s, false, 1 / 60)
  const first = winding.angle
  audio.reel(true)
  expect(sound).toHaveBeenCalledOnce()
  winding.step(s, true, 1 / 60)
  expect(winding.spool).toBeGreaterThan(s.rig.spin)
  expect(winding.angle).toBeGreaterThan(first)
  expect(winding.reach).toBe(1)
  const tension = s.rig.tension
  tick(s, true)
  expect(s.rig.tension).toBeGreaterThan(tension)
  audio.reel(false)
  winding.step(s, false, 1 / 60)
  expect(sound).toHaveBeenCalledOnce()
})
