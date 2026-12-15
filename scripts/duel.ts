import { initial, dt, distance } from '../src/core/model'
import { cast, hook, tick } from '../src/core/fishing'
import { equip } from '../src/core/economy'
const results = []
for (const [g, id] of [
  [85, 'fish_001'],
  [250, 'fish_006'],
  [450, 'fish_010'],
  [1000, 'fish_010'],
  [2500, 'fish_010'],
  [4000, 'fish_021'],
] as const) {
  for (const strong of [false, true]) {
    for (const technique of ['hold', 'release']) {
      const times: number[] = [],
        escapes: number[] = [],
        wear: number[] = []
      let broken = 0,
        stalled = 0,
        red = 0,
        gave = 0,
        switches = 0,
        retreat = 0,
        lateral = 0,
        turns = 0
      for (let i = 0; i < 100; i++) {
        const s = initial(100 + i)
        if (strong)
          for (const id of ['rod_02', 'line_02', 'reel_02']) {
            s.stock[id] = 1
            equip(s, id)
          }
        cast(s)
        Object.assign(s.plan!.catch, { g, fish: id })
        s.phase = 'BITE'
        hook(s)
        let pull = true,
          spent = 0,
          t = 0,
          lastDirection = 0
        while (['FIGHT', 'SNAGGED'].includes(s.phase) && t < 120) {
          const r = s.rig
          if (Math.round(t / dt) % 9 === 0 && technique === 'release') {
            if (pull && (r.tension >= 0.8 || (s.phase as string) === 'SNAGGED')) {
              pull = false
              switches++
            } else if (r.tension < 0.39 && (s.phase as string) !== 'SNAGGED') pull = true
          }
          const d = distance(r),
            x = r.x,
            load = r.tension
          tick(s, pull)
          t += dt
          if (r.tension >= 0.9) spent += dt
          if (distance(r) > d) gave += distance(r) - d
          if (pull && r.tension < load) throw Error('Натяжение упало при намотке')
          if (pull) retreat += Math.max(0, distance(r) - d)
          lateral += Math.abs(x - r.x)
          if (Math.abs(r.vx) > 0.3) {
            if (lastDirection * r.vx < 0) turns++
            lastDirection = r.vx
          }
        }
        if (s.stats.caught) {
          times.push(t)
          wear.push(s.rig.fatigue)
        } else if (t >= 120) stalled++
        else escapes.push(t)
        broken += s.stats.breaks
        red += spent
      }
      const median = (a: number[]) =>
        +(a.sort((x, y) => x - y)[Math.floor(a.length / 2)] || 0).toFixed(1)
      results.push({
        g,
        gear: strong ? 2 : 0.5,
        technique,
        land: times.length,
        broken,
        stalled,
        sec: median(times),
        fatigue: median(wear),
        red: +(red / 100).toFixed(2),
        away: +(gave / 100).toFixed(2),
        rests: switches / 100,
        turns: turns / 100,
        lateral: +(lateral / 100).toFixed(2),
        retreatOnPull: +(retreat / 100).toFixed(2),
      })
    }
  }
}
console.table(results)
