import {
  clamp,
  depth,
  distance,
  dt,
  random,
  shore,
  pondLength,
  landingDistance,
  type Game,
} from './model'
import { item, species } from '../data/catalog'
export const hazard = (p: number, seconds = dt) => 1 - (1 - p) ** seconds
export const risk = (t: number) => (t >= 1 ? 0.2 : t >= 0.95 ? 0.05 : t >= 0.9 ? 0.005 : 0)
const overloadWindow = 120
const reelFailureChance = 0.04

function overload(s: Game, load: number) {
  const reel = s.gear.reel
  const recent =
    s.reelOverloads?.reel === reel
      ? s.reelOverloads.times.filter((time) => s.time - time <= overloadWindow)
      : []
  const chance = recent.length === 3 ? reelFailureChance : 0
  const roll = random(s)
  if (roll < chance) {
    s.reelOverloads = null
    return 'reel'
  }
  s.reelOverloads = { reel, times: [...recent, s.time].slice(-3) }
  const lineChance = clamp(risk(1) * (0.65 + load), 0.08, 0.65)
  return roll < chance + (1 - chance) * lineChance ? 'line' : 'lost'
}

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
  const size = Math.min(2.5, kg ** 0.44)
  r.elapsed += dt
  r.next -= dt
  if (r.next <= 0) {
    // Alternate runs into the pond with quieter turns along or toward the bank.
    const first = r.elapsed <= dt
    const attackChance = (f.behavior === 'bursts' ? 0.87 : 0.72) * (1 - 0.5 * r.fatigue)
    const attack = first || (r.burst < 1.1 && random(s) < attackChance)
    const turn = Math.sign(r.angle || 1) * (random(s) < 0.78 ? -1 : 1)
    r.next = first ? 0.85 + random(s) * 0.45 : 0.42 + random(s) * 0.84 + 0.22 * size
    r.angle = turn * (attack ? 0.18 + random(s) * 0.98 : 1.38 + random(s) * 1.18)
    r.burst = attack ? 1.55 + random(s) * 0.63 : 0.5 + random(s) * 0.46
    if (r.y < 3.4 && !r.last && kg >= 0.3) {
      r.last = true
      r.burst = 2.2
      r.angle = turn * (0.25 + random(s) * 0.46)
      r.next = 0.62 + random(s) * 0.42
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
      s.phase = 'FIGHT'
      s.timer = 0
    }
  }
  const stuck = s.phase === 'SNAGGED'
  const fresh = 1 - 0.77 * r.fatigue
  const strength = f.power * kg ** 0.68
  const load = strength / limit
  const effort = load * r.burst * fresh
  const near = clamp((4.5 - r.y) / 4.5)
  const nx = r.x / Math.max(0.05, d),
    ny = r.y / Math.max(0.05, d)
  // Keep the gauge smooth while the fish continues to change direction.
  const winding = (0.045 + 0.3 * load ** 0.82) * clamp(kg / 0.16, 0.55, 1)
  const release = 0.48 + 0.36 * r.tension
  r.tension = clamp(r.tension + dt * (pull ? winding : -release))
  r.weak = (['line', 'rod', 'reel'] as const)[limits.indexOf(limit)]

  // During reeling, outward thrust slows shoreward progress. Along the
  // bank the fish can still pull freely, and it can run out when released.
  const run = r.burst > 1.5
  const surge = 0.84 + 0.16 * Math.sin(r.elapsed * 7.3)
  const speed =
    (0.2 + size * 2.85) * fresh * (run ? r.burst * surge : r.burst * 0.72) * (1 + near * 0.16)
  const tow =
    pull && !stuck
      ? (item(reel).reelSpeedMps! * 4.55) / (1 + (run ? 0.3 : 0.11) * Math.min(5, effort))
      : 0
  const swimX = Math.sin(r.angle) * speed * 1.18
  const swimY = Math.cos(r.angle) * speed
  const towardBank = tow * Math.max(ny, 0.45)
  const targetY = tow > 0 ? Math.min(0, swimY) - towardBank / (1 + 0.65 * Math.max(0, swimY)) : swimY
  r.vx += ((stuck ? 0 : swimX - nx * tow) - r.vx) * dt * 6.8
  if (tow > 0) r.vy = Math.min(0, r.vy)
  r.vy += ((stuck ? 0 : targetY) - r.vy) * dt * 6.8
  r.y = clamp(r.y + dt * r.vy, 0.08, pondLength)
  r.x = clamp(r.x + dt * r.vx, -shore(r.y), shore(r.y))
  r.z = clamp(r.z + dt * (Math.min(0.83, effort * 0.31) * clamp(r.y / 3) - tow * 0.54), 0.06, depth(r))
  const old = r.line
  const span = Math.hypot(distance(r), r.z)
  const slack = Math.max(0, old - len)
  r.line = clamp(span - 0.54 * r.tension + Math.max(0, slack - (pull ? dt * 3 : 0)), 0.14, 44)
  r.spin += (old - r.line) * 3.2
  if (pull) {
    r.slack = 0
    r.slackLimit = 0
  } else {
    // Roll once per release. The whole pause is safe until this deadline,
    // including the time it takes for the tension gauge to fall.
    if (!r.slackLimit) {
      r.slack = 0
      r.slackLimit = 8 + random(s) * 6
    }
    r.slack += dt
  }
  const drain = (f.fatigueRate * clamp(r.tension * 2) * (0.67 + 0.8 * r.burst)) / endurance(kg)
  r.fatigue = clamp(r.fatigue + dt * (r.slack > 2 ? -0.01 : drain))
  if (r.tension >= 1) return overload(s, load)
  if (pull) {
    const strain = r.tension ** 2 + 3 * Math.max(0, r.tension - 0.8)
    s.health[rod] = clamp(s.health[rod] - dt * (0.00038 + 0.0013 * strain * (limit / limits[1])))
    s.health[reel] = Math.max(
      Math.min(s.health[reel], 0.01),
      s.health[reel] - dt * (0.00055 + 0.0018 * strain * (limit / limits[2])),
    )
  }
  if (s.health[rod] === 0) return 'rod'
  if (!pull && r.slack >= r.slackLimit) return 'lost'
  if (pull && !stuck && r.y <= landingDistance && r.z <= 0.2 && r.vy <= 0 && r.tension >= 0.15)
    return 'caught'
}
