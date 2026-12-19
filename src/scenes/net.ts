import { netCount } from '../core/shore'
import type { Game, Point } from '../core/model'

export function drawNet(
  c: CanvasRenderingContext2D,
  s: Game,
  project: (point: Point) => Point,
  t: number,
) {
  if (s.shore.net.setAt === null) return
  const down = Math.floor(netCount(s) / 3)
  for (let i = 0; i < 3; i++) {
    const p = project({ x: -5.8 + i * 0.92, y: 3.4 + i * 0.14 })
    const bob = Math.sin(t * 3 + i) * 0.8
    c.save()
    c.translate(p.x, p.y + bob)
    c.beginPath()
    c.ellipse(0, 0, 7.5, 1.65, 0, 0, Math.PI * 2)
    c.strokeStyle = down > i ? '#c1f2df4c' : '#f0f3cb9c'
    c.stroke()
    if (i >= down) {
      c.beginPath()
      c.ellipse(0, -6.5, 3.3, 7.4, -0.13, 0, Math.PI * 2)
      c.fillStyle = '#d86d45'
      c.fill()
      c.strokeStyle = '#3a3135'
      c.stroke()
      c.fillStyle = '#ffefc2'
      c.fillRect(-2.2, -8, 4.2, 2.2)
    }
    c.restore()
  }
}
