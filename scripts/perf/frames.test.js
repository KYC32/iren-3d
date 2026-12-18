import { test, expect } from 'vitest'
import { drop, frameStats } from './frames.mjs'

test('only submitted ticks in the half-open window count, including completely stalled seconds', () => {
  const frames = [0, 1, 1, 2, 2101, 3000].map(t => ({ tick: t, t }))
  expect(frameStats(frames, 0, 3000)).toMatchObject({
    frames: 4, fps: 4 / 3, p95: 2099, longest: 2099, slowest: { second: 1, fps: 0 },
  })
})
test('p95 uses nearest rank and totals already include shadow passes', () => {
  const rows = Array.from({ length: 21 }, (_, i) => ({
    tick: i, t: i === 20 ? 400 : i * 10, calls: 42, shadow: { calls: 12 },
  }))
  expect(frameStats(rows, 0, 1000)).toMatchObject({
    fps: 21, p95: 10, longest: 210, metrics: { calls: { total: 42, other: 30, shadow: 12 } },
  })
})
test('missing runs stay unknown and negative drop means improvement', () => {
  expect(frameStats([], 0)).toBeNull()
  expect(drop({ fps: 40 }, null)).toBeNull()
  expect(drop({ fps: 40 }, { fps: 44 })).toBeCloseTo(-10)
})
