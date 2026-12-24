import { test, expect } from 'vitest'
import { alphaAt, bars, coverBox, lengthText, placeTag, sideOf, tagAt } from './captions.js'

const units = [[1e3, ['킬로미터', 'km']], [1, ['미터', 'm']], [1e-2, ['센티미터', 'cm']], [1e-9, ['나노미터', 'nm']]]
test('축척 막대의 길이는 영상이 그려진 높이에 비례', () => {
  const data = { scale: { fps: 10, v: [-1, -1, -2] }, off: [90, 91] } // 화면 높이 = 10 m → 100 m
  const [a] = bars(data, 0, 800, 60)
  expect(a).toMatchObject({ n: 0, line: 1, text: 1 }); expect(a.px).toBeCloseTo(80)
  expect(bars(data, 0, 1600, 60).find((b) => b.n === 0).px).toBeCloseTo(160)
  expect(bars(data, 95, 800, 60).every((b) => b.line === 0)).toBe(true)
})
test('막대가 바뀔 때 두 글자가 함께 보이지 않음', () => {
  for (let k = 0; k < 100; k++) { const b = bars({ scale: { fps: 10, v: [-1 - k / 100, -1 - k / 100] }, off: [90, 91] }, 0, 800, 60); expect(Math.min(b[0].text, b[1].text)).toBeLessThan(0.02); expect(Math.max(b[0].line, b[1].line)).toBeGreaterThan(0.4) }
})
test('길이 글자', () => {
  expect(lengthText(units, 4, 'ko')).toBe('10 킬로미터'); expect(lengthText(units, -1, 'en')).toBe('10 cm'); expect(lengthText(units, -10, 'ko')).toBe('0.1 나노미터')
})
test('영상이 화면을 채우는 자리', () => {
  expect(coverBox(1440, 900, 16 / 9)).toEqual({ x: -80, y: 0, w: 1600, h: 900 })
  expect(coverBox(820, 1180, 540 / 1170).w).toBe(820)
})
test('글과 이름표는 정해진 동안만', () => {
  expect(alphaAt([1, 2, 5, 6], 3)).toBe(1); expect(alphaAt([1, 2, 5, 6], 6.5)).toBe(0)
  const tag = { t0: 10, fps: 10, at: [[0.2, 0.3, 0.5], [0.4, 0.5, 1]] }
  expect(tagAt(tag, 9)).toBe(null); expect(tagAt(tag, 10.05).x).toBeCloseTo(0.3)
})
test('이름표는 글자가 들어가는 쪽에 두고, 자리가 없어지면 사라짐', () => {
  const box = coverBox(390, 844, 390 / 844), edge = { side: 14, top: 84 }, tag = (x) => ({ off: [0.1, -0.1], at: [[x, 0.5, 1]] })
  expect(sideOf(tag(0.85), box, 390, 150, edge, true)).toBe(-1)
  expect(sideOf(tag(0.3), box, 390, 150, edge, true)).toBe(1)
  expect(placeTag({ x: 0.3, y: 0.5, a: 1 }, [0.1, -0.1], box, 390, 844, 150, edge, true, 1).a).toBe(1)
  expect(placeTag({ x: 0.9, y: 0.5, a: 1 }, [0.1, -0.1], box, 390, 844, 150, edge, true, 1).a).toBe(0)
})
