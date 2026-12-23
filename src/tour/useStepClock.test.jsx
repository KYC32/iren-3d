// 투어 단계의 시간: 단계마다 정한 시간을 다 채우는지. DOM 없이 훅만 가짜 시계로 돌림
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { act, createRoot } from '@react-three/fiber'
import { buildInfra } from '../../scripts/build-data.mjs'
import { viewInfra } from '../data/view.js'
import { toMonth } from '../data/timeline.js'
import { buildTourSteps } from './tourSteps.js'
import { useStepClock } from './useStepClock.js'

const raw = buildInfra(), data = viewInfra(raw, toMonth(raw.as_of.slice(0, 7)))
let root, tour, log
function Tour({ durs }) {
  const [at, setAt] = useState(0), [paused, setPaused] = useState(false), [seq, setSeq] = useState(1)
  const elapsed = useStepClock({ stepKey: `${seq}:${at}`, dur: durs[at], paused, onEnd: () => { log.push([at, Math.round(performance.now())]); setAt(at + 1) } })
  tour = { at, elapsed, go: setAt, pause: setPaused, restart: () => { setAt(0); setSeq((n) => n + 1) } }
  return null
}
// 한 번에 넘기면 React 가 마지막에만 반영함 → 시계가 울리는 간격(100ms)씩 넘김
const pass = async (ms) => { for (let t = 0; t < ms; t += 100) await act(async () => vi.advanceTimersByTime(100)) }
const press = (f) => act(async () => f())
const show = (durs) => act(async () => root.render(<Tour durs={durs} />))
// 끝난 단계마다 걸린 시간
const lengths = () => log.map(([at, t], i) => [at, t - (log[i - 1]?.[1] ?? 0)])

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  log = []
  root = createRoot({})
  await root.configure({ gl: { render() {}, setSize() {}, setPixelRatio() {} }, frameloop: 'never', dpr: 1, size: { width: 1, height: 1 } })
})
afterEach(async () => {
  await act(async () => root.unmount())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('투어 단계의 시간', () => {
  it.each(['ko', 'en'])('아무것도 누르지 않으면 모든 단계가 정한 시간을 채움 (%s)', async (lang) => {
    const durs = buildTourSteps(data, lang).map((s) => s.dur)
    await show(durs)
    await pass(durs.reduce((a, b) => a + b, 0) + 5000)
    expect(lengths().map(([, ms]) => ms)).toEqual(durs)
  })
  it('다음을 1초마다 눌러도 저절로 넘어가는 단계가 없고, 멈춘 자리의 단계는 제 시간을 채움', async () => {
    await show(Array(14).fill(8000))
    for (let i = 1; i <= 9; i++) { await pass(1000); await press(() => tour.go(i)) }
    expect([tour.at, log]).toEqual([9, []])
    await pass(7900); expect(tour.at).toBe(9)
    await pass(100); expect(tour.at).toBe(10)
  })
  it('단계 가운데서 멈췄다 이으면 남은 시간만 더 감', async () => {
    await show([7000, 6000])
    await pass(3000); await press(() => tour.pause(true)); await pass(60000)
    expect([tour.at, tour.elapsed]).toEqual([0, 3000])
    await press(() => tour.pause(false))
    await pass(3900); expect(tour.at).toBe(0)
    await pass(100); expect(tour.at).toBe(1)
  })
  it('이전·건너뛰기와, 멈춘 채 단계를 옮긴 뒤에도 0에서 시작함', async () => {
    await show(Array(6).fill(6000))
    await pass(5000); await press(() => tour.go(4)); expect(tour.elapsed).toBe(0)
    await pass(5000); expect(tour.at).toBe(4)
    await press(() => tour.go(3)); await pass(5900); expect(tour.at).toBe(3)
    await press(() => tour.pause(true)); await press(() => tour.go(1)); await pass(9000)
    expect([tour.at, tour.elapsed]).toEqual([1, 0])
    await press(() => tour.pause(false)); await pass(5900); expect(tour.at).toBe(1)
    await pass(100); expect(tour.at).toBe(2)
  })
  it('첫 단계에서 투어를 다시 시작하면 처음부터 셈', async () => {
    await show([7000, 6000])
    await pass(5000); await press(() => tour.restart()); await pass(6900); expect(tour.at).toBe(0)
    await pass(100); expect(tour.at).toBe(1)
  })
  it('뒤로 간 탭에서 시계가 드물게 울려도 한 번에 한 단계만 넘어가고 다음 단계는 0에서 시작함', async () => {
    let now = 0, tick
    vi.stubGlobal('performance', { now: () => now }); vi.stubGlobal('setInterval', (f) => { tick = f; return 1 }); vi.stubGlobal('clearInterval', () => {})
    await show([7000, 6000, 8000])
    now = 60000; await press(() => tick())
    expect([tour.at, tour.elapsed]).toEqual([1, 0])
    now = 65000; await press(() => tick()); expect(tour.at).toBe(1)
    now = 66000; await press(() => tick()); expect(tour.at).toBe(2)
  })
})
