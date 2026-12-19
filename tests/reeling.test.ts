import { describe, it, expect, vi } from 'vitest'
import { initial, dt, random, distance, landingDistance } from '../src/core/model'
import { aim, cast, hook, tick, valid, range } from '../src/core/fishing'
import { endurance } from '../src/core/physics'
import { Winding } from '../src/scenes/tackle'
import { floatMotion, Surface } from '../src/scenes/water'
import { makeSplash } from '../src/audio/splash'
import { PondAudio } from '../src/audio/pond'

function hooked() {
  const s = initial(17)
  cast(s)
  s.plan!.catch.g = 1000
  s.phase = 'BITE'
  hook(s)
  return s
}

describe('Вываживание и вода', () => {
  it('расширяет сектор заброса с обеих сторон и учитывает обе части снасти', () => {
    const s = initial(1)
    expect(range(s)).toBe(32)
    for (const x of [-20, 20]) expect(aim(s, { x, y: 17 })).toBe(true)
    expect(aim(s, { x: 0, y: 32 })).toBe(true)
    expect(aim(s, { x: 0, y: 34 })).toBe(false)
    s.gear.rod = 'rod_02'
    expect(range(s)).toBe(32)
    s.gear.reel = 'reel_02'
    expect(range(s)).toBe(36)
    expect(aim(s, { x: 10, y: 34 })).toBe(true)
    expect(aim(s, { x: 0, y: 35 })).toBe(false)
  })
  it('ограничивает ожидание без сокращения окна реакции', () => {
    const s = initial(17)
    cast(s)
    const p = s.plan!
    expect(p.wait).toBeGreaterThanOrEqual(3)
    expect(p.window).toBeGreaterThan(0.7)
    s.phase = 'NIBBLE'
    p.fake = true
    s.timer = p.nibble
    const oldWait = 3 + 14 * random({ seed: s.seed })
    tick(s)
    expect(p.wait).toBeCloseTo(0.6 + ((oldWait - 3) / 14) * 1.2)
    p.wait = -1
    s.timer = 10 - 1.5 * dt
    tick(s)
    expect(s.phase).toBe('WAIT')
    tick(s)
    expect(s.phase).toBe(p.nibble ? 'NIBBLE' : 'BITE')
  })
  it('доводит заброс с наживкой до поклёвки за 3–15 секунд', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const s = initial(seed)
      expect(cast(s)).toBe(true)
      let ticks = 0
      while (s.phase !== 'BITE' && ticks < Math.floor(15 / dt)) {
        tick(s)
        ticks++
      }
      expect(s.phase).toBe('BITE')
      expect(ticks * dt).toBeGreaterThanOrEqual(3)
    }
  })
  it('увеличивает выносливость и после килограмма, плавно усиливает среднюю рыбу', () => {
    expect(endurance(2.5)).toBeGreaterThan(endurance(1))
    expect(endurance(1)).toBeGreaterThan(endurance(0.25))
    const fish = [hooked(), hooked()]
    fish[0].plan!.catch.g = 250
    for (const s of fish) {
      s.rig.tension = 0.8
      s.rig.line -= 1
      tick(s, true)
    }
    expect(fish[0].rig.fatigue).toBeCloseTo((endurance(1) / endurance(0.25)) * fish[1].rig.fatigue, 8)
  })
  it('начинает с рывка, отпускание даёт леску и плавно снижает нагрузку', () => {
    const s = hooked()
    for (let i = 0; i < 48; i++) tick(s, true)
    expect(s.phase).toBe('FIGHT')
    expect(s.rig.burst).toBeGreaterThan(1.5)
    expect(s.rig.tension).toBeGreaterThan(0.5)
    const { line, tension } = s.rig
    const beforeRelease = distance(s.rig)
    tick(s, false)
    expect(s.rig.tension).toBeGreaterThan(tension * 0.8)
    for (let i = 0; i < 30; i++) tick(s, false)
    expect(s.rig.tension).toBeLessThan(0.6)
    for (let i = 0; i < 18; i++) tick(s, false)
    expect(s.rig.tension).toBeLessThan(0.4)
    expect(s.rig.line).toBeGreaterThan(line)
    expect(distance(s.rig)).toBeGreaterThan(beforeRelease)
  })
  it('засчитывает улов только у кромки, на мелководье и при подмотке', () => {
    const near = { x: 0, y: landingDistance - 0.05, z: 0.08, tension: 0.5, vy: -0.5 }
    for (const [position, pull] of [
      [{ ...near, y: 1 }, true],
      [{ ...near, z: 0.35 }, true],
      [near, false],
      [near, true],
    ] as const) {
      const s = hooked()
      Object.assign(s.rig, position, { elapsed: 40, fatigue: 1, next: 1, burst: 0.6 })
      tick(s, pull)
      expect(s.stats.caught).toBe(position === near && pull ? 1 : 0)
    }
  })
  it('подмотка приближает рыбу во время рывка, но крупная идёт медленнее и сильнее уводит поплавок вбок', () => {
    const light = hooked(),
      heavy = hooked()
    light.plan!.catch.g = 85
    heavy.plan!.catch.g = 1500
    for (const s of [light, heavy]) {
      Object.assign(s.rig, { x: 0, y: 14, z: 0.4, vy: 2, next: 1.5, burst: 2, angle: 0.5 })
    }
    const released = structuredClone(heavy)
    for (let i = 0; i < 30; i++) {
      const previousY = heavy.rig.y
      tick(light, true)
      tick(heavy, true)
      tick(released, false)
      expect(heavy.rig.y).toBeLessThan(previousY)
    }
    expect(heavy.rig.y).toBeGreaterThan(light.rig.y)
    expect(released.rig.y).toBeGreaterThan(14.25)
    expect(Math.abs(heavy.rig.x)).toBeGreaterThan(Math.abs(light.rig.x) * 1.8)
    expect(heavy.rig.z).toBeGreaterThan(light.rig.z)
  })
  it('вращает ручку при намотке и останавливает её при отпускании', () => {
    const s = hooked(),
      arm = new Winding()
    arm.step(s, true, dt)
    const first = arm.angle
    for (let i = 0; i < 18; i++) {
      tick(s, true)
      arm.step(s, true, dt)
    }
    expect(arm.reach).toBe(1)
    expect(arm.angle).toBeGreaterThan(first)
    const angle = arm.angle
    for (let i = 0; i < 18; i++) {
      tick(s, false)
      arm.step(s, false, dt)
    }
    expect(arm.angle).toBe(angle)
  })
  it('поплавок дёргается, всплывает, затем ныряет в сторону', () => {
    const s = hooked()
    s.phase = 'NIBBLE'
    s.timer = 0.61 * s.plan!.nibble
    const tug = floatMotion(s, 0, 1)
    s.timer = 0.72 * s.plan!.nibble
    expect(tug.dip - floatMotion(s, 0, 1).dip).toBeGreaterThan(12)
    s.phase = 'BITE'
    s.timer = 0.56
    const bite = floatMotion(s, 0, 1)
    expect(bite.dip).toBeGreaterThan(tug.dip)
    expect(Math.abs(bite.tilt)).toBeGreaterThan(0.3)
  })
  it('всплески возникают в доступной воде и не меняют игровой генератор', () => {
    const s = initial(123)
    s.settings.reduce = true
    const sound = vi.fn(),
      surface = new Surface(sound, () => 0.5)
    const c = new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D
    const project = vi.fn((p) => p)
    for (let i = 0; i < 90; i++) {
      s.time = i
      surface.draw(c, s, project)
    }
    expect(sound).toHaveBeenCalledTimes(3)
    expect(project.mock.calls.every(([p]) => valid(s, p))).toBe(true)
    expect(s.seed).toBe(123)
  })
  it('отделяет звук приводнения от замаха и ложной поклёвки', () => {
    const pond = new PondAudio(() => initial(1))
    const splash = vi.spyOn(pond, 'splash'),
      sound = vi.spyOn(pond, 'sound')
    pond.event('CASTING', 'AIM')
    expect(splash).not.toHaveBeenCalled()
    pond.event('WAIT', 'CASTING')
    pond.event('WAIT', 'NIBBLE')
    pond.event('CAUGHT', 'FIGHT')
    pond.event('AIM', 'CAUGHT')
    expect(splash).toHaveBeenCalledTimes(1)
    expect(sound).toHaveBeenCalledTimes(1)
    const samples = makeSplash(48000, 420)
    expect(samples.every((x) => Math.abs(x) < 1)).toBe(true)
    expect(samples.some((x) => x > 0.3)).toBe(true)
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.01)
  })
})
it('удержание не разгружает катушку даже при движении рыбы к берегу', () => {
  for (const g of [250, 450, 1000, 2500]) {
    const s = hooked()
    s.plan!.catch.g = g
    s.rig.vx = -3
    s.rig.vy = -4
    for (let i = 0; i < 180; i++) {
      const before = s.rig.tension
      tick(s, true)
      if (s.phase !== 'FIGHT') break
      expect(s.rig.tension).toBeGreaterThanOrEqual(before)
    }
  }
})
it('чем крупнее рыба, тем раньше надо ослаблять леску', () => {
  const times = [250, 450, 1000, 2500].map((g) => {
    const s = hooked()
    s.plan!.catch.g = g
    while (s.phase === 'FIGHT' && s.rig.tension < 0.8 && s.rig.elapsed < 9) tick(s, true)
    return s.rig.elapsed
  })
  expect(times[0]).toBeGreaterThan(times[1])
  expect(times[1]).toBeGreaterThan(times[2])
  expect(times[2]).toBeGreaterThan(times[3])
})
it('поломанная при серии перегрузок катушка меняется на имеющуюся запасную', () => {
  const s = hooked()
  s.rig.tension = 1
  s.rig.next = 2
  s.time = 60
  s.reelOverloads = { reel: 'reel_01', times: [15, 30, 45] }
  s.seed = 7
  s.stock.reel_02 = 1
  tick(s, true)
  expect(s.stats.breaks).toBe(1)
  expect(s.message).toMatch(/Катушка сломалась/)
  expect(s.health.reel_01).toBe(0)
  expect(s.gear.reel).toBe('reel_02')
  expect(s.health[s.gear.reel]).toBeGreaterThan(0)
})
