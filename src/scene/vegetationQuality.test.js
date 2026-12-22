import { expect, it } from 'vitest'
import { MOBILE_VEGETATION, thinPlants, vegetationKeep } from './vegetationQuality.js'

const plants = Array.from({ length: 1000 }, (_, i) => ({ id: i }))

it('keeps every plant by default on any device', () => {
  expect(MOBILE_VEGETATION).toBe(1)
  expect(vegetationKeep(true)).toBe(1)
  expect(vegetationKeep(false)).toBe(1)
  expect(thinPlants(plants, 1)).toBe(plants)
})

it('keeps about the given share, the same plants each time, spread over the list', () => {
  const half = thinPlants(plants, 0.5)
  expect(half.length).toBeGreaterThan(480)
  expect(half.length).toBeLessThan(520)
  expect(thinPlants(plants, 0.5)).toEqual(half)
  // spread: each tenth of the list keeps 40-60% of its plants
  for (let k = 0; k < 10; k++) {
    const n = half.filter(p => p.id >= k * 100 && p.id < (k + 1) * 100).length
    expect(n).toBeGreaterThanOrEqual(40)
    expect(n).toBeLessThanOrEqual(60)
  }
  expect(thinPlants(plants, 0)).toEqual([])
})
