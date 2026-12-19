import { periods, skies } from '../core/conditions'
import { pearls } from '../data/pearls'
import { version } from '../../package.json'
import { z } from 'zod'
import { eco, lakes, item, items, kinds, species } from '../data/catalog'
import {
  type Game,
  journal,
  initial,
  initialConditions,
  initialShore,
  initialTournament,
  water,
} from '../core/model'
import { valid } from '../core/fishing'
import { wheelWindowMs } from '../core/progress'
import { netLife } from '../core/shore'
import { botNames } from '../core/tournament'
const uint = z.int().nonnegative(),
  positive = z.number().nonnegative(),
  frac = positive.max(1)
const specimen = z.object({
  id: uint,
  fish: z.string().refine((id) => !!species(id)),
  g: uint.positive().max(25000),
  cm: uint.positive().max(150),
  rarity: uint.max(3),
  pearl: z.literal(true).optional(),
})
const template = initial(1)
const exact = <T>(t: Record<string, unknown>, schema: z.ZodType<T>) =>
  z.strictObject(Object.fromEntries(Object.keys(t).map((k) => [k, schema])))
const options = z
  .strictObject(
    Object.fromEntries(
      Object.entries(template.settings).map(([k, v]) => [
        k,
        typeof v === 'boolean' ? z.boolean() : uint.max(100),
      ]),
    ),
  )
  .extend({ radio: uint.max(100).default(template.settings.radio) })
const place = z.string().refine((id) => lakes.some((l) => l.id === id))
const level = z.union([z.literal(0), z.literal(1), z.literal(2)])
const botId = uint.max(botNames.length - 1)
const score = z.strictObject({ grams: uint, count: uint, biggest: uint.max(25000) })
const tournament = z
  .object({
    nextEntryAt: uint.default(0),
    round: z
      .strictObject({
        start: positive,
        end: positive,
        level,
        place,
        fee: uint,
        seed: uint.max(4294967295),
        player: score,
        bots: z
          .array(
            z.strictObject({
              id: botId,
              fish: z.array(z.strictObject({ at: positive, g: uint.positive().max(25000) })).max(150),
            }),
          )
          .length(botNames.length),
      })
      .nullable(),
    result: z
      .strictObject({
        status: z.enum(['finished', 'forfeit']),
        level,
        place,
        fee: uint,
        rows: z
          .array(
            score.extend({
              id: z
                .int()
                .min(-1)
                .max(botNames.length - 1),
              rank: uint.max(10),
              prize: uint,
            }),
          )
          .max(10),
      })
      .nullable(),
  })
  .default(initialTournament)
const trophy = specimen.extend({
  date: uint.max(8640000000000000),
  seconds: uint,
  place,
  gear: exact(template.gear, z.string()),
})
const book = z
  .strictObject({
    seed: uint.max(4294967295),
    place,
    open: z.array(place).min(1).max(lakes.length),
    last: uint,
    completed: uint,
    reward: z
      .string()
      .max(100)
      .regex(/^[^<>&]*$/),
    day: uint.max(100000000).optional(),
    wheelResetAt: uint.max(8640000000000000).optional(),
    spins: uint.max(eco.wheel.spinsPerWindow),
    prize: z
      .int()
      .min(-1)
      .max(eco.wheel.rewards.length - 1),
    kits: uint,
    coupons: uint,
    tasks: z
      .array(z.object({ fish: z.string().refine((id) => !!species(id)), count: uint.max(4) }))
      .length(3),
    trophies: z.record(z.string(), trophy.extend({ rarity: uint.min(2).max(3) })),
    pearls: z.record(place, trophy.extend({ pearl: z.literal(true) })).default({}),
  })
  .transform(({ day, wheelResetAt, ...record }) => {
    if (wheelResetAt !== undefined) return { ...record, wheelResetAt }
    // Daily-wheel rewards are already in the balance. Retain the remaining
    // attempts, for no longer than the new window, and discard the old sector.
    const now = Date.now()
    const midnight = ((day ?? 0) + 1) * 86400000
    const deadline = record.spins && midnight > now ? Math.min(midnight, now + wheelWindowMs) : 0
    return { ...record, prize: -1, spins: deadline ? record.spins : 0, wheelResetAt: deadline }
  })
