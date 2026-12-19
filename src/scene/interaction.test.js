// 조작 상태 신호만 검사한다. 가짜 타이머와 Three EventDispatcher만 쓰고 WebGL·DOM은 쓰지 않는다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { EventDispatcher } from 'three'
import { attachInteraction, createInteraction, WHEEL_GAP } from './interaction.js'

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

function watch(signal) {
  const seen = []
  signal.subscribe(active => seen.push(active))
  return seen
}

it('끌기는 controlstart에 켜지고 모든 포인터를 뗀 controlend에 바로 꺼진다', () => {
  const s = createInteraction(), seen = watch(s)
  s.start()
  expect(s.active).toBe(true)
  s.start() // 두 번째 손가락
  s.control(); s.control()
  s.end()
  expect(s.active).toBe(false)
  expect(seen).toEqual([true, false])
  expect(vi.getTimerCount()).toBe(0) // 끌기 중의 control은 휠 타이머를 만들지 않음
})

it('휠은 마지막 입력 뒤 250 ms에 꺼지고 이어진 휠은 끝을 미룬다', () => {
  const s = createInteraction(), seen = watch(s)
  s.control()
  expect(s.active).toBe(true)
  vi.advanceTimersByTime(200)
  s.control()
  vi.advanceTimersByTime(WHEEL_GAP - 1)
  expect(s.active).toBe(true)
  vi.advanceTimersByTime(1)
  expect(s.active).toBe(false)
  expect(seen).toEqual([true, false])
})

it('휠이 남아 있으면 끌기를 끝내도 휠이 끝날 때까지 켜져 있다', () => {
  const s = createInteraction(), seen = watch(s)
  s.control()
  s.start()
  s.end()
  expect(s.active).toBe(true)
  vi.advanceTimersByTime(WHEEL_GAP)
  expect(s.active).toBe(false)
  expect(seen).toEqual([true, false])
})

it('reset은 남은 휠 타이머와 끌기를 지우고 한 번만 끝을 알리며 구독은 유지한다', () => {
  const s = createInteraction(), seen = watch(s)
  s.control(); s.start()
  s.reset()
  expect(s.active).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  s.reset()
  s.start()
  expect(seen).toEqual([true, false, true])
})

it('camera-controls 이벤트에 연결하고, 프로그램 이동 이벤트는 조작으로 보지 않으며, 해제 뒤에는 반응하지 않는다', () => {
  const s = createInteraction(), seen = watch(s)
  const controls = new EventDispatcher()
  const detach = attachInteraction(controls, s)
  // 투어 회전·setLookAt·관성은 update/wake/rest/sleep/transitionstart만 낸다
  for (const type of ['update', 'wake', 'rest', 'sleep', 'transitionstart']) controls.dispatchEvent({ type })
  expect(s.active).toBe(false)
  controls.dispatchEvent({ type: 'controlstart' })
  controls.dispatchEvent({ type: 'control' })
  expect(s.active).toBe(true)
  controls.dispatchEvent({ type: 'controlend' })
  expect(s.active).toBe(false)
  controls.dispatchEvent({ type: 'control' }) // 휠
  expect(s.active).toBe(true)
  detach()
  expect(s.active).toBe(false)
  controls.dispatchEvent({ type: 'controlstart' })
  controls.dispatchEvent({ type: 'control' })
  expect(s.active).toBe(false)
  expect(vi.getTimerCount()).toBe(0)
  expect(seen).toEqual([true, false, true, false])
})
