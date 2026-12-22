import { expect, it } from 'vitest'
import { MOBILE_MAP_DPR_CAP, mapPixelRatioOption } from './mapQuality.js'

it('passes no pixel ratio by default, so maplibre keeps the device ratio', () => {
  expect(MOBILE_MAP_DPR_CAP).toBeNull()
  expect(mapPixelRatioOption({ coarse: true, device: 3 })).toEqual({})
  expect(mapPixelRatioOption({ coarse: false, device: 2 })).toEqual({})
})

it('caps touch devices above the cap and leaves the rest alone', () => {
  expect(mapPixelRatioOption({ coarse: true, device: 3, cap: 2 })).toEqual({ pixelRatio: 2 })
  expect(mapPixelRatioOption({ coarse: true, device: 2, cap: 2 })).toEqual({})
  expect(mapPixelRatioOption({ coarse: false, device: 3, cap: 2 })).toEqual({})
})
