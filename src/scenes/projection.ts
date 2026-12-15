import { type Point, pondWidth, pondLength } from '../core/model'
export const horizonAt = (w: number, h: number) => Math.round(h * (w < h ? 0.263 : 0.316))
export function pixelRatio(w: number, h: number, dpr: number) {
  return Math.max(1, Math.min(dpr, 3, Math.sqrt(4_300_000 / (w * h)), 4096 / Math.max(w, h)))
}
export function projection(w: number, h: number) {
  const top = horizonAt(w, h) + 0.02 * h,
    bottom = h - Math.max(h < 700 ? 96 : 119, 0.135 * h),
    sx = (w - Math.max(34, 0.042 * w)) / pondWidth,
    sy = (bottom - top) / pondLength
  return {
    project: ({ x, y }: Point) => ({ x: w * 0.5 + sx * x, y: bottom - sy * y }),
    invert: ({ x, y }: Point) => ({ x: (x - w * 0.5) / sx, y: (bottom - y) / sy }),
  }
}
