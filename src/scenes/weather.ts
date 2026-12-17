import { clamp } from '../core/model'
export function weather(time: number) {
  const slot = Math.floor(time / 150) % 8
  const fade = clamp(Math.min(time % 150, 150 - (time % 150)) / 14)
  return {
    rain: slot === 3 ? fade : 0,
    fog: slot === 6 ? fade : 0,
    wind: slot === 2 || slot === 5 ? fade : 0,
  }
}
export function atmosphere(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizon: number,
  time: number,
  reduce: boolean,
) {
  const { rain, fog } = weather(time)
  if (!rain && !fog) return
  c.save()
  if (fog) {
    const mist = c.createLinearGradient(0, 0, 0, h * 0.8)
    mist.addColorStop(0, '#eef5fc00')
    mist.addColorStop(horizon / (h * 0.8), '#ebf3fade')
    mist.addColorStop(1, '#fafcff00')
    c.globalAlpha = fog * 0.82
    c.fillStyle = mist
    c.fillRect(0, 0, w, h)
  } else {
    c.globalAlpha = rain * 0.24
    c.fillStyle = '#192e52'
    c.fillRect(0, 0, w, h)
    if (!reduce) {
      c.strokeStyle = '#e7faff'
      c.lineWidth = 1
      c.beginPath()
      for (let n = 0; n < Math.min(280, w * 0.32); n++) {
        const speed = 600 + (n % 7) * 34,
          x = (((n * 197.35 - time * speed * 0.21) % (w + 10)) + w + 10) % (w + 10)
        const y = (n * 523.47 + time * speed) % (h + 20)
        c.moveTo(x, y)
        c.lineTo(x - 3, y + 14)
      }
      c.stroke()
    }
  }
  c.restore()
}
