// 조작 중 그림자 갱신 제어만 검사한다. 그림자 지도는 autoUpdate·needsUpdate만 가진 객체로 대신한다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createRoot } from '@react-three/fiber'
import { createInteraction } from './interaction.js'
import { createShadowGate, withoutShadowUpdate } from './interactionShadows.js'
import InteractionShadows from './InteractionShadows.jsx'

const map = (autoUpdate = true) => ({ autoUpdate, needsUpdate: false })

beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true) })
afterEach(() => { vi.unstubAllGlobals() })

it('조작 중에는 자동 갱신을 멈추고 손을 떼면 원래 값으로 돌린 뒤 다음 프레임 갱신을 요청한다', () => {
  const m = map(), gate = createShadowGate(m)
  gate.interaction(true)
  gate.interaction(true) // 두 번 와도 원래 값을 한 번만 저장
  expect(m.autoUpdate).toBe(false)
  for (let i = 0; i < 5; i++) gate.frame()
  expect(m.needsUpdate).toBe(false) // freeze 정책은 조작 중 갱신하지 않음
  gate.interaction(false)
  expect(m).toMatchObject({ autoUpdate: true, needsUpdate: true })
  expect(gate.active).toBe(false)
})

it('조작 전에 꺼져 있던 자동 갱신은 끝난 뒤에도 꺼진 채로 둔다', () => {
  const m = map(false), gate = createShadowGate(m)
  gate.interaction(true)
  gate.interaction(false)
  expect(m).toMatchObject({ autoUpdate: false, needsUpdate: true })
})

it('interval 정책은 조작 중 N 프레임마다만 갱신을 요청한다 (되돌리기 대비)', () => {
  const m = map(), gate = createShadowGate(m, { mode: 'interval', every: 3 })
  const asked = []
  gate.interaction(true)
  for (let i = 1; i <= 7; i++) { gate.frame(); asked.push(m.needsUpdate); m.needsUpdate = false }
  expect(asked).toEqual([false, false, true, false, false, true, false])
  gate.interaction(false)
  gate.frame()
  expect(m).toMatchObject({ autoUpdate: true, needsUpdate: true })
})

it('깊이 패스 도우미는 직전 값을 그대로 돌려놓고 예외가 나도 복원한다', () => {
  for (const before of [true, false]) {
    const m = map(before)
    expect(withoutShadowUpdate(m, () => m.autoUpdate)).toBe(false)
    expect(m.autoUpdate).toBe(before)
    expect(() => withoutShadowUpdate(m, () => { throw Error('draw') })).toThrow('draw')
    expect(m.autoUpdate).toBe(before)
  }
})

it('캔버스에 붙으면 조작 신호를 따르고 조작 중에 떨어져도 그림자 갱신을 되살린다', async () => {
  const shadowMap = map(), signal = createInteraction()
  const root = createRoot({})
  await root.configure({ gl: { render() {}, setSize() {}, setPixelRatio() {}, shadowMap },
    frameloop: 'never', dpr: 1, size: { width: 64, height: 64 } })
  await act(async () => { root.render(<InteractionShadows signal={signal} />) })
  signal.start()
  expect(shadowMap.autoUpdate).toBe(false)
  signal.end()
  expect(shadowMap).toMatchObject({ autoUpdate: true, needsUpdate: true })
  shadowMap.needsUpdate = false
  signal.start()
  await act(async () => root.unmount())
  expect(shadowMap).toMatchObject({ autoUpdate: true, needsUpdate: true })
  signal.end() // 떨어진 뒤의 신호는 영향 없음
  shadowMap.needsUpdate = false
  signal.start()
  expect(shadowMap.autoUpdate).toBe(true)
})
