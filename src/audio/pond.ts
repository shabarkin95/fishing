import profiles from '../../data/audio_profiles.json'
import { weather } from '../core/conditions'
import { LakeAmbience } from './lakes'
import { makeCough } from './cough'
import type { Game } from '../core/model'
import { makeSplash } from './splash'
type Channel = 'water' | 'nature' | 'insects' | 'gear' | 'ui'
export class PondAudio {
  ctx?: AudioContext
  master?: GainNode
  noise?: AudioBuffer
  water?: GainNode
  private ambience = new LakeAmbience()
  drops: AudioBuffer[] = []
  private winding = false
  private nextClick = 0
  constructor(private get: () => Game) {}
  private joy?: Promise<AudioBuffer | null>
  private voice?: GainNode
  private celebrating = false
  private coughSample?: AudioBuffer
  private paused = true
  private splashes = new Set<AudioBufferSourceNode>()
  private inhale?: { src: AudioBufferSourceNode; gain: GainNode }
  unlock() {
    const AC =
      window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    this.paused = false
    if (!this.ctx || this.ctx.state === 'closed') {
      // iOS uses the ambient audio session by default and may mute Web Audio.
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
      try {
        if (session) session.type = 'playback'
      } catch {
        /* Older WebKit. */
      }
      let a: AudioContext
      try {
        a = this.ctx = new AC()
      } catch {
        return
      }
      this.drops = []
      void fetch('./assets/audio/cough.wav')
        .then((response) => response.arrayBuffer())
        .then((data) => a.decodeAudioData(data))
        .then((buffer) => {
          if (this.ctx === a) this.coughSample = buffer
        })
        .catch(() => {
          /* Use the synthesized fallback if decoding fails. */
        })
      const out = (this.master = a.createGain())
      out.gain.value = 0
      const compressor = a.createDynamicsCompressor()
      this.voice = a.createGain()
      this.voice.connect(compressor)
      this.joy = fetch('./assets/audio/joy.mp3')
        .then((response) => response.arrayBuffer())
        .then((data) => a.decodeAudioData(data))
        .catch(() => null)
      out.connect(compressor)
      compressor.connect(a.destination)
      this.resume(a)
      a.onstatechange = () => {
        if (!this.paused && !document.hidden && (a.state as string) === 'interrupted')
          void a.resume().catch(() => {})
      }
      const buf = (this.noise = a.createBuffer(1, a.sampleRate * 5, a.sampleRate)),
        d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
      for (let i = 0; i < 2; i++) {
        const samples = makeSplash(a.sampleRate, 420 + i)
        const sample = a.createBuffer(1, samples.length, a.sampleRate)
        sample.getChannelData(0).set(samples)
        this.drops.push(sample)
      }
      const src = a.createBufferSource(),
        filter = a.createBiquadFilter(),
        gain = (this.water = a.createGain())
      gain.gain.value = 0
      src.buffer = buf
      src.loop = true
      filter.type = 'lowpass'
      filter.frequency.value = 740
      src.connect(filter).connect(gain).connect(out)
      src.start()
    } else if (this.ctx.state !== 'running') this.resume(this.ctx)
    this.volume()
  }
  // Start the source synchronously in the trusted gesture, including touchend.
  private resume(a: AudioContext) {
    void a.resume().catch(() => {})
    const kick = a.createBufferSource()
    kick.buffer = a.createBuffer(1, 1, a.sampleRate)
    kick.connect(a.destination)
    kick.onended = () => kick.disconnect()
    kick.start(0)
  }
  volume() {
    const s = this.get().settings
    const level = s.mute ? 0 : s.master / 100
    if (!this.ctx) return
    this.master?.gain.setTargetAtTime(this.paused ? 0 : level, this.ctx.currentTime, 0.015)
    this.voice?.gain.setTargetAtTime((level * s.ui) / 100, this.ctx.currentTime, 0.015)
  }
  pause() {
    this.paused = true
    this.reel(false)
    this.ambience.stop()
    this.stopInhale()
    this.volume()
    if (!this.celebrating) void this.ctx?.suspend().catch(() => {})
  }
  async celebrate() {
    const a = this.ctx,
      voice = this.voice
    if (!a || !voice || this.celebrating) return
    this.celebrating = true
    const finish = () => {
      this.celebrating = false
      if (this.paused) this.pause()
    }
    const clip = await this.joy
    if (!clip || this.ctx !== a) return finish()
    const source = a.createBufferSource()
    source.buffer = clip
    source.connect(voice)
    source.onended = finish
    source.start(a.currentTime + 0.12)
  }
  sound(ch: Channel, freq: number, end: number, len: number, amp: number, noise = false, delay = 0) {
    const a = this.ctx
    if (!a || !this.master || this.paused) return
    const t = a.currentTime + delay,
      g = a.createGain(),
      filter = a.createBiquadFilter()
    const src = noise ? a.createBufferSource() : a.createOscillator()
    if ('buffer' in src) {
      src.buffer = this.noise!
      filter.type = 'bandpass'
      filter.Q.value = 0.72
    }
    const hz = 'frequency' in src ? src.frequency : filter.frequency
    hz.setValueAtTime(freq, t)
    hz.exponentialRampToValueAtTime(end, t + len)
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime((amp * this.get().settings[ch]) / 100, t + len * 0.095)
    g.gain.exponentialRampToValueAtTime(0.00001, t + len)
    if (noise) src.connect(filter).connect(g)
    else src.connect(g)
    g.connect(this.master)
    src.start(t)
    src.stop(t + len)
  }
  reel(pull: boolean) {
    this.winding = pull
    if (pull) this.reelClick()
  }
  private reelClick() {
    const a = this.ctx
    if (!a || this.paused) return
    const s = this.get()
    const starter = s.gear.reel === 'reel_01'
    this.sound('gear', starter ? 1800 : 2400, 680, 0.058, 0.23 + s.rig.tension * 0.12, true)
    this.nextClick = a.currentTime + (starter ? 0.137 : 0.114)
  }
  step() {
    const s = this.get(),
      t = s.time
    if (!this.ctx || !this.water) return
    const index = Number(s.journal.place.slice(-2)) - 1
    const mix = profiles[index]
    const { rain, wind } = weather(s)
    this.water.gain.setTargetAtTime(
      ((mix.waterGain * 0.28 +
        0.07 * rain +
        0.03 * wind +
        0.025 * Math.sin(t * 2.7) +
        0.018 * Math.cos(t * 4.3)) *
        s.settings.water) /
        100,
      this.ctx.currentTime,
      0.12,
    )
    if (this.master && !this.paused && this.ctx.state === 'running')
      this.ambience.step(s, this.ctx, this.master)
    if (this.winding && s.phase === 'FIGHT' && this.ctx.currentTime >= this.nextClick) this.reelClick()
  }
  splash(level = 1) {
    this.playSplash(level, level === 1 ? 0 : 1, 0.93 + Math.random() * 0.15)
  }
  netSplash(lifting: boolean) {
    if (lifting) {
      this.playSplash(0.66, 1, 1.06)
      this.playSplash(0.22, 0, 1.24, 0.22)
    } else {
      this.playSplash(0.81, 0, 0.89)
      this.playSplash(0.21, 1, 1.15, 0.12)
    }
  }
  private playSplash(level: number, sample: number, speed: number, delay = 0) {
    const a = this.ctx
    if (!a || !this.master || this.paused) return
    const src = a.createBufferSource(),
      gain = a.createGain()
    this.splashes.add(src)
    src.onended = () => {
      this.splashes.delete(src)
      src.disconnect()
      gain.disconnect()
    }
    src.buffer = this.drops[sample]
    src.playbackRate.value = speed
    gain.gain.value = (1.22 * level * this.get().settings.water) / 100
    src.connect(gain).connect(this.master)
    src.start(a.currentTime + delay)
  }
  beginInhale() {
    this.stopInhale()
    const a = this.ctx
    if (!a || !this.master || !this.noise || this.paused) return
    const src = a.createBufferSource(),
      gain = a.createGain(),
      filter = a.createBiquadFilter()
    const t = a.currentTime,
      level = this.get().settings.gear / 100
    src.buffer = this.noise
    src.loop = true
    filter.type = 'bandpass'
    filter.Q.value = 1.6
    filter.frequency.setValueAtTime(980, t)
    filter.frequency.exponentialRampToValueAtTime(2750, t + 1.9)
    filter.frequency.exponentialRampToValueAtTime(1850, t + 4)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level * 0.47, t + 0.18)
    gain.gain.linearRampToValueAtTime(level * 0.69, t + 2.7)
    gain.gain.linearRampToValueAtTime(level * 0.17, t + 5)
    src.connect(filter).connect(gain).connect(this.master)
    src.start()
    this.inhale = { src, gain }
  }
  stopInhale() {
    if (!this.inhale || !this.ctx) return
    const t = this.ctx.currentTime,
      { src, gain } = this.inhale
    gain.gain.cancelScheduledValues(t)
    gain.gain.setTargetAtTime(0, t, 0.018)
    src.stop(t + 0.075)
    this.inhale = undefined
  }
  exhale(force: number) {
    const len = 0.9 + force * 1.95
    this.sound('gear', 1150, 420, len, 0.61 + force * 0.44, true, 1)
    this.sound('gear', 2400, 920, len * 0.87, 0.2 + force * 0.16, true, 1.05)
  }
  cough() {
    const a = this.ctx
    if (!a || !this.master || this.paused) return
    let sample = this.coughSample
    if (!sample) {
      const voice = makeCough(a.sampleRate, Math.floor(Math.random() * 65535))
      sample = a.createBuffer(1, voice.length, a.sampleRate)
      sample.getChannelData(0).set(voice)
    }
    const src = a.createBufferSource(),
      gain = a.createGain()
    gain.gain.value = this.get().settings.gear / 100
    src.buffer = sample
    if (this.coughSample) src.playbackRate.value = 0.94 + Math.random() * 0.04
    src.connect(gain).connect(this.master)
    src.start(a.currentTime + 0.03)
  }
  event(phase: string, previous: string) {
    if (phase === 'CAUGHT' || previous === 'CAUGHT') {
      for (const src of this.splashes) src.stop()
      this.splashes.clear()
      return
    }
    if (phase === 'CASTING') this.sound('gear', 2700, 850, 0.33, 0.23, true)
    if (phase === 'WAIT' && previous === 'CASTING') this.splash()
    if (phase === 'BITE') this.splash(0.55)
    if (phase === 'AIM' && this.get().message.match(/Обрыв|сломалась/))
      this.sound('gear', 4500, 160, 0.2, 0.9, true)
  }
}
