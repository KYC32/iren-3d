import { describe, it, expect } from 'vitest'
import { LAND_REACH, landAxis, landFog, roadStrip, withRealTerrain } from './campusTerrain.js'
import { CAMPUS_LANDSCAPES, outerPlants, terrainHeight } from './campusLandscape.js'
import { CAMPUS_APPEARANCES } from './campusAppearance.js'
import { layoutCampus } from './layoutCampus.js'
import { toneOf } from './sun.js'
import infra from '../../public/data/infra.json'
import grid from './terrain/childress.json'

const layout = layoutCampus(infra.sites.find((s) => s.id === 'childress'))
const { side, road, powerLine } = layout
const profile = withRealTerrain('childress', { ...CAMPUS_LANDSCAPES.childress }, structuredClone(grid), true)

describe('화면 끝까지 이어지는 땅 (차일드레스)', () => {
  it('차일드레스에만 켬', () => {
    expect(Object.keys(CAMPUS_APPEARANCES).filter((id) => CAMPUS_APPEARANCES[id].land)).toEqual(['childress'])
  })
  it('땅 격자는 한쪽으로만 커지고, 부지의 LAND_REACH 배까지 닿음', () => {
    const axis = landAxis(side, 80)
    axis.slice(1).forEach((v, i) => expect(v).toBeGreaterThan(axis[i]))
    expect(axis[0]).toBeCloseTo(-LAND_REACH * side)
    expect(axis.at(-1)).toBeCloseTo(LAND_REACH * side)
  })
  it('실측 자료가 끝난 바깥은 평평함 → 끝에 절벽이 생기지 않음', () => {
    for (let a = 0; a < 12; a++) {
      const r = grid.half_m / grid.m_per_unit * 1.3
      expect(terrainHeight(Math.cos(a) * r, Math.sin(a) * r, side, profile.relief)).toBeCloseTo(-.28)
    }
  })
  // 기본 화면 거리(데스크톱 약 60, 휴대폰 약 110)와 끝까지 멀어진 353, 어느 방향에서 봐도
  it.each([60, 110, 353])('거리 %d: 건물은 흐려지지 않고, 땅 끝은 보이기 전에 하늘빛으로 바뀜', (distance) => {
    const { near, far } = landFog(distance, side)
    const blocks = layout.blocks
    const reach = Math.max(...blocks.map((b) => Math.hypot(Math.abs(b.x) + b.w / 2, Math.abs(b.z) + b.d / 2)))
    // 안개는 화면 깊이로 셈. 처음 화면의 기울기(수평에서 약 45°)에서 가장 뒤 건물의 깊이
    expect(distance + reach * Math.SQRT1_2).toBeLessThan(near)
    // 가장 낮은 각도(세로에서 1.2rad)에서도 6% 미만
    expect((distance + reach * Math.sin(1.2) - near) / (far - near)).toBeLessThan(.06)
    expect(far).toBeLessThan(distance + LAND_REACH * side * Math.sin(1.2))
  })
  it('도로는 사라지지 않고 안개 속까지 이어짐', () => {
    const { rows } = roadStrip(side, road.z, road.depth, profile.relief, true)
    expect(rows.every((r) => r.alpha === 1)).toBe(true)
    expect(rows[0].x).toBeLessThan(-side * 8)
    expect(rows.at(-1).x).toBeGreaterThan(side * 8)
    rows.slice(1).forEach((r, i) => expect(r.x).toBeGreaterThan(rows[i].x))
  })
  it('바깥 식생은 부지 밖에만 있고 도로와 송전선을 비움. 자리는 매번 같음', () => {
    const args = [side, road.z, powerLine.from[1], profile], plants = outerPlants(...args)
    expect(plants.length).toBeGreaterThan(80)
    for (const p of plants) {
      expect(Math.hypot(p.x, p.z)).toBeGreaterThan(side)
      expect(Math.abs(p.z - road.z)).toBeGreaterThan(road.depth / 2 + 1)
      if (p.x < 0) expect(Math.abs(p.z - powerLine.from[1])).toBeGreaterThan(2)
    }
    expect(outerPlants(...args)).toEqual(plants)
  })
})

describe('캔버스 위 글자색이 따르는 하늘', () => {
  it('고른 하늘을 그대로 따르고, 지금 모드는 해 높이를 따름', () => {
    expect(['day', 'dusk', 'night'].map((m) => toneOf(m, 90))).toEqual(['', 'dusk', 'dark'])
    expect([40, 9, 8, -4, -5].map((e) => toneOf('live', e))).toEqual(['', '', 'dusk', 'dusk', 'dark'])
  })
})
