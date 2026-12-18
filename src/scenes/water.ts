import { clamp, type Game, type Point, random } from '../core/model'
import { valid } from '../core/fishing'
type C = CanvasRenderingContext2D
const tau = 2 * Math.PI
export function ripple(c: C, p: Point, r: number, alpha: number) {
  c.save()
  c.globalAlpha = clamp(alpha)
  c.strokeStyle = '#e2ffff'
  c.lineWidth = 1.65
  c.beginPath()
  c.ellipse(p.x, p.y, r, r * 0.235, 0, 0, tau)
  c.stroke()
  c.restore()
}
// Short irregular crown, ballistic beads, then fading concentric waves.
export function splash(c: C, p: Point, age: number, scale: number, seed = 12) {
  if (age < 0 || age > 2.65) return
  c.save()
  c.translate(p.x, p.y)
  c.scale(scale, scale)
  const rng = { seed }
  const origin = { x: 0, y: 0 }
  for (let i = 0; i < 3; i++) {
    const a = (age - i * 0.155) / 2.3
    if (a >= 0 && a < 1) ripple(c, origin, 6 + 86 * a ** 0.67, (1 - a) ** 1.4 * 0.9)
  }
  if (age < 0.75) {
    const fade = clamp(1 - age / 0.46)
    c.globalAlpha = fade
    c.fillStyle = '#135f75'
    c.beginPath()
    c.ellipse(0, 0, 12 + age * 28, 3 + age * 7, 0, 0, tau)
    c.fill()
    c.lineWidth = 2
    c.strokeStyle = '#d5ffff'
    c.stroke()
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * tau,
        delay = random(rng) * 0.072
      const u = (age - delay) / (0.23 + random(rng) * 0.41)
      const width = 26 + random(rng) * 38,
        height = 8 + random(rng) * 34
      if (u < 0 || u >= 1) continue
      const x = Math.cos(a) * (5 + width * u),
        y = Math.sin(a) * (5 + width * u) * 0.24
      c.globalAlpha = clamp(1.4 - u * 1.35)
      c.fillStyle = i % 3 ? '#fbffff' : '#8ce4fc'
      c.beginPath()
      c.ellipse(
        x,
        y - 4 * height * u * (1 - u),
        1.25,
        2.1 + 1.6 * Math.abs(1 - 2 * u),
        Math.cos(a) * 0.56,
        0,
        tau,
      )
      c.fill()
      if (u < 0.55) {
        c.globalAlpha = fade * 0.88
        c.beginPath()
        c.moveTo(x * 0.38, y * 0.36)
        c.quadraticCurveTo(
          x * 0.52,
          y * 0.42 - 7,
          x * 0.75,
          y * 0.76 - height * 0.47 * Math.sin(u * 5.7),
        )
        c.lineTo(x * 0.8 + 3, y * 0.81)
        c.fill()
      }
    }
  }
  c.restore()
}
// Paint the near shore at world y = 0, the same edge used for landing.
export function nearShore(c: C, w: number, h: number, edge: number) {
  const sand = c.createLinearGradient(0, edge, 0, h)
  sand.addColorStop(0, '#9da481')
  sand.addColorStop(0.13, '#d9c99c')
  sand.addColorStop(0.52, '#c5ad7f')
  sand.addColorStop(1, '#8e8962')
  c.fillStyle = sand
  c.beginPath()
  c.moveTo(0, edge - 5)
  c.bezierCurveTo(w * 0.18, edge + 4, w * 0.29, edge, w * 0.38, edge)
  c.lineTo(w * 0.68, edge)
  c.quadraticCurveTo(w * 0.88, edge, w, edge - 7)
  c.lineTo(w, h)
  c.lineTo(0, h)
  c.closePath()
  c.fill()
  c.save()
  c.clip()
  c.strokeStyle = '#fff6cc88'
  c.lineWidth = 3
  c.stroke()
  for (let i = 1; i < 36; i++) {
    const x = ((i * 0.618) % 1) * w
    const y = edge + 8 + ((i * i * 0.237) % 1) * Math.max(0, h - edge - 9)
    c.fillStyle = i % 3 ? '#6d654a30' : '#f6e5bb77'
    c.beginPath()
    c.ellipse(x, y, 2 + (i % 6), 0.7 + (y - edge) * 0.015, 0, 0, tau)
    c.fill()
  }
  c.restore()
}

