// Pure summary checks for the PART 09 interaction records. No browser or WebGL.
import { expect, it } from 'vitest'
import { annotate, firstShadow, reduced, reference, releases, restoreLatency, shadowFrames, summarize, windowStats, WHEEL_GAP } from './stats.mjs'

// One completed main frame per 16 ms tick. `low` lists [from, to) spans at reduced quality.
function record({ until = 4000, low = [], ao = true } = {}) {
  const frames = [], renders = []
  for (let t = 0, tick = 0; t < until; t += 16, tick++) {
    const down = low.some(([a, b]) => t >= a && t < b)
    frames.push({ t, tick, calls: down ? 100 : 200, triangles: down ? 1000 : 3000,
      shadow: { calls: down ? 0 : 80, triangles: down ? 0 : 1500 } })
    renders.push({ tick, t, kind: 'main', dpr: down ? 1 : 1.25, width: down ? 390 : 487, height: down ? 844 : 1055,
      shadowAuto: !down, shadowNeeds: false })
    if (ao && !down) renders.push({ tick, t, kind: 'depth' })
  }
  return { frames, renders }
}

it('틱마다 마지막 행을 쓰고 빈 초를 최저값에 넣는다', () => {
  const frames = [{ t: 0, tick: 1 }, { t: 5, tick: 1 }, { t: 20, tick: 2 }, { t: 2100, tick: 3 }]
  const s = windowStats(frames, 0, 3000)
  expect(s.frames).toBe(3)
  expect(s.slowest).toBe(0)
  expect(s.longest).toBe(2080)
  expect(windowStats([{ t: 0, tick: 1 }], 0, 1000)).toBeNull()
})

it('같은 틱의 주 렌더와 AO 깊이 패스를 합쳐 프레임별 화질 상태를 만든다', () => {
  const { frames, renders } = record({ until: 64, low: [[32, 64]] })
  const rows = annotate(frames, renders)
  expect(rows[0]).toMatchObject({ dpr: 1.25, width: 487, ao: true, shadowDrawn: true, shadowAuto: true })
  expect(rows[2]).toMatchObject({ dpr: 1, width: 390, ao: false, shadowDrawn: false, shadowAuto: false })
  expect(annotate([{ t: 0, tick: 99, shadow: { calls: 0 } }], renders)[0]).toMatchObject({ dpr: null, ao: null })
})

it('손 뗀 시각과 휠 묶음의 마지막 입력 + 250 ms를 조작 끝으로 보고 그 뒤 rest를 붙인다', () => {
  const events = [
    { type: 'controlstart', t: 0 }, { type: 'controlend', t: 1000 }, { type: 'rest', t: 1600 },
    { type: 'wheel', t: 3000 }, { type: 'wheel', t: 3050 }, { type: 'wheel', t: 3200 },
    { type: 'wheel', t: 5000 }, { type: 'rest', t: 5700 },
  ]
  expect(releases(events)).toEqual([
    { source: 'pointer', t: 1000, rest: 1600 },
    { source: 'wheel', t: 3200 + WHEEL_GAP, rest: 5700 },
    { source: 'wheel', t: 5000 + WHEEL_GAP, rest: 5700 },
  ])
})

it('조작 전 유휴 프레임을 기준으로 복원 시간과 저하 프레임 수를 센다', () => {
  const rows = annotate(...Object.values(record({ low: [[1000, 2400]] })))
  const ref = reference(rows, 1000)
  expect(ref).toEqual({ dpr: 1.25, width: 487, height: 1055, ao: true, shadow: true })
  expect(restoreLatency(rows, 2000, ref)).toBe(400)
  expect(restoreLatency(rows, 2000, ref, 300)).toBeNull()
  expect(reduced(rows, 1000, 2400, ref)).toBe(87) // t = 1008 ... 2384
  expect(reduced(rows, 2400, 4000, ref)).toBe(0)
})

it('AO가 없던 기준에서는 AO를 복원 조건에 넣지 않는다', () => {
  const rows = annotate(...Object.values(record({ ao: false, low: [[1000, 1500]] })))
  const ref = reference(rows, 1000)
  expect(ref.ao).toBe(false)
  expect(restoreLatency(rows, 1500, ref)).toBe(Math.ceil(1500 / 16) * 16 - 1500)
})

it('긴 드래그, 유휴 5초, 각 조작 끝의 복원 시간을 한 기록으로 요약한다', () => {
  const { frames, renders } = record({ until: 16000, low: [[2000, 8100], [14000, 14500]] })
  const marks = [{ type: 'down', phase: 'long', t: 2000 }, { type: 'up', phase: 'long', t: 8000 },
    { type: 'down', phase: 'short', t: 14000 }, { type: 'up', phase: 'short', t: 14400 }]
  const events = [{ type: 'controlstart', t: 2000 }, { type: 'controlend', t: 8000 },
    { type: 'controlstart', t: 14000 }, { type: 'controlend', t: 14400 }, { type: 'rest', t: 14900 }]
  const s = summarize({ frames, renders, events, marks })
  expect(s.controls).toBe(2)
  expect(s.dragReduced).toBe(s.drag.frames)
  expect(s.drag.calls.total).toBe(100)
  expect(s.idle.calls.total).toBe(200)
  expect(s.idleReduced).toBe(0)
  // First full frames after release: t = 8112 and 14512.
  expect(s.releases.map(r => r.latency)).toEqual([112, 112])
  expect(s.releases.map(r => r.restAfter)).toEqual([6900, 500])
  expect(s.dragShadowFrames).toBe(0)
  expect(s.releases.map(r => r.shadowAfter)).toEqual([112, 112])
})

it('구간 안의 그림자 갱신 프레임 수와 손 뗀 뒤 첫 그림자 갱신까지의 시간을 센다', () => {
  const rows = annotate(...Object.values(record({ low: [[1000, 2400]] })))
  expect(shadowFrames(rows, 1000, 2400)).toBe(0)
  expect(shadowFrames(rows, 2400, 2464)).toBe(4) // t = 2400, 2416, 2432, 2448
  expect(firstShadow(rows, 2000)).toBe(400)
  expect(firstShadow(rows, 2000, 300)).toBeNull()
})

it('유휴 창은 다음 누름에서 끝나 다음 조작의 프레임을 유휴 저하로 세지 않는다', () => {
  // 긴 드래그를 8000에 놓고, 다음 드래그가 12990(놓고 4990 ms)에 시작해 바로 화질을 낮춘 경우
  const { frames, renders } = record({ until: 16000, low: [[2000, 8100], [12990, 14500]] })
  const marks = [{ type: 'down', phase: 'long', t: 2000 }, { type: 'up', phase: 'long', t: 8000 },
    { type: 'down', phase: 'short', t: 12990 }, { type: 'up', phase: 'short', t: 14400 }]
  const events = [{ type: 'controlstart', t: 2000 }, { type: 'controlend', t: 8000 },
    { type: 'controlstart', t: 12990 }, { type: 'controlend', t: 14400 }]
  const s = summarize({ frames, renders, events, marks })
  expect(s.idleReduced).toBe(0)
  expect(s.idle.calls.total).toBe(200)
})
