import profiles from '../../data/audio_profiles.json'
import type { Game } from '../core/model'
import { clock, weather } from '../core/conditions'

const cues = ['bird', 'frog', 'insect', 'water'] as const
type Cue = (typeof cues)[number]
const channels = { bird: 'nature', frog: 'nature', insect: 'insects', water: 'water' } as const
const levels = { bird: 0.16, frog: 0.2, insect: 0.13, water: 0.23 }
const first = { bird: 2, frog: 8, insect: 9, water: 4 }
const interval = { bird: [12, 31], frog: [14, 43], insect: [20, 52], water: [8, 24] }

export class LakeAmbience {
  private place = ''
  private context?: AudioContext
  private samples = new Map<string, AudioBuffer>()
  private active = new Set<AudioBufferSourceNode>()
  private next = { ...first }

  stop() {
    for (const source of this.active) source.stop()
    this.active.clear()
  }

  step(s: Game, context: AudioContext, output: GainNode) {
    const { place } = s.journal
    const mix = profiles[Number(place.slice(-2)) - 1]
    if (context !== this.context) {
      this.stop()
      this.samples.clear()
      this.place = ''
      this.context = context
    }
    if (place !== this.place) {
      this.stop()
      this.place = place
      for (const cue of cues) {
        this.next[cue] = s.time + first[cue] * (0.65 + Math.random() * 0.75)
        const key = place + '/' + cue
        if (!this.samples.has(key))
          void fetch('./assets/audio/lakes/' + key + '.mp3')
            .then((response) =>
              response.ok ? response.arrayBuffer() : Promise.reject(Error('Lake cue unavailable')),
            )
            .then((buffer) => context.decodeAudioData(buffer))
            .then((sample) => {
              if (this.context === context) this.samples.set(key, sample)
            })
            .catch(() => {})
      }
    }
    const { period } = clock(s)
    const { rain, wind } = weather(s)
    for (const cue of cues) {
      if (s.time < this.next[cue]) continue
      const [min, max] = cue === 'bird' ? mix.birdIntervalSec : interval[cue]
      this.next[cue] = s.time + min + Math.random() * (max - min)
      if (cue === 'bird' && period === 'night') continue
      const buffer = this.samples.get(place + '/' + cue)
      const volume = s.settings[channels[cue]]
      if (!buffer || !volume) continue
      const source = context.createBufferSource()
      const gain = context.createGain()
      source.buffer = buffer
      source.playbackRate.value = 0.93 + 0.14 * Math.random()
      const strength =
        cue === 'water'
          ? 0.65 + mix.waterGain + 0.27 * wind
          : cue === 'frog' && period === 'night'
            ? 1.15
            : 1 - 0.3 * rain
      gain.gain.value = (levels[cue] * strength * (0.72 + 0.28 * Math.random()) * volume) / 100
      source.connect(gain).connect(output)
      source.onended = () => {
        source.disconnect()
        gain.disconnect()
        this.active.delete(source)
      }
      this.active.add(source)
      source.start()
    }
  }
}
