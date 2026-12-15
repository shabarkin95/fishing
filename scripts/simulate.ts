import { initial } from '../src/core/model'
import { cast, tick, hook, cancel, emptyWait } from '../src/core/fishing'
import { settle, buy, equip } from '../src/core/economy'
for (const minutes of [15, 45, 120]) {
  let n = 0,
    cost = 0,
    wins = 0,
    income = 0,
    broken = 0
  const first: number[] = [],
    upgrade: number[] = []
  for (let i = 0; i < 1000; i++) {
    const s = initial(20261214 + i)
    let t = 0,
      reel = true
    while (t < 60 * minutes) {
      if (!s.stock.bait_03 && buy(s, 'bait_03')) {
        cost += 10
        equip(s, 'bait_03')
      }
      cast(s)
      n++
      const p = s.plan!
      t += 1 + (p.wait < 0 ? emptyWait : p.wait) + p.nibble + 0.55
      if (p.fake && p.wait >= 0) {
        s.phase = 'NIBBLE'
        s.timer = p.nibble
        tick(s)
        t += p.wait + p.nibble
      }
      if (p.wait < 0) {
        s.phase = 'WAIT'
        s.timer = emptyWait
        tick(s)
        continue
      }
      if (t > minutes * 60) break
      s.phase = 'BITE'
      hook(s)
      while (['FIGHT', 'SNAGGED'].includes(s.phase) && s.rig.elapsed < 120) {
        if (s.rig.tension > 0.84 || (s.phase as string) === 'SNAGGED') reel = false
        else if (s.rig.tension < 0.42) reel = true
        tick(s, reel)
      }
      t += s.rig.elapsed + 3
      if (settle(s, 'coins', s.stats.casts)) {
        if (s.stats.caught === 1) first.push(t)
        if (s.coins >= 120 && !s.stock.float_02) {
          upgrade.push(t)
          buy(s, 'float_02')
          equip(s, 'float_02')
        }
      } else cancel(s, true)
    }
    wins += s.stats.caught
    income += s.stats.coins
    broken += s.stats.breaks
  }
  const q = (a: number[]) =>
    [0.1, 0.5, 0.9].map((p) => Math.round(a.sort((a, b) => a - b)[Math.floor(p * a.length)]))
  console.log({
    minutes,
    n,
    wins,
    broken,
    cost,
    income,
    netPerMin: (income - cost) / 1000 / minutes,
    first: q(first),
    upgrade: q(upgrade),
    upgrades: upgrade.length,
  })
}
