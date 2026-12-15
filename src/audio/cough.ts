import { random } from '../core/model'

// Two voiced expirations with a noisy attack, irregular glottal pulses
// and broad vocal-tract resonances. Kept separate from the gameplay seed.
export function makeCough(rate: number, seed: number) {
  const samples = new Float32Array(Math.ceil(0.91 * rate))
  const rng = { seed }
  for (const [delay, length, f0, level] of [
    [0.01, 0.36, 142, 1],
    [0.397, 0.45, 119, 0.75],
  ]) {
    const filters = [
      [635, 126, 1],
      [1180, 175, 0.72],
      [2590, 375, 0.43],
      [3510, 580, 0.17],
    ].map(([hz, bw, amp]) => {
      const r = Math.exp((-Math.PI * bw) / rate)
      return {
        a: 2 * r * Math.cos((2 * Math.PI * hz) / rate),
        b: r * r,
        gain: (1 - r) * amp,
        x: 0,
        y: 0,
      }
    })
    let phase = 0,
      roughness = 1
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate,
        u = t / length
      phase += (f0 * (1 - 0.38 * u + 0.062 * Math.sin(101 * t)) * roughness) / rate
      if (phase >= 1) {
        phase -= 1
        roughness = 0.85 + 0.3 * random(rng)
      }
      const voiced = (Math.exp(-phase * 14) - 0.07) * 3.2 * (1 - Math.exp(-45 * t)) * (1 - u)
      const noise = (random(rng) * 2 - 1) * (0.46 + 1.6 * Math.exp(-32 * t))
      const source = noise + voiced
      let out = noise * 0.065
      for (const f of filters) {
        const next = source + f.a * f.x - f.b * f.y
        f.y = f.x
        f.x = next
        out += next * f.gain
      }
      const envelope = (1 - Math.exp(-t * 390)) * (1 - u) ** 1.85 * (0.91 + 0.09 * Math.sin(136 * t))
      samples[Math.floor(rate * delay) + i] = Math.tanh(out * 0.75) * envelope * level
    }
  }
  return samples
}
