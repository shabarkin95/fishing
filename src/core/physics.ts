import { clamp, depth, distance, dt, random, shore, pondLength, type Game } from './model'
import { item, species, eco } from '../data/catalog'
export const hazard = (p: number, seconds = dt) => 1 - (1 - p) ** seconds
export const risk = (t: number) => (t >= 1 ? 0.2 : t >= 0.95 ? 0.05 : t >= 0.9 ? 0.005 : 0)
// Keep scaling stamina past one kilogram.
export const endurance = (kg: number) => 1.35 + 1.65 * Math.sqrt(clamp((kg - 0.1) / 0.9, 0, 4))
// Start the run while the float dives. The same velocity carries into the fight.
export function takeBait(s: Game) {
  const r = s.rig,
    t = s.timer
  const size = Math.sqrt(clamp(s.plan!.catch.g / 2400))
  const side = s.stats.casts % 2 ? -1 : 1
  const turn = 3.1 + (s.seed % 103) / 65
  const across = side * (1.35 + 6.9 * size) * Math.cos(turn * t + 0.44 * Math.sin(t * 5))
  const surge = (0.6 + size * 2.35) * Math.sin((turn + 1.5) * t + 0.72)
  r.vx += (across - r.vx) * dt * 10
  r.vy += (surge - r.vy) * dt * 9
  r.y = clamp(r.y + r.vy * dt, 1.35, pondLength)
  r.x = clamp(r.x + r.vx * dt, -shore(r.y), shore(r.y))
}

