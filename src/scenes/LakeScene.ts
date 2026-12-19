import { atmosphere } from './weather'
import { clock, weather } from '../core/conditions'
import Phaser from 'phaser'
import { scenery } from '../data/catalog'
import { Surface, nearShore } from './water'
import { type Game, clamp } from '../core/model'
import { projection, horizonAt, pixelRatio } from './projection'
import { tackle, Winding } from './tackle'
import type { Breath } from './smoke'
import { NetWater } from './net'
export function startLake(
  state: () => Game,
  advance: (ms: number) => boolean,
  pulling: () => boolean,
  sound: () => void,
  breath: Breath,
) {
  const host = document.getElementById('lake')!
  class Lake extends Phaser.Scene {
    slow = 0
    dpr = 0
    w = 0
    h = 0
    painted = false
    last = 0
    lastPull = false
    appearance = ''
    surface = new Surface(sound)
    winding = new Winding()
    net = new NetWater()
    landedAt = -1
    previous = -1
    preload() {
      for (const id of [
        'shore',
        'forest',
        'forest-water',
        'oka',
        'oka-water',
        'seliger',
        'seliger-water',
        'don',
        'don-water',
        'water',
        'bank',
        'grip',
        'crank',
      ])
        this.load.image(
          id,
          './assets/' +
            (['grip', 'crank'].includes(id) ? 'equipment' : 'environments') +
            '/' +
            id +
            '.webp',
        )
    }
    update(now: number, ms: number) {
      const s = state(),
        play = advance(ms),
        held = pulling()
      const w = host.clientWidth,
        h = host.clientHeight,
        dpr = pixelRatio(
          w,
          h,
          Math.max(
            window.devicePixelRatio || 1,
            matchMedia('(pointer:coarse)').matches && w <= 600 ? 2 : 1,
          ),
        ),
        resize = this.w !== w || this.h !== h || this.dpr !== dpr
      const appearance = [
        s.journal.place,
        s.conditions.clock,
        s.conditions.sky,
        s.conditions.seed,
      ].join('/')
      const changed = appearance !== this.appearance
      if (
        !w ||
        !h ||
        (!changed &&
          !resize &&
          (!play || (held === this.lastPull && now - this.last < (s.settings.eco ? 31 : 14))))
      )
        return
      this.appearance = appearance
      if (resize) {
        this.w = w
        this.h = h
        this.dpr = dpr
        this.scale.resize(Math.round(w * dpr), Math.round(h * dpr))
      }
      const delta = Math.min(0.1, (now - this.last) / 1000)
      this.slow = clamp(this.slow + (delta > 0.025 ? 1 : -0.25), 0, 60)
      this.last = now
      this.lastPull = held
      if (s.phase === 'WAIT' && s.stats.casts !== this.previous) {
        this.previous = s.stats.casts
        this.landedAt = s.time - s.timer
      }
      this.winding.step(s, held, delta)
      const t = s.settings.reduce ? 0 : s.time
      // Render directly to the physical canvas. World projection stays in CSS pixels.
      const c = this.game.context as CanvasRenderingContext2D
      c.save()
      c.setTransform(c.canvas.width / w, 0, 0, c.canvas.height / h, 0, 0)
      c.imageSmoothingEnabled = true
      c.imageSmoothingQuality = 'high'
      const img = (id: string) => this.textures.get(id).getSourceImage() as HTMLImageElement
      const horizon = horizonAt(w, h)
      const panorama = img(scenery[s.journal.place])
      const water = img(s.journal.place === 'loc_01' ? 'water' : scenery[s.journal.place] + '-water')
      const width = Math.max(w + 6, (horizon * panorama.width) / panorama.height)
      const left = (w - width) * (0.27 + 0.23 * clamp(w / h - 1))
      const height = (width * panorama.height) / panorama.width
      const H = h - horizon
      const sky = weather(s)
      const { wind } = sky
      const river = s.journal.place === 'loc_03' || s.journal.place === 'loc_05'
      const reflected = Math.min(H * 0.53, width * 0.229)
      const split = Math.round(water.height * 0.46)
      c.drawImage(panorama, left, horizon - height - 0.1, width, height + 1)
      c.drawImage(water, 0, 0, water.width, split, left, horizon, width, reflected + 1)
      c.drawImage(
        water,
        0,
        split,
        water.width,
        water.height - split,
        left,
        horizon + reflected,
        width,
        H - reflected,
      )
      if (!s.settings.reduce) {
        const stride = this.slow > 20 || s.settings.eco ? 6 : 3
        const srcWidth = ((w + 6) * water.width) / width
        c.imageSmoothingQuality = 'medium'
        for (let y = 1; y < reflected - stride; y += stride) {
          const dx =
            (Math.sin(y * 0.19 + t * 1.6) + Math.sin(y * 0.61 - t * 1.23)) *
            Math.min(1, y / 20) *
            (1.35 + wind * 1.35)
          c.drawImage(
            water,
            Math.max(0, ((-left - 3) * water.width) / width),
            (y / reflected) * split,
            srcWidth,
            ((stride + 0.2) * split) / reflected,
            Math.max(left, -3) + dx,
            horizon + y,
            w + 6,
            stride + 0.2,
          )
        }
        c.imageSmoothingQuality = 'high'
      }
      const grade = c.createLinearGradient(0, 0, 0, h)
      grade.addColorStop(0, '#123b4e14')
      grade.addColorStop(horizon / h, '#113f5212')
      grade.addColorStop(1, '#09374863')
      c.fillStyle = grade
      c.fillRect(0, 0, w, h)
      // Crisp, tapered glints at several scales move independently of the panorama.
      for (let i = 1; i <= (this.slow > 20 || s.settings.eco ? 96 : 240); i++) {
        const u = (i * 0.618033989) % 1,
          y = (i * i * 0.347712 + i * 0.454) % 1
        const pulse = Math.sin(i * 13.7 + t * (0.65 + u))
        const x = ((u * w + (river ? t * 14 : 0)) % w) + Math.sin(t * 0.8 + i * 12) * (8 + wind * 10),
          v = horizon + H * y + Math.sin(i + t) * 1.6
        const l = (1 + y * 7) * (1.2 + 0.65 * pulse)
        c.fillStyle =
          i % 4 ? 'rgba(181,241,255,' + (0.065 + 0.07 * pulse) + ')' : 'rgba(15,100,150,.13)'
        c.beginPath()
        c.ellipse(x, v, l, 0.28 + y * 0.65, 0, 0, Math.PI * 2)
        c.fill()
        if (pulse > 0.6 && i % 4 !== 0) {
          c.fillStyle = 'rgba(255,251,215,' + (pulse - 0.6) * 0.8 + ')'
          c.fillRect(x + l * 0.25, v + 2, l * 0.7, 0.9)
        }
      }
      const { project } = projection(w, h)
      this.surface.draw(c, s, project)
      this.net.draw(c, s, project, t, w, h)
      const x = w * ((t * 0.023 + 0.57) % 1.25) - 30
      for (let i = 0; i < 3; i++) {
        const y = h * 0.16 + i * 7 + Math.sin(t + i) * 4,
          f = Math.sin(t * 4 + i) * 4
        c.beginPath()
        c.moveTo(x - i * 21 - 8, y - f)
        c.quadraticCurveTo(x - i * 21 - 3, y - 3, x - i * 21, y + 2)
        c.quadraticCurveTo(x - i * 21 + 4, y - 3, x - i * 21 + 9, y - f)
        c.strokeStyle = '#22455dbb'
        c.lineWidth = 1.6
        c.stroke()
      }
      atmosphere(c, w, h, horizon, t, s.settings.reduce, sky)
      nearShore(c, w, h, project({ x: 0, y: 0 }).y)
      const p = project(s.rig)
      const b = img('bank'),
        bw = Math.min(w * 0.53, h * 0.66),
        bh = (bw * b.height) / b.width
      c.save()
      c.translate(w, h)
      c.transform(1, 0, 0.014 * Math.sin(t * 1.6), 1, 0, 0)
      c.drawImage(b, -bw, -bh, bw, bh)
      c.restore()
      c.save()
      c.scale(-1, 1)
      c.drawImage(b, -bw * 0.49, h - bh * 0.66, bw * 0.66, bh * 0.66)
      c.restore()
      tackle(c, s, p, img('grip'), img('crank'), this.winding, this.landedAt, w, h, t)
      const { hour, period } = clock(s)
      const sun = Math.cos(((hour - 13) / 24) * Math.PI * 2)
      const dark = clamp(0.13 - 0.62 * sun, 0, 0.67)
      const shade = c.createLinearGradient(0, 0, 0, h)
      shade.addColorStop(0, 'rgba(7,26,54,' + dark + ')')
      shade.addColorStop(horizon / h, 'rgba(9,43,59,' + dark * 0.76 + ')')
      shade.addColorStop(1, 'rgba(3,35,53,' + dark * 0.87 + ')')
      c.fillStyle = shade
      c.fillRect(0, 0, w, h)
      if (period === 'morning' || period === 'evening') {
        c.fillStyle = period === 'evening' ? '#e5a06024' : '#ffe2aa15'
        c.fillRect(0, 0, w, h)
      }
      breath.draw(c, s, w, h)
      c.restore()
      if (!this.painted) {
        this.painted = true
        this.events.once('postupdate', () =>
          requestAnimationFrame(() => document.body.classList.add('loaded')),
        )
      }
    }
  }
  return new Phaser.Game({
    type: Phaser.CANVAS,
    audio: { noAudio: true },
    parent: 'lake',
    backgroundColor: '#287c9e',
    scene: Lake,
    scale: { mode: Phaser.Scale.NONE, width: 1, height: 1 },
    input: { keyboard: false, mouse: false, touch: false },
    banner: false,
    render: { antialias: true, clearBeforeRender: false },
  })
}
