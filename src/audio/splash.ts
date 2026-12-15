import pcm from './water.json'
// Water Splashes, Michel Baradari, CC BY 3.0. See public/licenses/water.txt.
const bytes = atob(pcm)
const raw = new DataView(Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer)
export function makeSplash(rate: number, seed: number) {
  const fish = seed % 2 === 1
  const start = fish ? 1.26 : 0,
    duration = fish ? 1.45 : 0.95
  const out = new Float32Array(Math.ceil(duration * rate))
  const sample = (n: number) => raw.getInt16(n * 2, true) / 32768
  let peak = 0.01
  for (let i = 0; i < out.length; i++) {
    const t = i / rate,
      x = (start + t) * 22050,
      n = Math.floor(x)
    out[i] =
      (sample(n) + (sample(n + 1) - sample(n)) * (x - n)) * Math.min(1, t * 500, (duration - t) * 10)
    peak = Math.max(peak, Math.abs(out[i]))
  }
  return out.map((x) => (x * 0.91) / peak)
}
