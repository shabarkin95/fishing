import { clamp, type Point, type Game } from '../core/model'
import { ripple, splash, floatMotion } from './water'
import { item } from '../data/catalog'
type C = CanvasRenderingContext2D
const tau = 2 * Math.PI
function disc(
  c: C,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
  stroke = '',
  lw = 1,
) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.lineWidth = lw
    c.strokeStyle = stroke
    c.stroke()
  }
}
function gradient(c: C, x: number, y: number, u: number, v: number, colors: string[]) {
  const g = c.createLinearGradient(x, y, u, v)
  colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s))
  return g
}
const steel = ['#203848', '#a6c3bd', '#fff3d4', '#91b2b0', '#37495d', '#152134'],
  dark = '#0d2832'
function reel(c: C, a: number, crankAngle: number, model: string) {
  const light = model !== 'reel_01'
  const enamel =
    model === 'reel_03'
      ? ['#173786', '#539dff', '#102b69']
      : model === 'reel_04'
        ? ['#822039', '#ff6363', '#7c0925']
        : ['#146053', '#50ecd8', '#115577']
  c.save()
  c.translate(37, 13)
  c.rotate(-0.25)
  c.scale(light ? 0.85 : 1, 1)
  const chrome = gradient(c, -23, -24, 24, 24, steel)
  c.fillStyle = chrome
  c.strokeStyle = dark
  c.lineWidth = 3
  const neck = new Path2D('M-42 -9 L-16 -9 L-4 0 L-12 10 L-42 2 Z')
  c.stroke(neck)
  c.fill(neck)
  if (light) {
    c.fillStyle = chrome
    c.fillRect(-18, -45, 36, 36)
    c.fillStyle = enamel[1]
    c.fillRect(-17, -41, 34, 25)
    disc(c, 0, -45, 21, 5, chrome, dark, 2)
  }
  disc(c, 0, 0, 33, 33, chrome, dark, 3)
  disc(c, 2, 1, 29, 29, dark, '#cbd7dc', 1)
  c.translate(3, 0)
  c.save()
  c.rotate(a)
  disc(
    c,
    0,
    0,
    26,
    26,
    gradient(
      c,
      -26,
      0,
      26,
      0,
      light ? enamel : ['#94461c', '#d7a849', '#ffdfa0', '#ad761b', '#6e2b14'],
    ),
  )
  for (const radius of [22.8, 24.5]) disc(c, 0, 0, radius, radius, '#0000', '#673c226e', 0.7)
  disc(c, 0, 0, 21, 21, chrome, dark, 1.3)
  disc(
    c,
    0,
    0,
    18.8,
    18.8,
    gradient(c, -12, -12, 12, 12, ['#4a7b83', '#285463', '#122e40']),
    '#f8f2d8',
    1.25,
  )
  for (let i = 0; i < 8; i++) {
    c.rotate(tau / 8)
    disc(c, 0, 14.2, 3.3, 2.65, '#0f2634', '#77a4af', 0.83)
  }
  disc(c, 0, 0, 10, 10, dark)
  disc(c, 0, 0, 6, 6, gradient(c, -5, -5, 5, 5, ['#9a441a', '#ffe799', '#dc802b']))
  c.restore()
  c.rotate(crankAngle)
  c.fillStyle = chrome
  c.strokeStyle = dark
  c.lineWidth = 1.5
  c.beginPath()
  c.roundRect(-4, -5, 41, 9, 4)
  c.fill()
  c.stroke()
  disc(c, 35, 0, 7, 10, dark, '#718697', 1)
  disc(c, 36, -2, 4, 6, '#374652')
  const pin = c.getTransform().transformPoint({ x: 35, y: 0 })
  c.restore()
  return pin
}
export class Winding {
  private spin = 0
  private cast = -1
  angle = 0
  spool = 0
  reach = 0
  speed = 0
  step(s: Game, pulling: boolean, delta: number) {
    const fight = ['FIGHT', 'SNAGGED', 'CAUGHT'].includes(s.phase)
    if (!fight || this.cast !== s.stats.casts) {
      this.spin = s.rig.spin
      this.spool = s.rig.spin
      this.angle = 0.2
      this.cast = s.stats.casts
      this.reach = 0
    }
    const motion = s.rig.spin - this.spin
    this.spin = s.rig.spin
    // The spool can unwind under drag without kicking the crank backwards.
    const winding = pulling && s.phase === 'FIGHT'
    this.spool += winding ? Math.max(delta * 3.2, motion) : motion
    if (winding) this.angle += Math.max(delta * 4.5, motion)
    this.speed = winding ? 1 : clamp(this.speed * (1 - delta * 10))
    this.reach = fight ? (winding ? 1 : Math.max(this.reach, clamp(s.rig.elapsed / 0.19))) : 0
  }
}
// Keep each hand rigid. Extend only the fabric below the cuff so that
// the cropped edge of the sleeve always falls outside the viewport.
function arm(c: C, sprite: HTMLImageElement, left: boolean, h: number) {
  const x = left ? -361 : -36,
    y = left ? -65 : -359
  // The split follows the slanted seam between knit cuff and jacket.
  const a = left ? 575 : 884,
    b = left ? 0.37 : -0.51
  const side = left ? 0 : 627,
    seam = a + b * side
  const edge = left ? 870 : 970
  c.translate(x, y)
  const m = c.getTransform()
  const end = m.transformPoint({ x: side, y: seam })
  const needed = Math.min((h + 3 - end.y) / m.d, left && m.c < 0 ? (-3 - end.x) / m.c : Infinity)
  const length = Math.max(1, needed / (edge - seam))
  if (length === 1) {
    c.drawImage(sprite, 0, 0, 627, 1254)
    return
  }
  for (const fabric of [false, true]) {
    c.save()
    if (fabric) c.transform(1, (1 - length) * b, 0, length, 0, (1 - length) * a)
    const limit = fabric ? 1254 : 0
    const cut = fabric ? a - 2 : a + 3
    c.beginPath()
    c.moveTo(0, limit)
    c.lineTo(627, limit)
    c.lineTo(627, cut + b * 627)
    c.lineTo(0, cut)
    c.closePath()
    c.clip()
    c.drawImage(sprite, 0, 0, 627, 1254)
    c.restore()
  }
}
export function rodFlex(s: Game) {
  const r = s.rig
  const size = Math.sqrt(clamp((s.plan?.catch.g || 0) / 2500))
  const strike = (0.115 + size * 0.39) * (0.87 + 0.13 * Math.sin(13 * s.timer))
  if (s.phase === 'BITE') return strike * (1 - Math.exp(-s.timer * 15))
  const load = clamp(r.tension) * (0.33 + 0.39 * size) + Math.min(0.08, Math.abs(r.vx) * 0.021)
  return load + (s.phase === 'FIGHT' ? (0.1 + size * 0.34) * Math.exp(-r.elapsed * 6) : 0)
}
export function tackle(
  c: C,
  s: Game,
  target: Point,
  grip: HTMLImageElement,
  crank: HTMLImageElement,
  winding: Winding,
  landedAt: number,
  w: number,
  h: number,
  t: number,
) {
  const r = s.rig,
    aim = s.phase === 'AIM',
    flying = s.phase === 'CASTING',
    strike = s.phase === 'BITE',
    fight = ['FIGHT', 'SNAGGED', 'CAUGHT'].includes(s.phase)
  const k = clamp(Math.min(h / 875, w / 535), 0.51, 1.45)
  const right = w < h * 0.84
  const start = {
    x: right ? w * 0.15 : Math.min(w * 0.22, h * 0.44),
    y: right ? Math.max(h * 0.747, h - 301 * k) : h - 152 * k,
  }
  const bend = rodFlex(s)
  const swing = flying ? Math.sin(s.timer * Math.PI * 2) * (1 - s.timer) * 0.68 : 0
  const angle =
    (right ? (w / h < 0.6 ? 0.19 : 0.33) : 0.52) +
    bend * 0.115 +
    (fight || strike ? Math.tanh(r.vx * 0.48) * 0.06 : 0) -
    swing +
    Math.sin(t * 1.6) * 0.008
  const length =
    Math.min((right ? 0.37 : 0.402) * h, (right ? 0.655 : 0.44) * w) *
    (s.gear.rod === 'rod_02' ? 1.06 : 1)
  const rod = (u: number) => {
    const a = angle + u * u * (0.137 + bend * 0.6)
    return { x: start.x + Math.sin(a) * length * u, y: start.y - Math.cos(a) * length * u }
  }
  const tip = rod(1),
    float = { ...target }
  const feather = s.gear.float === 'float_02'
  const motion = floatMotion(s, t, item(s.gear.float).sensitivity!)
  const bob = clamp(h / 850, 0.82, 1.35) * (aim ? 0.98 : 0.94)
  const tilt = aim || flying ? 0.09 * Math.sin(t * 3) : motion.tilt
  const hang = { x: tip.x + Math.sin(t * 1.45) * 6, y: tip.y + h * 0.143 }
  if (aim) Object.assign(float, hang)
  if (flying) {
    const u = clamp((s.timer - 0.16) / 0.84)
    float.x = hang.x * (1 - u) + target.x * u
    float.y = hang.y * (1 - u) + target.y * u - h * 0.29 * Math.sin(u * Math.PI)
  }
  if (!aim && !flying) {
    float.x += motion.drift * bob
    float.y += motion.dip * bob
    const size = clamp(w / 900, 0.78, 1.55)
    const surface = { x: float.x, y: target.y }
    const pulse = strike || fight ? 1.12 : s.phase === 'NIBBLE' ? 0.85 : 0.35
    for (let i = 0; i < 3; i++) {
      const u = (t * pulse + i / 3) % 1
      ripple(c, surface, (8 + u * 52) * size, (1 - u) * 0.74)
    }
    if (s.phase === 'WAIT' && landedAt >= 0) splash(c, target, s.time - landedAt, size, s.stats.casts)
    if (strike) splash(c, surface, s.timer, 0.72 * size, s.stats.casts + 155)
    if (fight && r.burst > 1.5) splash(c, target, r.elapsed % 1.35, size * 0.66, s.stats.casts)
  }
  if (aim) {
    c.save()
    c.setLineDash([6, 5])
    ripple(c, target, 31 * k + 7, 0.97)
    c.restore()
    ripple(c, target, 20 * k, 0.57)
    disc(c, target.x, target.y, 4, 3, 'white')
  }
  const antenna = { x: float.x + Math.sin(tilt) * 29 * bob, y: float.y - Math.cos(tilt) * 29 * bob }
  c.save()
  c.beginPath()
  c.moveTo(tip.x, tip.y)
  c.quadraticCurveTo(
    (tip.x + antenna.x) / 2,
    (tip.y + antenna.y) / 2 + (aim ? 2 : 22) * (1 - clamp(r.tension)),
    antenna.x,
    antenna.y,
  )
  c.strokeStyle = '#15436075'
  c.lineWidth = 3
  c.stroke()
  c.lineWidth = s.gear.line === 'line_01' ? 1.35 : 1.9
  c.strokeStyle =
    s.gear.line === 'line_04'
      ? '#ffaced'
      : s.gear.line === 'line_03'
        ? '#8ecaff'
        : s.gear.line === 'line_01'
          ? '#fffeee'
          : '#a7ffff'
  c.stroke()
  c.restore()
  c.save()
  // Clip against the fixed horizontal surface, not the rotating float.
  if (!aim && !flying) {
    c.beginPath()
    c.rect(0, 0, w, target.y + 2)
    c.clip()
  }
  c.translate(float.x, float.y)
  c.scale(bob, bob)
  c.rotate(tilt)
  c.fillStyle = dark
  c.fillRect(-1.6, -31, 3.2, 46)
  c.fillStyle = '#e66c39'
  c.fillRect(-1.6, -31, 3.2, 9)
  disc(c, 0, -30.5, 2.15, 2.2, '#e66c39', dark, 0.7)
  c.fillStyle = '#ffe565'
  c.fillRect(-1.65, -24, 3.3, 2.6)
  c.fillStyle = '#fff7e2'
  c.fillRect(-1.65, -19, 3.3, 2)
  c.scale(
    feather ? 0.48 : s.gear.float === 'float_03' ? 1.18 : s.gear.float === 'float_04' ? 0.7 : 1,
    feather ? 1.45 : 1,
  )
  disc(
    c,
    0,
    -5,
    8,
    12,
    gradient(c, -7, 0, 8, 0, ['#91b0ae', '#fff2d5', '#e3d5ad', '#536c6d']),
    dark,
    1.15,
  )
  c.beginPath()
  c.ellipse(0, -5, 8, 12, 0, Math.PI, tau)
  c.fillStyle = gradient(
    c,
    -7,
    0,
    8,
    0,
    s.gear.float === 'float_04'
      ? ['#929606', '#ffff45', '#ebff17', '#759707']
      : s.gear.float === 'float_03'
        ? ['#e16708', '#ffc43b', '#ff9708', '#ac4403']
        : ['#b12611', '#ee7946', '#d6482c', '#a20d06'],
  )
  c.fill()
  disc(c, 0, -5, 8, 1.4, dark)
  disc(c, 0, -5.7, 7.85, 0.68, '#ffbc33')
  disc(c, -2.8, -12, 1.7, 2.85, '#fff7cd')
  disc(c, -4, -8.6, 0.7, 0.8, '#ffb07a')
  c.restore()
  c.lineCap = 'round'
  const forest = s.gear.rod === 'rod_02'
  // Continuous longitudinal bands along the tapered blank.
  const colors =
    s.gear.rod === 'rod_03'
      ? [dark, '#122c76', '#c5f6ff', '#71bdf7', '#1762c4', '#103571', dark]
      : s.gear.rod === 'rod_04'
        ? [dark, '#8e101a', '#ffdada', '#ff7d60', '#ca1b22', '#771a2f', dark]
        : forest
          ? ['#172e33', '#1d6659', '#9ce98a', '#47ac65', '#27805c', '#124642', dark]
          : [dark, '#336269', '#fdf0c6', '#c4ae73', '#a97d42', '#28454d', dark]
  for (let j = 0; j < colors.length; j++) {
    const path = (u: number, offset: number) => {
      const a = rod(u),
        b = rod(u + 0.0001),
        angle = Math.atan2(b.x - a.x, a.y - b.y)
      const d = (15 - 11.7 * u) * k * (forest ? 0.83 : 1) * offset
      c.lineTo(a.x + Math.cos(angle) * d, a.y + Math.sin(angle) * d)
    }
    c.beginPath()
    for (let n = 0; n <= 36; n++) path(n / 36, j / 7 - 0.5)
    for (let n = 36; n >= 0; n--) path(n / 36, (j + 1) / 7 - 0.5)
    c.fillStyle = c.strokeStyle = colors[j]
    c.lineWidth = 0.72
    c.fill()
    c.stroke()
  }
  for (const u of forest ? [0.1, 0.35, 0.55, 0.72, 0.88, 1] : [0.12, 0.4, 0.65, 0.84, 1]) {
    const p = rod(u),
      q = rod(u - 0.005)
    c.save()
    c.translate(p.x, p.y)
    c.rotate(Math.atan2(p.x - q.x, q.y - p.y))
    c.scale(k * (1.15 - u * 0.8), k * (1.15 - u * 0.8))
    c.fillStyle = gradient(c, -8, 0, 8, 0, steel)
    c.fillRect(-7, -6, 14, 12)
    c.fillStyle = dark
    c.fillRect(-7, -4, 14, 8)
    c.fillStyle = forest ? '#7ec590' : '#b24129'
    c.fillRect(-7, -8, 14, 2)
    c.fillRect(-7, 6, 14, 2)
    c.fillStyle = '#ffde8a'
    c.fillRect(-7, -3.3, 14, 1.35)
    c.fillRect(-7, 2.2, 14, 1.35)
    disc(c, 10, 0, 4.1, 6, '#0000', dark, 2.7)
    c.restore()
  }
  c.save()
  c.translate(start.x, start.y)
  c.rotate(angle)
  c.scale(k, k)
  // Atlas anchors are the brass cap and the grip end of the winding knob.
  c.save()
  c.scale(0.25, 0.25)
  arm(c, grip, true, c.canvas.height)
  c.restore()
  if (forest) {
    c.fillStyle = gradient(c, -12, 0, 12, 0, ['#916031', '#ffdc99', '#975022'])
    c.fillRect(-12, 20, 24, 29)
  }
  const pin = reel(c, winding.spool + (flying ? s.timer * 23 : 0), winding.angle, s.gear.reel)
  c.restore()
  // The axis returned by getTransform is in device pixels.
  const axis = c.getTransform().inverse().transformPoint(pin)
  if (winding.reach > 0) {
    c.save()
    const arrive = (1 - winding.reach) ** 2
    c.translate(axis.x + arrive * 135 * k, axis.y + arrive * 310 * k)
    const pivot = clamp((axis.x - start.x - 40 * k) / k, -36, 36)
    c.rotate(0.21 + pivot * 0.003 + winding.speed * 0.035 * Math.sin(winding.angle))
    const z = k * (0.24 + 0.006 * Math.sin(winding.angle))
    c.scale(z, z)
    arm(c, crank, false, c.canvas.height)
    c.restore()
  }
}