export function fight(s: Game, pull: boolean) {
  const r = s.rig,
    c = s.plan!.catch,
    f = species(c.fish),
    { rod, reel, line } = s.gear
  const limits = [
    item(line).nominalKg!,
    item(rod).nominalKg! * (0.65 + 0.35 * s.health[rod]),
    item(reel).nominalKg! * (0.65 + 0.35 * s.health[reel]),
  ]
  const limit = Math.min(...limits),
    d = distance(r),
    len = Math.hypot(d, r.z),
    kg = c.g / 1000
  r.elapsed += dt
  r.next -= dt
  if (r.next <= 0) {
    // The opening run is directed away from the rod. Bursts alternate with
    // short recoveries, so that keeping a tight line pays off between runs.
    const first = r.elapsed <= dt
    const attack = first || (r.burst < 1.1 && random(s) < (f.behavior === 'bursts' ? 0.87 : 0.72))
    const turn = Math.sign(r.angle || 1) * (random(s) < 0.72 ? -1 : 1)
    r.next = first ? 1.05 + random(s) * 0.45 : 0.48 + random(s) * 0.94
    r.angle =
      turn *
      (first ? 0.32 + random(s) * 0.35 : attack ? 0.18 + random(s) * 1.13 : 1.04 + random(s) * 1.4)
    r.burst = attack ? 1.58 + random(s) * 0.61 : 0.48 + random(s) * 0.52
    if (d < 4.5 && !r.last && kg >= 0.3) {
      r.last = true
      r.burst = 2.2
      r.angle = turn * (0.37 + random(s) * 0.5)
      r.next = 0.74 + random(s) * 0.52
    }
    if (!r.snag && Math.abs(r.x) > shore(r.y) * 0.87 && random(s) < 0.14) {
      s.phase = 'SNAGGED'
      r.snag = true
      s.timer = 0
    }
  }
  if (s.phase === 'SNAGGED') {
    if (pull) s.timer = 0
    if (s.timer > 1.1) {
      if (random(s) < 0.18) return 'line'
      s.phase = 'FIGHT'
      s.timer = 0
    }
  }
  const stuck = s.phase === 'SNAGGED'
  const size = Math.sqrt(clamp(kg / 2.5))
  const fresh = 1 - 0.72 * r.fatigue
  const strength = f.power * kg ** 0.68
  const load = strength / limit
  const effort = load * r.burst * fresh
  const near = clamp((7 - d) / 5)
  const nx = r.x / Math.max(0.05, d),
    ny = r.y / Math.max(0.05, d)
  const radial = r.vx * nx + r.vy * ny
  // The brake retains accumulated load while winding, even on an inward turn.
  // Outward runs and weak gear make it rise faster. Releasing bleeds it off.
  const fighting = kg >= 0.22
  const winding =
    clamp((kg - 0.1) / 0.32, 0.35, 1) *
    (0.045 +
      Math.min(0.83, 0.34 * load ** 0.87) * (0.51 + 0.49 * fresh) * (0.68 + 0.32 * r.burst) +
      0.08 * Math.max(0, radial))
  const ceiling = fighting ? 1.12 : 0.45 + size * 0.95
  const release = 0.96 + 0.32 * r.tension - 0.22 * clamp(effort / 3)
  r.tension = pull
    ? Math.max(r.tension, Math.min(ceiling, r.tension + dt * winding))
    : Math.max(0, r.tension - dt * release)
  r.weak = (['line', 'rod', 'reel'] as const)[limits.indexOf(limit)]

  // Steering uses the seeded, persistent heading. A hard run can pull line
  // off the spool even when the angler is winding.
  const run = r.burst > 1.5
  const dash = (0.48 + Math.min(1.59, size * 2.65)) * fresh * (1 + near * 0.4)
  const outward = Math.cos(r.angle) * dash * (run ? 1.43 : 0.84) * (0.64 + 0.36 * clamp(load))
  const across = Math.sin(r.angle) * (0.72 + size * 5.25) * (0.25 + 0.75 * fresh) * (1 + near * 0.32)
  const toward = stuck
    ? 0
    : (pull
        ? (item(reel).reelSpeedMps! * 4.35) / (1 + 0.19 * Math.min(run ? 4 : 1.15, effort))
        : 0.43) * clamp(r.tension * 4, 0.25, 1)
  const counter = run
    ? Math.max(0, Math.sin(r.next * 5.6)) ** 2 *
      1.6 *
      clamp((kg - 0.16) / 0.25) *
      clamp((1.45 - kg) / 0.8) *
      fresh
    : 0
  const drive = outward + counter - toward - (run ? 0 : clamp(load - 1) * 0.52)
  r.vx += ((stuck ? 0 : nx * drive + ny * across) - r.vx) * dt * 6.8
  r.vy += ((stuck ? 0 : ny * drive - nx * across) - r.vy) * dt * 6.8
  r.y = clamp(r.y + dt * r.vy, 0.08, pondLength)
  r.x = clamp(r.x + dt * r.vx, -shore(r.y), shore(r.y))
  r.z = clamp(
    r.z + dt * (Math.min(0.83, effort * 0.29) * clamp((d - 1) / 3) - toward * 0.54),
    0.06,
    depth(r),
  )
  const old = r.line
  const span = Math.hypot(distance(r), r.z)
  const slack = Math.max(0, old - len)
  r.line = clamp(span - 0.54 * r.tension + Math.max(0, slack - (pull ? dt * 3 : 0)), 0.14, 44)
  r.spin += (old - r.line) * 3.2
  r.slack = r.tension < 0.15 ? r.slack + dt : 0
  const drain = (f.fatigueRate * clamp(r.tension * 2) * (0.67 + 0.8 * r.burst)) / endurance(kg)
  r.fatigue = clamp(r.fatigue + dt * (r.slack > 2 ? -0.01 : drain))
  if (r.tension > 0.8) {
    const strain = limit * r.tension
    s.health[rod] = clamp(s.health[rod] - (dt * 0.005 * strain) / limits[1])
    s.health[reel] = clamp(s.health[reel] - (dt * 0.008 * strain) / limits[2])
  }
  if (s.health[rod] === 0) return 'rod'
  if (s.health[reel] === 0) return 'reel'
  if (r.slack > 2 && random(s) < hazard(0.32)) return 'lost'
  if (r.tension >= 0.9 && random(s) < hazard(risk(r.tension))) {
    const weights = [
      (limit / limits[0]) ** 4,
      0.7 * (limit / limits[1]) ** 4,
      0.25 * (limit / limits[2]) ** 4,
    ]
    const n = random(s) * weights.reduce((a, b) => a + b)
    return n < weights[0] ? 'line' : n < weights[0] + weights[1] ? 'rod' : 'reel'
  }
  if (!stuck && distance(r) <= eco.catchZoneM && r.z < 0.45 && r.tension >= 0.15) return 'caught'
}
