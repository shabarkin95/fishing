import type { Game } from '../core/model'

const tracks = [
  { file: 'river', name: 'Тихая река' },
  { file: 'window', name: 'Свет в окне' },
  { file: 'light', name: 'Вечерние огни' },
  { file: 'reeds', name: 'Шелест камышей' },
  { file: 'wharf', name: 'Старый причал' },
]

export class Radio {
  enabled = false
  private media?: HTMLAudioElement
  private context?: AudioContext
  private gain?: GainNode
  private track?: (typeof tracks)[number]
  private queue: typeof tracks = []
  private attempt = 0
  private buffered = false
  private source?: AudioBufferSourceNode

  constructor(
    private settings: () => Game['settings'],
    private changed: () => void,
    private unavailable: () => void,
  ) {}

  get title() {
    return this.enabled && this.track ? 'Радио · ' + this.track.name : 'Включить радио'
  }

  toggle() {
    if (this.enabled) {
      this.stop()
      return
    }
    const media = (this.media ??= this.createPlayer())
    this.enabled = true
    if (!this.track) this.next()
    this.play(media)
  }

  volume() {
    const { mute, master, radio } = this.settings()
    const level = mute ? 0 : (master * radio) / 10000
    if (this.gain && this.context) {
      this.gain.gain.setTargetAtTime(level, this.context.currentTime, 0.02)
    } else if (this.media) {
      this.media.volume = level
    }
  }

  private createPlayer() {
    const media = new Audio()
    media.preload = 'none'
    media.addEventListener('ended', () => {
      if (!this.enabled) return
      this.next()
      this.play(media)
    })
    media.addEventListener('error', () => this.fallback(this.attempt))
    // Use a gain node so the volume slider works on iOS, where an audio
    // element's volume property does not control hardware playback.
    const AudioEngine =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (AudioEngine) {
      try {
        this.context = new AudioEngine()
        this.gain = this.context.createGain()
        this.gain.gain.value = 0
        this.context
          .createMediaElementSource(media)
          .connect(this.gain)
          .connect(this.context.destination)
      } catch {
        this.gain = undefined
      }
    }
    return media
  }

  private next() {
    if (!this.queue.length) {
      this.queue = [...tracks]
      for (let i = this.queue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]
      }
      if (this.queue[0] === this.track) this.queue.push(this.queue.shift()!)
    }
    this.track = this.queue.shift()!
    if (!this.buffered) this.media!.src = this.url
  }

  private get url() {
    return './assets/audio/radio/' + this.track!.file + '.mp3'
  }

  private play(media: HTMLAudioElement) {
    const attempt = ++this.attempt
    this.volume()
    if (this.context?.state === 'suspended') void this.context.resume().catch(() => {})
    this.changed()
    if (this.buffered) void this.playBuffer(attempt)
    else void media.play().catch(() => this.fallback(attempt))
  }

  // Some WebKit builds can decode MP3 in Web Audio but reject the same
  // file through the streaming media element.
  private fallback(attempt: number) {
    if (!this.enabled || this.buffered || attempt !== this.attempt) return
    this.buffered = true
    this.media?.pause()
    void this.playBuffer(attempt)
  }

  private async playBuffer(attempt: number) {
    const { context, gain } = this
    if (!context || !gain) return this.failed()
    try {
      const response = await fetch(this.url)
      if (!response.ok) throw Error('Radio track unavailable')
      const buffer = await context.decodeAudioData(await response.arrayBuffer())
      if (!this.enabled || attempt !== this.attempt) return
      const source = (this.source = context.createBufferSource())
      source.buffer = buffer
      source.connect(gain)
      source.onended = () => {
        source.disconnect()
        if (this.source !== source) return
        this.source = undefined
        this.next()
        this.play(this.media!)
      }
      source.start()
    } catch {
      if (attempt === this.attempt) this.failed()
    }
  }

  private stop() {
    this.enabled = false
    this.attempt++
    this.media?.pause()
    const source = this.source
    this.source = undefined
    source?.stop()
    this.changed()
  }

  private failed() {
    if (!this.enabled) return
    this.stop()
    this.track = undefined
    this.unavailable()
  }
}
