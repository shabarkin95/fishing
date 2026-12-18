import { eco } from '../data/catalog'
import { clamp, random, type Game } from './model'

export const periods = ['morning', 'day', 'evening', 'night'] as const
export const skies = ['clear', 'fog', 'rain', 'wind'] as const
export const periodNames = {
  auto: 'Авто',
  morning: 'Утро',
  day: 'День',
  evening: 'Вечер',
  night: 'Ночь',
}
export const skyNames = { auto: 'Авто', clear: 'Ясно', fog: 'Туман', rain: 'Дождь', wind: 'Ветер' }
export type Conditions = {
  clock: 'auto' | (typeof periods)[number]
  sky: 'auto' | (typeof skies)[number]
  seed: number
}
export function clock(s: Game) {
  const hour =
    s.conditions.clock === 'auto'
      ? ((s.time / eco.dayLengthSec + 0.33) % 1) * 24
      : { morning: 7, day: 13, evening: 19, night: 1 }[s.conditions.clock]
  const index = hour < 5 || hour >= 22 ? 3 : hour < 11 ? 0 : hour < 17 ? 1 : 2
  return { hour, index, period: periods[index] }
}

// Reconstruct the same weather from saved game time and an independent seed.
export function weather(s: Game) {
  const mix = (from: (typeof skies)[number], to: (typeof skies)[number], amount: number) => ({
    rain: (from === 'rain' ? 1 - amount : 0) + (to === 'rain' ? amount : 0),
    fog: (from === 'fog' ? 1 - amount : 0) + (to === 'fog' ? amount : 0),
    wind: (from === 'wind' ? 1 - amount : 0) + (to === 'wind' ? amount : 0),
    sky: amount < 0.5 ? from : to,
  })
  const { seed, sky } = s.conditions
  if (sky !== 'auto') return mix(sky, sky, 1)
  const draw = (slot: number, salt: number) =>
    random({ seed: seed ^ Math.imul(slot, 0x9e3779b1) ^ salt })
  const boundary = (slot: number) => slot * 122 + (slot === 0 ? 0 : (draw(slot, 19) - 0.5) * 70)
  let slot = Math.floor(s.time / 122)
  if (slot > 0 && s.time < boundary(slot)) slot--
  if (s.time >= boundary(slot + 1)) slot++
  const at = (index: number) => skies[Math.floor(draw(index, 71) * skies.length)]
  const fade = clamp((s.time - boundary(slot)) / 12)
  return mix(at(Math.max(0, slot - 1)), at(slot), fade * fade * (3 - 2 * fade))
}

// Morning, daytime, evening, night. These are game balance values.
const activity: Record<string, readonly number[]> = {
  fish_001: [1.12, 1.28, 0.96, 0.68],
  fish_002: [1.16, 1.3, 0.85, 0.66],
  fish_003: [1.0, 0.9, 1.18, 1.32],
  fish_004: [1.24, 1.09, 1.17, 0.68],
  fish_006: [1.22, 1.02, 1.19, 0.73],
  fish_007: [1.11, 1.32, 0.9, 0.66],
  fish_008: [1.09, 1.13, 1.22, 0.75],
  fish_009: [1.26, 1.16, 0.89, 0.69],
  fish_010: [1.45, 0.89, 1.31, 0.82],
  fish_011: [1.08, 1.25, 1.0, 0.81],
  fish_012: [1.3, 0.91, 1.22, 0.68],
  fish_013: [1.34, 0.75, 1.35, 0.9],
  fish_014: [0.94, 0.8, 1.26, 1.32],
  fish_015: [1.25, 0.92, 1.27, 0.78],
  fish_016: [1.23, 1.2, 1.15, 0.68],
  fish_017: [1.17, 1.3, 0.93, 0.66],
  fish_018: [1.32, 1.11, 1.1, 0.64],
  fish_019: [1.12, 0.68, 1.35, 1.42],
  fish_020: [0.78, 0.63, 1.26, 1.55],
  fish_021: [1.4, 0.87, 1.34, 0.7],
  fish_060: [0.99, 0.83, 1.2, 1.23],
  fish_061: [1.15, 1.02, 1.21, 0.8],
  fish_064: [1.15, 1.23, 0.95, 0.67],
  fish_066: [1.22, 1.23, 0.89, 0.66],
  fish_069: [1.26, 1.04, 1.13, 0.74],
  fish_070: [1.1, 1.1, 1.22, 0.75],
  fish_071: [0.98, 0.86, 1.25, 1.17],
}
export const biteActivity = (fishId: string, period: number) => activity[fishId]?.[period] ?? 1