// Only visual randomness. Ambient activity must never consume the catch PRNG.
export class Surface {
  private next = -1
  private at = -1
  private point = { x: 0, y: 0 }
  private seed = 0
  private size = 1
  private paired = false
  constructor(
    private sound: () => void,
    private roll = Math.random,
  ) {}
  draw(c: C, s: Game, project: (p: Point) => Point) {
    const t = s.time
    if (s.phase === 'CAUGHT') {
      this.next = -1
      this.at = -1
      return
    }
    if (this.next < 0 || this.next - t > 49) {
      this.next = t + 9 + this.roll() * 9
      this.at = -1
    }
    if (t >= this.next) {
      this.next = t + 18 + this.roll() * 30
      if (!['AIM', 'WAIT'].includes(s.phase)) return
      for (let i = 0; i < 12; i++) {
        const p = { x: (this.roll() - 0.5) * 31, y: 9 + this.roll() * 18 }
        if (!valid(s, p) || Math.hypot(s.rig.x - p.x, s.rig.y - p.y) < 5) continue
        this.point = p
        this.at = t
        this.seed = Math.floor(this.roll() * 9999)
        this.size = 0.45 + this.roll() * 0.42
        this.paired = this.roll() < 0.42
        this.sound()
        break
      }
    }
    if (this.at < 0 || t < this.at || t - this.at > 3.2 || !['AIM', 'WAIT'].includes(s.phase)) return
    const p = project(this.point),
      age = t - this.at
    if (s.settings.reduce) {
      ripple(c, p, 20, 0.5 * clamp(2 - age))
      return
    }
    splash(c, p, age, this.size, this.seed)
    if (this.paired) splash(c, { x: p.x + 9, y: p.y - 2 }, age - 0.48, this.size * 0.62, this.seed + 3)
  }
}

const bump = (x: number, center: number, width: number) => Math.exp(-(((x - center) / width) ** 2))
export function floatMotion(s: Game, t: number, sensitivity: number) {
  const a = s.timer
  const signal = s.phase === 'BITE',
    nibble = s.phase === 'NIBBLE'
  const dir = s.stats.casts % 2 === 0 ? 1 : -1
  const calm = s.settings.reduce
  const wave = Math.sin(t * 2.9) * 1.25 + Math.sin(t * 4.8 + 0.45) * 0.55
  let drift = 0,
    dip = 0,
    tilt = 0
  if (nibble) {
    const u = clamp(a / s.plan!.nibble)
    // The fish tests the bait in two groups of short tugs, with a buoyant recoil.
    const taps =
      6 * bump(u, 0.11, 0.041) -
      2 * bump(u, 0.19, 0.04) +
      8 * bump(u, 0.29, 0.04) +
      13 * bump(u, 0.61, 0.05) -
      3 * bump(u, 0.72, 0.07) +
      9 * bump(u, 0.85, 0.042)
    dip = taps * sensitivity * (calm ? 0.65 : 1)
    tilt = dir * dip * 0.032
    drift = dir * (dip * 0.34 + Math.sin(u * 4 * Math.PI) * 1.6)
  }
  if (signal) {
    const plunge = clamp(a / 0.28)
    const bob = Math.sin((a - 0.26) * 13) * Math.exp(-a * 0.54)
    dip = plunge * (23 + 7 * bob + 2 * Math.sin(a * 24))
    drift = dir * (calm ? 1 : (clamp(a / 0.6) * 17 + 2.7 * Math.sin(a * 9)) * Math.exp(-a * 3))
    tilt = clamp(s.rig.vx, -3, 3) * 0.1
    tilt += dir * (0.48 * plunge + 0.14 * bob)
  }
  if (s.phase === 'FIGHT' || s.phase === 'SNAGGED') {
    tilt = clamp(s.rig.vx, -2, 2) * 0.22
    const dive = clamp(s.rig.z / 1.6) * (calm ? 4 : 11)
    dip = dive + s.rig.tension * (5 + 2 * Math.sin(t * 14)) + 14 * Math.exp(-s.rig.elapsed * 10)
    drift = calm ? 0 : -s.rig.vx * 0.6
  }
  return { drift, dip: dip + wave, tilt: tilt + 0.046 * Math.sin(t * 3) }
}