const payload = z.strictObject({
  journal: book.optional(),
  tournament,
  shore: z
    .strictObject({
      net: z.strictObject({
        used: positive.max(netLife),
        setAt: positive.nullable(),
        seed: uint.max(4294967295),
      }),
      fly: z.strictObject({ next: positive, seed: uint.max(4294967295) }),
    })
    .optional(),
  conditions: z
    .strictObject({
      clock: z.enum(['auto', ...periods]),
      sky: z.enum(['auto', ...skies]),
      seed: uint.max(4294967295),
    })
    .optional(),
  seed: uint.max(4294967295),
  phase: z.enum(['AIM', 'CASTING', 'WAIT', 'NIBBLE', 'BITE', 'FIGHT', 'SNAGGED', 'CAUGHT']),
  timer: positive,
  time: positive,
  rig: z.strictObject({
    x: z.number(),
    y: positive,
    z: positive.max(5),
    vx: z.number().min(-20).max(20),
    vy: z.number().min(-20).max(20),
    angle: z.number(),
    burst: positive.max(2.2),
    next: z.number(),
    fatigue: frac,
    tension: positive.max(100),
    line: positive.max(44),
    slack: positive,
    slackLimit: positive.max(14).default(0),
    elapsed: positive,
    spin: z.number(),
    last: z.boolean(),
    snag: z.boolean(),
    weak: z.enum(kinds),
  }),
  plan: z
    .object({
      catch: specimen,
      wait: z.number().min(-1).max(300),
      window: positive.max(6),
      nibble: positive.max(3),
      fake: z.boolean(),
    })
    .nullable(),
  message: z.string().max(100),
  record: z.boolean(),
  reelOverloads: z
    .strictObject({
      reel: z.string().refine((id) => item(id)?.type === 'reel'),
      times: z.array(positive).min(1).max(3),
    })
    .nullable()
    .default(null),
  coins: uint,
  starCents: uint,
  cigarettes: uint.default(0),
  puffs: uint.max(4).default(0),
  gear: exact(template.gear, z.string()),
  stock: z.preprocess(
    (v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? {
            ...Object.fromEntries(
              Object.keys(template.stock)
                .filter((id) => /^(rod|reel|float|line)_0[34]$|^bait_(02|05|08|09|10)$/.test(id))
                .map((id) => [id, 0]),
            ),
            ...v,
          }
        : v,
    exact(template.stock, uint),
  ),
  health: z.preprocess(
    (v) =>
      v && typeof v === 'object' && !Array.isArray(v)
        ? { rod_03: 1, rod_04: 1, reel_03: 1, reel_04: 1, ...v }
        : v,
    exact(template.health, frac),
  ),
  stats: exact(template.stats, uint),
  records: z.record(z.string(), specimen.extend({ count: uint.positive(), place: place.optional() })),
  ledger: z.array(z.string().max(60)).max(128),
  settings: options,
})
export function validate(data: unknown) {
  const s = payload.parse(data) as Game
  const bad = () => {
    throw Error('Недопустимые данные сохранения')
  }
  s.journal ??= journal(s.seed)
  s.conditions ??= initialConditions(s.seed)
  s.shore ??= initialShore(s.seed, s.time)
  if (s.shore.net.setAt !== null && s.shore.net.setAt > s.time) bad()
  if (s.reelOverloads?.times.some((time, i, times) => time > s.time || (i > 0 && times[i - 1] > time)))
    bad()
  const j = s.journal
  const round = s.tournament.round
  const result = s.tournament.result
  if (
    round &&
    (round.place !== j.place ||
      round.start > s.time ||
      round.end <= round.start ||
      new Set(round.bots.map(({ id }) => id)).size !== botNames.length ||
      round.bots.some(({ fish }) => fish.some(({ at }) => at > round.end - round.start + 1e-8)))
  )
    bad()
  if (
    result &&
    (result.status === 'finished'
      ? new Set(result.rows.map(({ id }) => id)).size !== botNames.length + 1
      : result.rows.length !== 0)
  )
    bad()
  if (
    !j.open.includes('loc_01') ||
    !j.open.includes(j.place) ||
    new Set(j.open).size !== j.open.length ||
    new Set(j.tasks.map((t) => t.fish)).size !== 3 ||
    j.tasks.some((t) => !lakes.some((l) => j.open.includes(l.id) && l.speciesIds.includes(t.fish)))
  )
    bad()
  for (const [id, t] of Object.entries(j.trophies))
    if (t.fish !== id || !j.open.includes(t.place) || kinds.some((k) => item(t.gear[k])?.type !== k))
      bad()
  for (const [id, t] of Object.entries(j.pearls))
    if (
      t.place !== id ||
      !j.open.includes(id) ||
      t.fish !== pearls[id]?.fish ||
      t.g !== pearls[id].g ||
      kinds.some((k) => item(t.gear[k])?.type !== k)
    )
      bad()
  if (!water(s.rig) || (s.phase === 'AIM') !== !s.plan || (s.phase === 'AIM' && !valid(s, s.rig))) bad()
  for (const k of kinds) {
    const id = s.gear[k]
    if (
      item(id)?.type !== k ||
      !s.stock[id] ||
      (s.health[id] === 0 && !(k === 'reel' && s.phase === 'AIM'))
    )
      bad()
  }
  const count = Object.entries(s.records).reduce((n, [id, c]) => {
    if (id !== c.fish) bad()
    return n + c.count
  }, 0)
  if (count !== s.stats.caught || s.stats.caught > s.stats.hooks || s.stats.hooks > s.stats.casts) bad()
  if (s.plan) {
    const c = s.plan.catch,
      f = species(c.fish)
    if (
      c.id !== s.stats.casts ||
      (c.pearl && (pearls[j.place]?.fish !== c.fish || pearls[j.place]?.g !== c.g)) ||
      c.g < f.minWeightKg * 1000 ||
      c.g > f.maxWeightKg * 1000 ||
      s.ledger.includes('done/' + c.id)
    )
      bad()
    if (s.phase === 'CAUGHT' && (!s.records[c.fish] || !s.ledger.includes('catch/' + c.id))) bad()
  }
  return s
}
const canonical = (obj: unknown): string =>
  obj && typeof obj === 'object'
    ? Array.isArray(obj)
      ? '[' + obj.map(canonical).join(',') + ']'
      : '{' +
        Object.keys(obj)
          .sort()
          .map((k) => JSON.stringify(k) + ':' + canonical((obj as Record<string, unknown>)[k]))
          .join(',') +
        '}'
    : JSON.stringify(obj)
async function checksum(s: unknown) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(s)))
  return [...new Uint8Array(hash)].map((x) => x.toString(16).padStart(2, '0')).join('')
}
export type Snap = { profileId: string; savedAt: string; revision: number; payload: Game }
export async function pack(s: Snap) {
  return JSON.stringify({
    ...s,
    schemaVersion: 1,
    gameVersion: version,
    checksum: await checksum(s.payload),
  })
}
export async function unpack(file: Blob): Promise<Snap> {
  if (file.size > 5e6) throw Error('Файл больше 5 МБ')
  const e = z
    .object({
      profileId: z.uuid(),
      savedAt: z.iso.datetime(),
      revision: uint,
      schemaVersion: z.literal(1),
      gameVersion: z.string(),
      payload: z.unknown(),
      checksum: z.string(),
    })
    .parse(JSON.parse(await file.text()))
  const s = validate(e.payload)
  if ((await checksum(e.payload)) !== e.checksum) throw Error('Контрольная сумма не совпала')
  return { profileId: e.profileId, revision: e.revision, payload: s, savedAt: e.savedAt }
}
export class Profile {
  db!: IDBDatabase
  readonly key: string
  current: Snap

