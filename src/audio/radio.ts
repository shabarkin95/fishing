import type { Game } from '../core/model'

const tracks = [
  { file: 'river', name: 'Тихая река' },
  { file: 'window', name: 'Свет в окне' },
  { file: 'light', name: 'Вечерние огни' },
]

export class Radio {
  enabled = false
  private media?: HTMLAudioElement
  private context?: AudioContext
  private gain?: GainNode
  private track?: (typeof tracks)[number]
  private queue: typeof tracks = []
  private attempt = 0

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
    media.addEventListener('error', () => this.failed())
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
    this.media!.src = './assets/audio/radio/' + this.track.file + '.mp3'
  }

  private play(media: HTMLAudioElement) {
    const attempt = ++this.attempt
    this.volume()
    if (this.context?.state === 'suspended') void this.context.resume().catch(() => {})
    this.changed()
    void media.play().catch(() => {
      if (attempt === this.attempt) this.failed()
    })
  }

  private stop() {
    this.enabled = false
    this.attempt++
    this.media?.pause()
    this.changed()
  }

  private failed() {
    if (!this.enabled) return
    this.stop()
    this.track = undefined
    this.unavailable()
  }
}
