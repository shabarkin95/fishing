import { describe, it, expect, vi } from 'vitest'
import { initial, dt, water, type Game } from '../src/core/model'
import { cast, tick, hook, aim } from '../src/core/fishing'
import { buyPack, consumePuff } from '../src/core/economy'
import { rodFlex } from '../src/scenes/tackle'
import { pixelRatio, projection } from '../src/scenes/projection'
import { pack, unpack, validate } from '../src/storage/profile'
import { PondAudio } from '../src/audio/pond'
import { makeCough } from '../src/audio/cough'
import { Breath } from '../src/scenes/smoke'
function bite(g: number, x = 0, y = 14) {
  const s = initial(17)
  aim(s, { x, y })
  cast(s)
  s.phase = 'BITE'
  Object.assign(s.plan!.catch, { fish: 'fish_010', g })
  s.plan!.window = 3
  return s
}
const snap = (payload: Game) => ({
  profileId: crypto.randomUUID(),
  savedAt: new Date().toISOString(),
  revision: 2,
  payload,
})
describe('Пруд 0.1.2', () => {
  it('масштабирует физические пиксели и сохраняет область заброса', () => {
    expect(pixelRatio(390, 844, 3)).toBe(3)
    expect(pixelRatio(1440, 1000, 3) ** 2 * 1440 * 1000).toBeLessThanOrEqual(4300001)
    const p = projection(390, 844)
    expect(p.project({ x: 0, y: 0 }).y - p.project({ x: 0, y: 34 }).y).toBeGreaterThan(480)
  })
  it('крупная рыба заметнее гнёт удочку и при поклёвке меняет направление', () => {
    const trace = (g: number) => {
      const s = bite(g),
        xs = [],
        ys = []
      for (let i = 0; i < 120; i++) {
        tick(s)
        xs.push(s.rig.x)
        ys.push(s.rig.y)
      }
      const flex = rodFlex(s)
      const before = structuredClone(s.rig)
      hook(s)
      expect(s.rig.vx).toBe(before.vx)
      expect(s.rig.x).toBe(before.x)
      expect(Math.min(...xs)).toBeLessThan(0)
      expect(Math.max(...xs)).toBeGreaterThan(0)
      return {
        flex,
        width: Math.max(...xs) - Math.min(...xs),
        length: Math.max(...ys) - Math.min(...ys),
      }
    }
    const small = trace(100),
      large = trace(2500)
    expect(large.width).toBeGreaterThan(2 * small.width)
    expect(large.length).toBeGreaterThan(2 * small.length)
    expect(large.flex).toBeGreaterThan(2 * small.flex)
  })
  it('поплавок остаётся на воде у краёв и выходит обратно от берега при натяжении', () => {
    for (const [x, y] of [
      [-20, 14],
      [20, 12],
      [0, 32],
      [0, 1.6],
    ]) {
      const s = bite(2300, x, y)
      for (let i = 0; i < 145; i++) {
        tick(s)
        expect(water(s.rig)).toBe(true)
      }
    }
    const s = bite(2400, 0, 3)
    hook(s)
    for (let i = 0; i < Math.round(0.49 / dt); i++) tick(s, true)
    expect(s.rig.y).toBeGreaterThan(3.2)
    expect(Math.abs(s.rig.x)).toBeGreaterThan(0.1)
    expect(s.rig.tension).toBeGreaterThan(0.35)
  })
  it('покупка пачки, отказ и расход ровно 20 сигарет', () => {
    const s = initial(7)
    expect(consumePuff(s)).toBe(false)
    expect(buyPack(s)).toBe(true)
    expect([s.coins, s.cigarettes]).toEqual([25, 20])
    s.coins = 24
    expect(buyPack(s)).toBe(false)
    for (let i = 0; i < 100; i++) expect(consumePuff(s)).toBe(true)
    expect(consumePuff(s)).toBe(false)
    expect([s.coins, s.cigarettes, s.puffs, s.seed]).toEqual([24, 0, 0, 7])
  })
  it('во время ожидания затяжка не меняет прогноз и не перехватывает поклёвку', () => {
    const s = bite(100)
    s.phase = 'WAIT'
    buyPack(s)
    const prev = structuredClone(s.plan)
    expect(consumePuff(s)).toBe(true)
    expect(s.plan).toEqual(prev)
    s.phase = 'BITE'
    expect(consumePuff(s)).toBe(false)
    expect(buyPack(s)).toBe(false)
    expect([s.cigarettes, s.puffs]).toEqual([19, 4])
  })
  it('длина выдоха зависит от удержания, кашель возможен строго после 2 секунд', () => {
    const s = initial(7),
      audio = new PondAudio(() => s),
      out = vi.spyOn(audio, 'exhale')
    const time = vi.spyOn(performance, 'now')
    try {
      const puff = new Breath(audio, () => 0.1)
      buyPack(s)
      for (const delay of [400, 2000, 2001]) {
        time.mockReturnValue(0)
        expect(puff.begin(s, 1)).toBe(true)
        expect(puff.begin(s, 2)).toBe(false)
        time.mockReturnValue(delay)
        expect(puff.finish(s, 2)).toBe(false)
        expect(puff.finish(s, 1)).toBe(true)
      }
      expect(out.mock.calls).toEqual([[0.14], [0.5]])
      expect([s.cigarettes, s.puffs]).toEqual([19, 2])
      expect(puff.begin(s, 1)).toBe(true)
      expect(puff.finish(s, 1, false)).toBe(true)
      expect(puff.active).toBe(false)
      expect(out).toHaveBeenCalledTimes(2)
    } finally {
      time.mockRestore()
    }
  })
  it.each([0.4999, 0.5])('одна проверка за затяжку, бросок %s', (value) => {
    const s = initial(7),
      audio = new PondAudio(() => s)
    const roll = vi.fn(() => value),
      puff = new Breath(audio, roll)
    const cough = vi.spyOn(audio, 'cough'),
      out = vi.spyOn(audio, 'exhale')
    const time = vi.spyOn(performance, 'now').mockReturnValue(0)
    const draw = () => puff.draw({} as CanvasRenderingContext2D, s, 390, 844)
    try {
      buyPack(s)
      puff.begin(s, 1)
      time.mockReturnValue(2000)
      draw()
      expect(roll).not.toHaveBeenCalled()
      time.mockReturnValue(2100)
      draw()
      draw()
      expect(cough).toHaveBeenCalledTimes(value < 0.5 ? 1 : 0)
      puff.finish(s, 1)
      expect(roll).toHaveBeenCalledTimes(1)
      expect(out).toHaveBeenCalledTimes(value < 0.5 ? 0 : 1)
      expect([s.cigarettes, s.puffs]).toEqual([19, 4])
      if (value < 0.5) {
        s.time += 2
        draw()
      }
    } finally {
      time.mockRestore()
    }
  })
  it('голосовой эффект ограничен по амплитуде и имеет два импульса', () => {
    const pcm = makeCough(44100, 120)
    expect(pcm.every((x) => Math.abs(x) <= 1)).toBe(true)
    expect(pcm.slice(0, 10000).some((x) => Math.abs(x) > 0.2)).toBe(true)
    expect(pcm.slice(18000).some((x) => Math.abs(x) > 0.2)).toBe(true)
  })
  it('читает профиль 0.1.1 с прежней контрольной суммой и сохраняет остаток пачки', async () => {
    const { cigarettes, puffs, ...legacy } = initial(18)
    const file = JSON.parse(await pack(snap(legacy as Game)))
    file.gameVersion = '0.1.1'
    const s = (await unpack(new Blob([JSON.stringify(file)]))).payload
    expect([s.cigarettes, s.puffs]).toEqual([0, 0])
    buyPack(s)
    consumePuff(s)
    expect((await unpack(new Blob([await pack(snap(s))]))).payload).toEqual(s)
    expect(() => validate({ ...s, puffs: 5 })).toThrow()
  })
})
