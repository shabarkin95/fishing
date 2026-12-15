import { clamp, type Game } from '../core/model'
import type { PondAudio } from '../audio/pond'
import { consumePuff } from '../core/economy'

export class Breath {
  private start = 0
  private owner: number | string | null = null
  private clouds: { at: number; force: number }[] = []
  constructor(
    private audio: PondAudio,
    private roll = Math.random,
  ) {}
  get active() {
    return this.owner !== null
  }
  begin(s: Game, id: number | string) {
    if (this.active || !consumePuff(s)) return false
    this.owner = id
    this.start = performance.now()
    this.audio.beginInhale()
    return true
  }
  finish(s: Game, id = this.owner, release = true) {
    if (!this.active || id !== this.owner) return false
    this.owner = null
    this.audio.stopInhale()
    if (release) {
      const seconds = (performance.now() - this.start) / 1000
      const force = clamp(seconds / 4, 0.14, 1)
      this.audio.exhale(force, seconds > 3 && this.roll() < 0.38)
      this.clouds.push({ at: s.time + 1, force })
      this.clouds = this.clouds.slice(-3)
    }
    return true
  }
  draw(c: CanvasRenderingContext2D, s: Game, w: number, h: number) {
    if (!this.clouds.length) return
    this.clouds = this.clouds.filter((cloud) => s.time - cloud.at < 4.2)
    c.save()
    for (const { at, force } of this.clouds) {
      const age = s.time - at,
        spread = Math.min(w, 620),
        calm = s.settings.reduce
      const wisps: { x: number; y: number; r: number; t: number }[] = []
      for (let i = 0; i < 32; i++) {
        const part = i / 32,
          t = (age - part * (0.4 + force * 0.92)) / (1.65 + force * 0.94)
        if (t <= 0 || t >= 1) continue
        const rise = 1 - (1 - t) ** 1.85,
          twist = part * 9 + 4 * t
        const x =
          w * 0.16 +
          spread *
            ((0.09 + force * 0.24) * rise +
              Math.sin(twist) * (0.014 + 0.1 * rise) +
              Math.cos(i * 13) * 0.045 * rise)
        const y = h * (0.79 - (calm ? 0.11 : 0.34) * rise) + Math.sin(twist * 2.1) * 12 * rise
        const r = (0.023 + 0.137 * rise) * spread * (0.59 + force * 0.58) * (1 + 0.22 * Math.sin(i * 3))
        wisps.push({ x, y, r, t })
        const g = c.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, 'rgba(250,251,255,.82)')
        g.addColorStop(0.52, 'rgba(230,237,251,.44)')
        g.addColorStop(1, 'rgba(203,222,238,0)')
        c.globalAlpha = (calm ? 0.14 : 0.43) * Math.sin(Math.PI * t) ** 0.66 * (0.55 + 0.45 * force)
        c.fillStyle = g
        c.fillRect(x - r, y - r, 2 * r, 2 * r)
      }
      if (calm) continue
      c.lineCap = 'round'
      for (let k = 0; k < 4; k++) {
        let last
        for (const { x, y, r, t } of wisps) {
          const phase = age * 3.3 + k * 2 + t * 9
          const next = { x: x + r * 0.52 * Math.sin(phase), y: y + r * 0.26 * Math.cos(phase * 1.6) }
          if (last) {
            c.globalAlpha = 0.185 * Math.sin(Math.PI * t) * (0.45 + 0.55 * force)
            c.strokeStyle = '#f9ffff'
            c.lineWidth = r * (0.07 + 0.085 * Math.sin(phase) ** 2)
            c.beginPath()
            c.moveTo(last.x, last.y)
            c.lineTo(next.x, next.y)
            c.stroke()
          }
          last = next
        }
      }
    }
    c.restore()
  }
}