  constructor(testMode = false) {
    this.key = 'pond:' + location.pathname.replace(/index.html$/, '') + (testMode ? ':test' : '')
    const payload = initial(crypto.getRandomValues(new Uint32Array(1))[0])
    if (testMode) {
      payload.journal.open = lakes.map(({ id }) => id)
      for (const { id, type, qty } of items) {
        payload.stock[id] = type === 'bait' ? Math.max(50, qty) : type === 'line' ? 10 : 1
      }
      payload.coins = 50000
      payload.starCents = 100000
    }
    this.current = {
      profileId: crypto.randomUUID(),
      savedAt: new Date().toISOString(),
      revision: 0,
      payload,
    }
  }
  async open() {
    this.db = await new Promise<IDBDatabase>((ok, fail) => {
      const req = indexedDB.open(this.key, 1)
      req.onupgradeneeded = () => req.result.createObjectStore('snap')
      req.onsuccess = () => ok(req.result)
      req.onerror = () => fail(req.error)
    })
    let s = await this.read('main')
    if (s) {
      try {
        s.payload = validate(s.payload)
      } catch {
        const backup = await this.read('previous')
        if (!backup) throw Error('Нет резервной копии')
        backup.payload = validate(backup.payload)
        s = { ...backup, revision: s.revision }
      }
      this.current = s
    }
    return this.current.payload
  }
  read(key: string) {
    return new Promise<Snap | undefined>((ok, fail) => {
      const r = this.db.transaction('snap').objectStore('snap').get(key)
      r.onsuccess = () => ok(r.result)
      r.onerror = () => fail(r.error)
    })
  }
  save(s: Game, imported?: Snap) {
    const prev = this.current
    const next = {
      profileId: imported?.profileId ?? prev.profileId,
      revision: prev.revision + 1,
      savedAt: new Date().toISOString(),
      payload: structuredClone(s),
    }
    this.current = next
    return new Promise<void>((ok, fail) => {
      const t = this.db.transaction('snap', 'readwrite'),
        store = t.objectStore('snap'),
        r = store.get('main')
      r.onsuccess = () => {
        if ((r.result?.revision ?? 0) !== prev.revision) {
          t.abort()
          return
        }
        if (r.result) {
          store.put(r.result, 'previous')
          if (imported) store.put(r.result, 'backup')
        }
        store.put(next, 'main')
      }
      t.oncomplete = () => ok()
      t.onabort = () => fail(Error('Сохранение недоступно или изменено в другой вкладке'))
    })
  }
}
