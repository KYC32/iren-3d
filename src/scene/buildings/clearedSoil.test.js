import { describe, it, expect } from 'vitest'
import { soilAt, clearedSoil } from './clearedSoil.js'

describe('비워진 건물 자리의 흙 무늬', () => {
  const at = Array.from({ length: 41 }, (_, i) => i / 20 - 1)
  it('네 변이 완전히 투명해 네모난 색판으로 보이지 않음', () => {
    for (const t of at) for (const [u, v] of [[-1, t], [1, t], [t, -1], [t, 1]]) expect(soilAt(u, v)[1]).toBe(0)
  })
  it('가운데는 옅게 남고 진하지 않아 건물이나 칸으로 읽히지 않음', () => {
    const mid = at.flatMap((u) => at.map((v) => [u, v])).filter(([u, v]) => Math.hypot(u, v) < .4).map(([u, v]) => soilAt(u, v)[1])
    expect(Math.min(...mid)).toBeGreaterThan(.25)
    expect(mid.reduce((a, b) => a + b, 0) / mid.length).toBeLessThan(.65)
  })
  it('그림은 한 번만 만들어 모든 자리가 함께 씀', () => expect(clearedSoil()).toBe(clearedSoil()))
})
