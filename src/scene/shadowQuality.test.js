import { expect, it } from 'vitest'
import { DESKTOP_SHADOW_MAP, MOBILE_SHADOW_MAP, shadowMapSize } from './shadowQuality.js'

it('keeps the current shadow map sizes by default', () => {
  expect(DESKTOP_SHADOW_MAP).toBe(2048)
  expect(MOBILE_SHADOW_MAP).toBe(1024)
  expect(shadowMapSize({ coarse: false })).toBe(2048)
  expect(shadowMapSize({ coarse: true })).toBe(1024)
})

it('records with the desktop size on any device', () => {
  expect(shadowMapSize({ record: true, coarse: true })).toBe(2048)
})
