// 건물 라벨 자리 고르기(pickLabelShift) — 터치 영역이 옆 라벨을 덮지 않는지, 떠 있는 단추를 피하는지 확인
import { describe, it, expect } from 'vitest'
import { pickLabelShift, touchRect, unionRect } from './labelPlacement.js'

const safe = { left: 0, right: 400, top: 0, bottom: 600 }
const SHIFTS = [0, -28, 28, -56, 56]
// 높이 20px 짜리 칩 (화면 y=top 에서 시작)
const chip = (top, left = 100, width = 80) => ({ left, right: left + width, top, bottom: top + 20 })

describe('touchRect', () => {
  it('낮은 칩은 가운데를 기준으로 높이 44px, 좌우 4px 넓힌다', () => {
    expect(touchRect(chip(100))).toEqual({ left: 96, right: 184, top: 88, bottom: 132 })
  })
  it('이미 44px 보다 높으면 높이는 그대로 둔다', () => {
    expect(touchRect({ left: 0, right: 10, top: 0, bottom: 60 })).toEqual({ left: -4, right: 14, top: 0, bottom: 60 })
  })
})

describe('unionRect', () => {
  it('여러 사각형을 모두 담는다 · 빈 목록은 null', () => {
    expect(unionRect([chip(100), chip(140, 150)])).toEqual({ left: 100, right: 230, top: 100, bottom: 160 })
    expect(unionRect([])).toBeNull()
  })
})

describe('pickLabelShift', () => {
  it('터치 영역이 없으면(데스크톱) 보이는 간격 6px 만 지키면 제자리', () => {
    const used = [{ rect: chip(100), touch: null }]
    // 아래 칩이 위 칩 끝(120)에서 7px 떨어짐 → 겹치지 않음
    expect(pickLabelShift({ rect: chip(127), touch: null }, SHIFTS, safe, used).shift).toBe(0)
  })

  it('터치 화면: 내 터치 영역이 위 칩을 덮으면 비켜 놓는다', () => {
    // 위 칩(100-120)의 터치 영역은 88-132 라 아래 칩이 127 이든 133 이든 위 칩 쪽 규칙 2도 걸림
    // → 여기서는 위 칩을 "터치 영역이 짧게 잘린" 누를 수 있는 칩으로 두어 규칙 1만 확인
    const used = [{ rect: chip(100), touch: { left: 96, right: 184, top: 100, bottom: 120 } }]
    // 아래 칩(127-147)의 터치 영역은 115-159 → 위 칩(100-120)을 덮음
    const placed = pickLabelShift({ rect: chip(127), touch: touchRect(chip(127)) }, SHIFTS, safe, used)
    expect(placed.shift).not.toBe(0)
    expect(placed.touch.top).toBeGreaterThanOrEqual(120)  // 비킨 뒤엔 위 칩 아래에서 시작
  })

  it('터치 화면: 먼저 놓인 라벨의 터치 영역이 내 칩을 덮어도 비켜 놓는다', () => {
    const used = [{ rect: chip(100), touch: touchRect(chip(100)) }]   // 터치 영역 88-132
    const mine = chip(127)
    const placed = pickLabelShift({ rect: mine, touch: { ...mine, left: mine.left - 4, right: mine.right + 4 } }, SHIFTS, safe, used)
    expect(placed.shift).not.toBe(0)
    expect(placed.rect.top).toBeGreaterThanOrEqual(132)
  })

  it('한쪽이 단추 없는 글자 라벨이면 터치 영역이 덮어도 보이는 간격만 지킨다', () => {
    const text = [{ rect: chip(100), touch: null }]                      // 글자 라벨 (누를 수 없음)
    const placed = pickLabelShift({ rect: chip(127), touch: touchRect(chip(127)) }, SHIFTS, safe, text)
    expect(placed.shift).toBe(0)                                        // 내 터치 영역(115-)이 글자를 덮지만 제자리
  })

  it('터치 영역끼리만 겹치는 것은 허용한다', () => {
    const used = [{ rect: chip(100), touch: touchRect(chip(100)) }]   // 칩 100-120, 터치 88-132
    // 칩 133-153: 남의 터치(…132)·내 터치(121…)가 서로의 칩은 덮지 않음, 터치끼리만 121-132 겹침
    const placed = pickLabelShift({ rect: chip(133), touch: touchRect(chip(133)) }, SHIFTS, safe, used)
    expect(placed.shift).toBe(0)
  })

  it('떠 있는 단추(전력 현황)와 실제로 겹치면 비켜 놓는다', () => {
    const toggle = { left: 90, right: 200, top: 100, bottom: 144 }
    const placed = pickLabelShift({ rect: chip(110), touch: null }, SHIFTS, safe, [{ rect: toggle, touch: null, tight: true }])
    // 칩 110-130: -28(82-102)·+28(138-158)은 아직 단추(100-144)와 겹침 → 위로 56px(54-74)
    expect(placed.shift).toBe(-56)
    expect(placed.rect.bottom).toBeLessThanOrEqual(toggle.top)
  })

  it('떠 있는 단추와 닿지만 않으면(tight) 여유 간격 없이 제자리', () => {
    const toggle = { left: 10, right: 109, top: 144, bottom: 188 }
    // 단추 오른쪽 끝(109)에서 2px 떨어진 카드 — 8px 여유를 적용하면 숨던 경우
    const card = { left: 111, right: 289, top: 184, bottom: 286 }
    expect(pickLabelShift({ rect: card, touch: null }, SHIFTS, safe, [{ rect: toggle, touch: null, tight: true }]).shift).toBe(0)
  })

  it('어디에도 못 놓으면 null (라벨을 숨김)', () => {
    const wall = { left: 0, right: 400, top: 0, bottom: 600 }
    expect(pickLabelShift({ rect: chip(300), touch: null }, SHIFTS, safe, [{ rect: wall, touch: null }])).toBeNull()
  })
})
