import { expect, it } from 'vitest'
import { initial } from '../src/core/model'
import { biteActivity, clock, periods, skies, weather } from '../src/core/conditions'
import { cast, hook, pearlChance, plan, tick, weights } from '../src/core/fishing'
import { fish, items, lakes, strengths } from '../src/data/catalog'
import { pearls } from '../src/data/pearls'
import { pack, unpack, validate } from '../src/storage/profile'
import { settle } from '../src/core/economy'

it('автоусловия воспроизводимы, часы идут, погода меняется без скачка', () => {
  const s = initial(799)
  const different = new Set<string>()
  let previous = weather(s)
  for (let time = 0; time <= 2400; time += 1) {
    s.time = time
    const sample = weather(s)
    expect(Math.abs(sample.rain - previous.rain)).toBeLessThan(0.13)
    expect(Math.abs(sample.fog - previous.fog)).toBeLessThan(0.13)
    different.add(sample.sky)
    previous = sample
  }
  expect(different.size).toBeGreaterThan(2)
  expect(weather(validate(s))).toEqual(weather(s))
  s.conditions.clock = 'night'
  s.conditions.sky = 'rain'
  const dark = clock(s).hour
  s.time += 60
  expect(clock(s).hour).toBe(dark)
  expect(weather(s).rain).toBe(1)
  s.conditions.sky = 'fog'
  expect(weather(s).fog).toBe(1)
  expect(clock(s).period).toBe('night')
  s.conditions.clock = 'auto'
  const before = clock(s).hour
  tick(s)
  expect(s.time).toBeGreaterThan(2400)
  expect(clock(s).hour).not.toBe(before)
})

it('у каждого вида есть игровые часы активности, в каждом месте и при каждой погоде есть клёв', () => {
  const s = initial(64)
  for (const f of fish) {
    const scores = periods.map((_, i) => biteActivity(f.id, i))
    expect(Math.max(...scores)).toBeGreaterThan(1.15)
    expect(Math.min(...scores)).toBeLessThan(1)
  }
  for (const { id } of lakes) {
    s.journal.place = id
    for (const clock of periods) {
      s.conditions.clock = clock
      for (const sky of skies) {
        s.conditions.sky = sky
        expect(weights(s).some((n) => n > 0)).toBe(true)
        const catchPlan = plan(s)
        expect(catchPlan.wait).toBeGreaterThanOrEqual(3)
        expect(catchPlan.wait + catchPlan.nibble).toBeLessThan(15)
      }
    }
  }
})

it('особые экземпляры редки и встречаются на подходящую наживку во всех пяти местах', () => {
  const s = initial(87)
  s.conditions.clock = 'day'
  s.conditions.sky = 'clear'
  const counts = []
  for (const lake of lakes) {
    const trophy = pearls[lake.id]
    s.journal.place = lake.id
    s.gear.bait = items.find((i) => i.type === 'bait' && strengths[trophy.fish][i.id] > 0)!.id
    const expected = pearlChance(s)
    expect(expected).toBeGreaterThan(0)
    expect(expected).toBeLessThanOrEqual(0.012)
    expect(lake.speciesIds).toContain(trophy.fish)
    let n = 0
    for (let cast = 0; cast < 20000; cast++) {
      const result = plan(s).catch
      if (result.pearl) {
        expect([result.fish, result.g]).toEqual([trophy.fish, trophy.g])
        n++
      }
    }
    counts.push(n)
    expect(Math.abs(n / 20000 - expected)).toBeLessThan(0.002)
  }
  console.info('Жемчужины на 20 000 забросов по водоёмам:', counts)
})

it('жемчужина сохраняется после продажи или выпуска, прежний трофей переносится', async () => {
  for (const reward of ['coins', 'release'] as const) {
    const s = initial(17)
    const trophy = pearls.loc_01
    cast(s)
    s.phase = 'BITE'
    Object.assign(s.plan!.catch, { fish: trophy.fish, g: trophy.g, pearl: true })
    hook(s)
    Object.assign(s.rig, { x: 0.1, y: 0.18, z: 0.06, tension: 0.4, vy: -1 })
    tick(s, true)
    expect(s.phase).toBe('CAUGHT')
    expect(s.journal.pearls.loc_01?.fish).toBe(trophy.fish)
    expect(settle(s, reward, s.plan!.catch.id)).toBe(true)
    const snap = {
      profileId: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      revision: 1,
      payload: s,
    }
    const restored = await unpack(new Blob([await pack(snap)]))
    expect(restored.payload.journal.pearls).toEqual(s.journal.pearls)
    const old = JSON.parse(JSON.stringify(s))
    delete old.journal.pearls
    delete old.conditions
    old.journal.trophies[trophy.fish] = { ...s.journal.pearls.loc_01, rarity: 2 }
    delete old.journal.trophies[trophy.fish].pearl
    const migrated = validate(old)
    expect(migrated.journal.pearls).toEqual({})
    expect(migrated.journal.trophies[trophy.fish].rarity).toBe(2)
    expect(migrated.conditions.clock).toBe('auto')
  }
})
