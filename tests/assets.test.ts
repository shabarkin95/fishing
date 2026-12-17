import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import sharp from 'sharp'
import { fish, items, lakes, lengths, scenery, strengths } from '../src/data/catalog'
import { guide } from '../src/data/guide'
const registry = JSON.parse(readFileSync('ASSETS.json', 'utf8')) as {
  file: string
  width: number
  height: number
}[]
const files = registry.map((r) => r.file)
it('реестр содержит всю игровую графику и правильные размеры', async () => {
  expect(new Set(files).size).toBe(files.length)
  expect(files.slice().sort()).toEqual(
    readdirSync('public/assets', { recursive: true, encoding: 'utf8' })
      .filter((x) => /\.(webp|png)$/.test(x))
      .sort(),
  )
  for (const r of registry) {
    const m = await sharp('public/assets/' + r.file).metadata()
    expect([m.width, m.height]).toEqual([r.width, r.height])
  }
})
it('у каждого места, вида и товара есть графика и параметры', () => {
  for (const lake of lakes) {
    const id = scenery[lake.id]
    for (const name of [id, id === 'shore' ? 'water' : id + '-water'])
      expect(files).toContain('environments/' + name + '.webp')
    expect(lake.speciesIds.length).toBeGreaterThan(0)
  }
  for (const i of items) if (i.id !== 'free') expect(files).toContain('equipment/' + i.id + '.webp')
  for (const f of fish) {
    expect(files).toContain('fish/' + f.id + '.webp')
    expect(guide[f.id][0]).toBeTruthy()
    expect(lengths[f.id][1]).toBeGreaterThan(lengths[f.id][0])
    expect(items.some((i) => i.type === 'bait' && strengths[f.id][i.id] > 0)).toBe(true)
  }
})
it('для каждого игрового вида сверено научное название с GBIF', () => {
  const { records } = JSON.parse(readFileSync('data/taxonomy_review.json', 'utf8'))
  expect(Object.keys(records).sort()).toEqual(fish.map((f) => f.id).sort())
  for (const f of fish) {
    expect(records[f.id].scientificName).toBe(guide[f.id][0])
    expect(records[f.id].gbif).toMatch(/^https:\/\/www\.gbif\.org\/species\/\d+$/)
  }
})
