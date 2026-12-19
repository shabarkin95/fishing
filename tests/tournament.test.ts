import { expect, it } from 'vitest'
import { cast, hook, tick } from '../src/core/fishing'
import { initial } from '../src/core/model'
import { deployNet, liftNet } from '../src/core/shore'
import {
  enterTournament,
  canEnter,
  finishTournament,
  forfeitTournament,
  standings,
  tournamentCatch,
  tournamentDuration,
  tournamentTime,
} from '../src/core/tournament'
import { prepareBots } from '../src/core/tournament-bots'
import { validate } from '../src/storage/profile'

const opponents = Array.from({ length: 9 }, (_, id) => ({
  id,
  fish: Array.from({ length: 5 }, (_, i) => ({ at: 20 + i, g: 250 })),
}))

it('списывает взнос один раз, тикает от игрового времени и теряет взнос при выходе', () => {
  const s = initial(137)
  expect(enterTournament(s, 0, 'loc_02', 20, opponents)).toBe(false)
  expect(enterTournament(s, 1, 'loc_01', 20, opponents)).toBe(false)
  expect(enterTournament(s, 0, 'loc_01', 20, opponents)).toBe(true)
  expect(enterTournament(s, 0, 'loc_01', 20, opponents)).toBe(false)
  expect(s.coins).toBe(5)
  const { end } = s.tournament.round!
  expect(tournamentTime(end - s.time)).toBe('5:00')
  s.time = 60.25
  expect(tournamentTime(end - s.time)).toBe('4:00')
  expect(finishTournament(s)).toBe(false)
  const saved = validate(s)
  expect(forfeitTournament(saved)).toBe(true)
  expect(forfeitTournament(saved)).toBe(false)
  expect(saved.tournament.result?.status).toBe('forfeit')
  expect(saved.tournament.result?.fee).toBe(45)
  expect(saved.tournament.round).toBeNull()
  expect(saved.coins).toBe(5)
  expect(validate(saved)).toEqual(saved)
})

it('считает вываженную рыбу и поднятую сеть ровно один раз', () => {
  const s = initial(23)
  expect(enterTournament(s, 0, 'loc_01', 42, opponents)).toBe(true)
  expect(deployNet(s)).toBe(true)
  expect(cast(s)).toBe(true)
  s.phase = 'BITE'
  hook(s)
  Object.assign(s.rig, { x: 0.05, y: 0.28, z: 0.1, angle: Math.PI, vx: 0, vy: -0.5, next: 3 })
  for (let i = 0; i < 30 && String(s.phase) === 'FIGHT'; i++) tick(s, true)
  expect(s.phase).toBe('CAUGHT')
  expect(s.tournament.round?.player).toEqual({
    grams: s.plan!.catch.g,
    count: 1,
    biggest: s.plan!.catch.g,
  })
  s.phase = 'AIM'
  s.time = 90
  const raised = liftNet(s)!
  expect(raised.haul.length).toBeGreaterThan(0)
  expect(s.tournament.round?.player.count).toBe(raised.haul.length + 1)
  expect(liftNet(s)).toBeNull()
  expect(s.tournament.round?.player.count).toBe(raised.haul.length + 1)
})

it('выплачивает приз в призовом зачёте однократно, тяжёлые две рыбы не побеждают', () => {
  for (const count of [2, 5]) {
    const s = initial(453)
    enterTournament(s, 0, 'loc_01', 10, opponents)
    for (let i = 0; i < count; i++) tournamentCatch(s, 5000)
    s.time = tournamentDuration
    expect(finishTournament(s)).toBe(true)
    const result = s.tournament.result!
    expect(result.rows).toHaveLength(10)
    expect(result.rows.reduce((total, entry) => total + entry.prize, 0)).toBe(450)
    expect(result.rows.find(({ id }) => id === -1)?.rank).toBe(count === 2 ? 0 : 1)
    expect(s.coins).toBe(count === 2 ? 5 : 230)
    const committed = validate(s)
    expect(finishTournament(committed)).toBe(false)
    expect(committed.coins).toBe(s.coins)
  }
})

it('расписание ботов готовится заранее и их рыба появляется по таймеру', () => {
  const s = initial(23)
  const roster = prepareBots(s, 0, 'loc_01', 453122)
  expect(prepareBots(s, 0, 'loc_01', 453122)).toEqual(roster)
  expect(new Set(roster.map(({ id }) => id)).size).toBe(9)
  expect(enterTournament(s, 0, 'loc_01', 453122, roster)).toBe(true)
  expect(standings(s).every(({ count }) => count === 0)).toBe(true)
  s.time = tournamentDuration / 2
  expect(standings(s).some(({ count }) => count > 0)).toBe(true)
  expect(validate(s)).toEqual(s)
})

it('старому сохранению добавляется пустой раздел турнира', () => {
  const { tournament, ...old } = initial(932)
  expect(validate(old).tournament).toEqual(tournament)
})

it('отсчитывает новый допуск от завершения по реальным часам после загрузки', () => {
  for (const endRound of [finishTournament, forfeitTournament]) {
    const s = initial(23)
    s.coins = 500
    enterTournament(s, 0, 'loc_01', 23, opponents)
    s.time = tournamentDuration
    const now = 1760000000000
    expect(endRound(s, now)).toBe(true)
    const restored = validate(s)
    expect(canEnter(restored, 0, 'loc_01', now + 599999)).toBe(false)
    expect(canEnter(restored, 0, 'loc_01', now + 600000)).toBe(true)
  }
})
