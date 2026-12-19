import { netBuoyDepths } from '../core/shore'
import { clamp, type Game, type Point } from '../core/model'
import { ripple, splash } from './water'

type Canvas = CanvasRenderingContext2D
type Project = (point: Point) => Point

function drawBuoy(c: Canvas, p: Point, size: number, tilt: number, depth: number) {
  if (depth >= 1) return
  const lift = Math.sin(tilt * 6) * 0.9
  c.save()
  c.translate(p.x, p.y)
  c.scale(size, size)

  // A soft broken reflection and a bright meniscus anchor the cork to the water.
  c.globalAlpha = 1 - depth
  c.fillStyle = '#9b663b60'
  c.beginPath()
  c.ellipse(1.7, 3.2, 10.2, 1.65, 0.06, 0, Math.PI * 2)
  c.fill()
  c.strokeStyle = '#deeee1b0'
  c.lineWidth = 0.85
  c.beginPath()
  c.ellipse(0, 0.3, 14.8, 2.85, 0.045, 0.05, Math.PI - 0.15)
  c.stroke()

  // Clip the lower edge so the buoy sits in the water instead of hovering over it.
  c.beginPath()
  c.rect(-20, -23, 40, 23)
  c.clip()
  c.translate(0, lift + depth * 12)
  c.rotate(tilt)
  const color = c.createLinearGradient(0, -13, 0, 2)
  color.addColorStop(0, '#ffe2a1')
  color.addColorStop(0.27, '#dc9a55')
  color.addColorStop(0.63, '#b87645')
  color.addColorStop(1, '#80422b')
  c.fillStyle = color
  c.strokeStyle = '#503c2f'
  c.lineWidth = 1.25
  c.beginPath()
  c.ellipse(0, -4.7, 11.6, 6.7, 0, 0, Math.PI * 2)
  c.fill()
  c.stroke()

  // Tie the float onto the head rope and break up the highlight with cork grain.
  c.strokeStyle = '#ffdb91ba'
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(-7.3, -7.5)
  c.quadraticCurveTo(0, -12.4, 7.6, -7.8)
  c.stroke()
  c.fillStyle = '#72462a86'
  for (const [x, y] of [
    [-7, -5],
    [-2, -8],
    [2, -4.8],
    [4, -7.2],
    [6.9, -5.7],
    [-4, -3],
  ])
    c.fillRect(x, y, 1.3, 0.75)
  c.lineCap = 'round'
  c.strokeStyle = '#493f31c4'
  c.lineWidth = 1.9
  c.beginPath()
  c.moveTo(-11.1, -3.1)
  c.lineTo(-14.2, -0.5)
  c.moveTo(11.1, -3.1)
  c.lineTo(14.2, -0.5)
  c.stroke()
  c.restore()
}

export class NetWater {
  private place = ''
  private lastSet: number | null = null
  private liftedAt = -Infinity

  draw(c: Canvas, s: Game, project: Project, t: number, w: number, h: number) {
    const setAt = s.shore.net.setAt
    if (this.place !== s.journal.place) {
      this.place = s.journal.place
      this.lastSet = null
      this.liftedAt = -Infinity
    }
    if (setAt === null && this.lastSet !== null) this.liftedAt = s.time
    this.lastSet = setAt
    const age = s.time - (setAt ?? this.liftedAt)
    if (setAt === null && age > 2.65) return

    const bank = project({ x: 0, y: 0 }).y
    const metre = bank - project({ x: 0, y: 1 }).y
    const compactClearance = w <= 650 && w >= h ? (bank - h + 102) / metre : 0
    const points = [-11.2, -6.5, -1.8].map((x, i) =>
      project({
        x,
        y: Math.max(6.8 + i * 0.93, compactClearance + i * 0.56),
      }),
    )
    const size = clamp(w / 775, 0.99, 1.3)
    const depths = netBuoyDepths(s)
    if (setAt !== null) {
      c.save()
      c.lineWidth = 1.45
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i]
        const wet = depths[i - 1] + depths[i]
        if (wet >= 2) continue
        c.strokeStyle = wet > 0 ? '#637e7171' : '#bcbe95a6'
        c.beginPath()
        c.moveTo(a.x + 10 * size, a.y + depths[i - 1] * 4)
        c.quadraticCurveTo(
          (a.x + b.x) / 2,
          (a.y + b.y) / 2 + 4 + wet * 3,
          b.x - 10 * size,
          b.y + depths[i] * 4,
        )
        c.stroke()
      }
      c.restore()
    }
    for (const [i, p] of points.entries()) {
      if (s.settings.reduce) {
        if (setAt !== null) drawBuoy(c, p, size, -0.06, depths[i] > 0 ? 1 : 0)
        continue
      }
      if (age < 2.1) splash(c, p, age - i * 0.08, size * (setAt === null ? 0.26 : 0.34), 74 + i)
      if (setAt === null) continue
      const depth = depths[i]
      if (depth > 0 && depth < 1) ripple(c, p, 8 + depth * 13, 0.48 * (1 - depth))
      const tilt = Math.sin(t * 3.3 + i * 1.5) * 0.075 - i * 0.045
      drawBuoy(c, p, size * (1 - i * 0.055), tilt, depth)
    }
  }
}
