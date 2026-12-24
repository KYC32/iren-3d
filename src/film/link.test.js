import { test, expect } from 'vitest'
import { coverZoom } from './link.js'

test('화면이 영상보다 넓적할 때만 3D 를 확대', () => {
  expect(coverZoom(1440 / 900, 16 / 9)).toBe(1)          // 양옆만 잘림 → 세로 시야각 그대로
  expect(coverZoom(1920 / 960, 16 / 9)).toBeCloseTo(1.125) // 위아래가 잘림
  expect(coverZoom(390 / 664, 390 / 845)).toBeCloseTo(845 / 664)
})
