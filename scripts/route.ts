import { initial } from '../src/core/model'
import { cast, tick, hook, cancel, emptyWait } from '../src/core/fishing'
import { settle, buy, equip, repair } from '../src/core/economy'
import { travel } from '../src/core/progress'
import { lakes } from '../src/data/catalog'
import { validate } from '../src/storage/profile'
for (const lake of lakes) {
  const results = [15, 45, 120].map((minutes) => ({
    minutes,
    catches: 0,
    coins: 0,
    stars: 0,
    broken: 0,
    quests: 0,
    maintenance: 0,
  }))
  const runs = 20
  for (let run = 0; run < runs; run++) {
    const s = initial(511 + run)
    s.starCents = lake.unlockStars * 100
    travel(s, lake.id)
    let t = 0
    let maintenance = 0
    for (const result of results) {
      while (t < result.minutes * 60) {
        for (const kind of ['rod', 'reel'] as const) {
          const id = s.gear[kind]
          const balance = s.coins
          if (s.health[id] <= 0.8 && repair(s, id)) maintenance += balance - s.coins
        }
        if (!s.stock.bait_03 && buy(s, 'bait_03')) equip(s, 'bait_03')
        if (!cast(s)) throw Error('Cast failed')
        const p = s.plan!
        t += 1 + (p.wait < 0 ? emptyWait : p.wait) + p.nibble + 0.55
        if (p.fake && p.wait >= 0) t += p.wait + p.nibble
        if (p.wait < 0) {
          s.phase = 'WAIT'
          s.timer = emptyWait
          tick(s)
          continue
        }
        s.phase = 'BITE'
        hook(s)
        let pull = true
        for (let k = 0; k < 7200 && ['FIGHT', 'SNAGGED'].includes(s.phase); k++) {
          if (k % 9 === 0) {
            if (s.rig.tension >= 0.8 || String(s.phase) === 'SNAGGED') pull = false
            else if (s.rig.tension < 0.39) pull = true
          }
          tick(s, pull)
        }
        t += s.rig.elapsed + 3
        if (!settle(s, s.coins < 30 ? 'coins' : 'starCents', s.stats.casts)) cancel(s, true)
      }
      validate(s)
      result.catches += s.stats.caught / runs
      result.coins += s.coins / runs
      result.stars += s.starCents / (100 * runs)
      result.broken += s.stats.breaks / runs
      result.quests += s.journal.completed / runs
      result.maintenance += maintenance / runs
    }
  }
  console.log(
    lake.name,
    JSON.stringify(results, (_, v) => (typeof v === 'number' ? +v.toFixed(2) : v)),
  )
}
