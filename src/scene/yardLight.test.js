import { describe, it, expect, afterEach } from 'vitest'
import { yardLevel, yardAt, YARD_TONES, paintYard, yard } from './yardLight.js'
import { dimAtNight, SKY } from './nightLights.js'
import { MeshStandardMaterial } from 'three'

const at = (status, x = 0, extra = {}) => ({ buildingId: 'b' + x, x, z: 0, w: 4, d: 6, kind: 'datahall_liquid', status, ...extra })
const sum = (rgb) => rgb.reduce((a, b) => a + b, 0)

describe('밤 마당 조명', () => {
  it('가동·인수만 환하고, 시운전은 약하고, 공사·계획·빈 칸은 꺼짐', () => {
    expect(yardLevel(at('operating'))).toBe(1)
    expect(yardLevel(at('delivered'))).toBe(1)
    expect(yardLevel(at('commissioning'))).toBeLessThan(0.5)
    expect(yardLevel(at('commissioning'))).toBeGreaterThan(0)
    expect(yardLevel(at('decommissioning'))).toBeGreaterThan(0)
    expect(yardLevel(at('decommissioning'))).toBeLessThan(yardLevel(at('commissioning')) / 2)
    for (const status of ['under_construction', 'planned', 'announced']) expect(yardLevel(at(status))).toBe(0)
    expect(yardLevel(at('operating', 0, { asLot: true }))).toBe(0)
    expect(yardLevel({ ...at('planned'), buildingId: null })).toBe(0)
  })
  it('가동 건물 바로 옆 칸(간격 1.4)의 공사 현장은 거의 밝아지지 않음', () => {
    const blocks = [at('operating', 0), at('under_construction', 5.4)]
    const own = sum(yardAt(0, 0, blocks, YARD_TONES))
    expect(sum(yardAt(5.4, 0, blocks, YARD_TONES))).toBeLessThan(own * 0.001)
    expect(sum(yardAt(3.4, 0, blocks, YARD_TONES))).toBeLessThan(own * 0.08) // 공사 칸의 가장 가까운 모서리
  })
  it('AI 홀은 차가운 빛, 채굴동은 따뜻한 빛', () => {
    const [r, , b] = yardAt(0, 0, [at('operating')], YARD_TONES)
    expect(b).toBeGreaterThan(r)
    const warm = yardAt(0, 0, [at('operating', 0, { kind: 'miner_hall' })], YARD_TONES)
    expect(warm[0]).toBeGreaterThan(warm[2])
  })
  it('캠퍼스를 떠나면 불빛 지도를 치움', () => {
    const before = yard.yardMap.value
    const clear = paintYard([at('operating')], 20)
    expect(yard.yardMap.value).not.toBe(before)
    clear()
    expect(yard.yardMap.value).toBe(before)
  })
})

describe('밤에 색 낮추기', () => {
  afterEach(() => { SKY.night = 0 })
  it('낮에는 원래 색, 밤에는 level 배, level 이 없으면 그대로', () => {
    const m = new MeshStandardMaterial({ color: '#ffffff' })
    SKY.night = 1
    dimAtNight(m)
    expect(m.color.r).toBe(1)
    dimAtNight(m, 0.6)
    expect(m.color.r).toBeCloseTo(0.6)
    SKY.night = 0
    dimAtNight(m, 0.6)
    expect(m.color.r).toBe(1)
  })
})
