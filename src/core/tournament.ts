import { eco } from '../data/catalog'
import { random, type Game } from './model'

export const levels = [
  { title: 'Любительский', fee: 45, split: [50, 30, 20], fish: 5, grams: 1200, gear: 1 },
  { title: 'Профессиональный', fee: 90, split: [52, 30, 18], fish: 7, grams: 1800, gear: 2 },
  { title: 'Экспертный', fee: 170, split: [55, 30, 15], fish: 9, grams: 2500, gear: 3 },
] as const
export const tournamentDuration = (eco.dayLengthSec * 3) / 24
export const botNames = [
  'Борис Ветров',
  'Иван Седов',
  'Михаил Рыбаков',
  'Артём Соколов',
  'Николай Кузнецов',
  'Олег Орлов',
  'Дмитрий Лебедев',
  'Анна Волкова',
  'Ирина Белова',
] as const

export const entryCooldownMs = 10 * 60 * 1000

export type Level = 0 | 1 | 2
export type Tier = (typeof levels)[Level]
export type Score = { grams: number; count: number; biggest: number }
export type FishEvent = { at: number; g: number }
export type TournamentBot = { id: number; fish: FishEvent[] }
type Standing = Score & { id: number; rank: number; prize: number }
type Round = {
  level: Level
  place: string
  start: number
  end: number
  fee: number
  seed: number
  player: Score
  bots: TournamentBot[]
}
export type TournamentResult = {
  status: 'finished' | 'forfeit'
  level: Level
  place: string
  fee: number
  rows: Standing[]
}
export type TournamentState = {
  nextEntryAt: number
  round: Round | null
  result: TournamentResult | null
}

const emptyScore = (): Score => ({ grams: 0, count: 0, biggest: 0 })
export const isLevel = (n: number): n is Level => n === 0 || n === 1 || n === 2
export const recommendedClass = (tier: Tier, place: string) =>
  tier.gear === 3 && place === 'loc_05' ? 4 : tier.gear
export const eligible = (score: Score, tier: Tier) =>
  score.grams >= tier.grams && score.count >= tier.fish
export const compareScores = (a: Score, b: Score) =>
  b.grams - a.grams || b.count - a.count || b.biggest - a.biggest

export const tournamentTime = (seconds: number) => {
  const remaining = Math.max(0, Math.ceil(seconds - 1e-8))
  return Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0')
}

export function canEnter(s: Game, level: Level, place: string, now = Date.now()) {
  return (
    s.phase === 'AIM' &&
    s.shore.net.setAt === null &&
    s.health[s.gear.reel] > 0 &&
    !s.tournament.round &&
    now >= s.tournament.nextEntryAt &&
    s.journal.open.includes(place) &&
    s.coins >= levels[level].fee
  )
}

export function enterTournament(
  s: Game,
  level: Level,
  place: string,
  seed: number,
  bots: TournamentBot[],
) {
  if (!canEnter(s, level, place) || bots.length !== botNames.length) return false
  const { fee } = levels[level]
  s.coins -= fee
  s.journal.place = place
  s.tournament.round = {
    start: s.time,
    end: s.time + tournamentDuration,
    level,
    place,
    fee,
    seed,
    bots,
    player: emptyScore(),
  }
  return true
}

function addFish(score: Score, grams: number) {
  score.grams += grams
  score.biggest = Math.max(score.biggest, grams)
  score.count++
}

export function tournamentCatch(s: Game, grams: number) {
  const r = s.tournament.round
  if (r && s.journal.place === r.place && s.time <= r.end + 1e-8) addFish(r.player, grams)
}

export function standings(s: Game, awards = false): Standing[] {
  const r = s.tournament.round
  if (!r) return []
  const tier = levels[r.level]
  const elapsed = Math.min(s.time, r.end) - r.start
  const entries = [
    { id: -1, ...r.player },
    ...r.bots.map(({ id, fish }) => {
      const score = emptyScore()
      for (const event of fish) if (event.at <= elapsed + 1e-8) addFish(score, event.g)
      return { id, ...score }
    }),
  ]
  const seededTie = (id: number) => random({ seed: (r.seed ^ Math.imul(id + 2, 0x726ab3a5)) >>> 0 })
  entries.sort(
    (a, b) =>
      Number(eligible(b, tier)) - Number(eligible(a, tier)) ||
      compareScores(a, b) ||
      seededTie(a.id) - seededTie(b.id),
  )
  const fund = r.fee * entries.length
  const prizes = tier.split.map((pct) => Math.floor((fund * pct) / 100))
  prizes[0] += fund - prizes.reduce((sum, n) => sum + n)
  return entries.map((entry, i) => {
    const rank = eligible(entry, tier) ? i + 1 : 0
    return { ...entry, rank, prize: awards && rank ? (prizes[i] ?? 0) : 0 }
  })
}

export function finishTournament(s: Game, now = Date.now()) {
  const r = s.tournament.round
  if (!r || s.time + 1e-8 < r.end) return false
  const rows = standings(s, true)
  const prize = rows.find((row) => row.id === -1)!.prize
  s.coins += prize
  s.tournament.result = { status: 'finished', level: r.level, place: r.place, fee: r.fee, rows }
  s.tournament.nextEntryAt = now + entryCooldownMs
  s.tournament.round = null
  return true
}

export function forfeitTournament(s: Game, now = Date.now()) {
  const r = s.tournament.round
  if (!r) return false
  s.tournament.result = { status: 'forfeit', level: r.level, place: r.place, fee: r.fee, rows: [] }
  s.tournament.nextEntryAt = now + entryCooldownMs
  s.tournament.round = null
  return true
}
