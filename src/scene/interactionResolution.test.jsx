// 조작 중 DPR 낮춤만 검사한다. 렌더러는 setPixelRatio·setSize만 가진 객체로 대신한다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act, createRoot } from '@react-three/fiber'
import { createInteraction } from './interaction.js'
import { createResolutionGate, INTERACTION_DPR, resolveDpr } from './interactionResolution.js'
import InteractionResolution from './InteractionResolution.jsx'

beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true) })
afterEach(() => { vi.unstubAllGlobals() })

function fake(start, max) {
  const state = { dpr: start, max, calls: [] }
  const gate = createResolutionGate({
    getDpr: () => state.dpr,
    setDpr: (v) => { state.calls.push(v); state.dpr = v },
    target: () => state.max,
    low: 1,
  })
  return { state, gate }
}

it('기본값은 null(끔)이고, null이면 조작해도 아무것도 바꾸지 않는다 (대표 결정 D3)', () => {
  expect(INTERACTION_DPR).toBe(null)
  const calls = []
  const gate = createResolutionGate({ getDpr: () => 1.25, setDpr: (v) => calls.push(v), target: () => 1.25, low: null })
  gate.interaction(true); gate.frame(); gate.interaction(false); gate.dispose()
  expect(calls).toEqual([])
})

it('설정 범위로 기기 DPR을 자르는 규칙은 R3F와 같다', () => {
  expect(resolveDpr([1, 1.25], 3)).toBe(1.25)
  expect(resolveDpr([1, 1.5], 1)).toBe(1)
  expect(resolveDpr(1, 3)).toBe(1)
})

it('조작 중에만 DPR을 1로 낮추고 손을 떼면 설정 최대값으로 돌린다', () => {
  const { state, gate } = fake(1.25, 1.25)
  gate.interaction(true)
  gate.interaction(true)
  expect(state.dpr).toBe(1)
  gate.interaction(false)
  expect(state.dpr).toBe(1.25)
  expect(state.calls).toEqual([1, 1.25])
})

it('기기 DPR이 1이면 아무것도 바꾸지 않는다', () => {
  const { state, gate } = fake(1, 1)
  gate.interaction(true); gate.frame(); gate.interaction(false)
  expect(state.calls).toEqual([])
})

it('조작 중 다른 곳이 DPR을 되돌리면 다음 프레임에 다시 낮추고, 조작이 아닐 때는 건드리지 않는다', () => {
  const { state, gate } = fake(1.25, 1.25)
  gate.frame()
  expect(state.calls).toEqual([])
  gate.interaction(true)
  state.dpr = 1.25 // Scene 다시 그리기로 R3F가 설정값을 다시 적용
  gate.frame()
  gate.frame()
  expect(state.calls).toEqual([1, 1])
})

it('조작 중 성능 감시가 최대값을 1로 낮췄으면 손을 떼도 1을 유지한다', () => {
  const { state, gate } = fake(1.25, 1.25)
  gate.interaction(true)
  state.max = 1
  gate.interaction(false)
  expect(state.dpr).toBe(1)
  expect(state.calls).toEqual([1])
})

it.skipIf(INTERACTION_DPR == null)('캔버스에 붙으면 조작 신호를 따라 렌더러 픽셀 비율을 바꾸고 조작 중에 떨어져도 되돌린다', async () => {
  // 검사 환경에는 window가 없어 R3F가 배열 dpr을 기기 DPR 1로 계산하므로 숫자로 준다
  const signal = createInteraction()
  const gl = { render() {}, setSize: vi.fn(), setPixelRatio: vi.fn() }
  const root = createRoot({})
  await root.configure({ gl, frameloop: 'never', dpr: 1.25, size: { width: 64, height: 64 } })
  let store
  await act(async () => { store = root.render(<InteractionResolution dpr={1.25} signal={signal} />) })
  const dpr = () => store.getState().viewport.dpr
  expect(dpr()).toBe(1.25)
  signal.start()
  expect(dpr()).toBe(1)
  expect(gl.setPixelRatio).toHaveBeenLastCalledWith(1)
  signal.end()
  expect(dpr()).toBe(1.25)
  expect(gl.setPixelRatio).toHaveBeenLastCalledWith(1.25)
  signal.start()
  await act(async () => root.unmount())
  expect(dpr()).toBe(1.25)
})

it.skipIf(INTERACTION_DPR != null)('기본값(끔)으로 캔버스에 붙으면 조작·프레임·해제 동안 DPR과 버퍼 크기를 바꾸지 않는다', async () => {
  const signal = createInteraction()
  const gl = { render() {}, setSize: vi.fn(), setPixelRatio: vi.fn() }
  const root = createRoot({})
  await root.configure({ gl, frameloop: 'never', dpr: 1.5, size: { width: 64, height: 64 } })
  let store
  await act(async () => { store = root.render(<InteractionResolution dpr={1.5} signal={signal} />) })
  const dpr = () => store.getState().viewport.dpr
  const calls = () => [gl.setPixelRatio.mock.calls.length, gl.setSize.mock.calls.length]
  const before = calls()
  expect(dpr()).toBe(1.5)
  signal.start()
  expect(signal.active).toBe(true)
  await act(async () => store.getState().advance(16))
  expect(dpr()).toBe(1.5)
  signal.end()
  await act(async () => store.getState().advance(32))
  expect(dpr()).toBe(1.5)
  signal.start()
  await act(async () => root.unmount())
  expect(dpr()).toBe(1.5)
  expect(calls()).toEqual(before)
})
