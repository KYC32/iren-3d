import { test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { FADE, WARM, cue, filesFor, playsNone, rester, shapeOf, slowLine, smoothAv1 } from './play.js'

const files = { av1: 'a', hevc: 'h' }
test('화면 모양에 맞는 영상을 고름', () => {
  expect(shapeOf(1440, 900)).toBe('wide'); expect(shapeOf(844, 390)).toBe('wide')
  expect(shapeOf(390, 844)).toBe('tall'); expect(shapeOf(820, 1180)).toBe('tall')
})
test('기기와 연결에 맞는 파일부터 받고, 틀지 못하면 다음 파일로', () => {
  expect(filesFor(files, { av1: true })).toEqual(['a', 'h'])
  expect(filesFor(files)).toEqual(['h', 'a'])
  expect(filesFor(files, { av1: true, slow: true })).toEqual(['h', 'a'])
})
test('느린 연결과 데이터 절약', () => {
  expect(slowLine(undefined)).toBe(false); expect(slowLine({ effectiveType: '4g' })).toBe(false)
  expect(slowLine({ effectiveType: '3g' })).toBe(true); expect(slowLine({ effectiveType: '4g', saveData: true })).toBe(true)
})
test('AV1 은 끊김 없이 틀 수 있거나 전용 회로가 있을 때만', async () => {
  const size = { width: 2560, height: 1440 }, nav = (r) => ({ mediaCapabilities: { decodingInfo: async () => r } })
  expect(await smoothAv1(size, nav({ supported: true, smooth: true }))).toBe(true)
  expect(await smoothAv1(size, nav({ supported: true, smooth: false, powerEfficient: false }))).toBe(false)
  expect(await smoothAv1(size, nav({ supported: true, smooth: false, powerEfficient: true }))).toBe(true)
  expect(await smoothAv1(size, nav({ supported: false, smooth: false, powerEfficient: false }))).toBe(false)
  expect(await smoothAv1(size, {}, () => ({ canPlayType: () => 'probably' }))).toBe(true)
  expect(await smoothAv1(size, {}, () => ({ canPlayType: () => '' }))).toBe(false)
})
test('끝나기 전에 3D 를 켜고, 끝에서 이어 줌', () => {
  expect(cue(10, 110)).toBe(null)
  expect(cue(110 - WARM + 0.1, 110)).toBe('warm')
  expect(cue(110 - FADE, 110)).toBe('land')
  expect(cue(50, 110, { ended: true })).toBe('land')
})
test('Study 에서는 3D 를 켜지 않고 끝까지 튼 뒤 닫음', () => {
  expect(cue(109.9, 110, { live: false })).toBe(null)
  expect(cue(110, 110, { live: false, ended: true })).toBe('land')
})
test('두 형식 모두 틀지 못할 때만 지원하지 않는 브라우저로 봄', () => {
  const plays = (...ok) => () => ({ canPlayType: (t) => (ok.some((c) => t.includes(c)) ? 'probably' : '') })
  expect(playsNone(plays())).toBe(true)
  expect(playsNone(plays('av01'))).toBe(false); expect(playsNone(plays('hvc1'))).toBe(false)
})
test('뒤의 3D: 덮인 동안 쉬고, 어떻게 나가도 다시 돎', () => {
  const run = (...steps) => { const log = [], rest = rester((on) => log.push(on ? '쉼' : '돎')); steps.forEach(rest); return log.join(' ') }
  const [play, still, warm, hold, go, left] = [{ show: 'play' }, { show: 'still' }, { warm: true }, { paused: true }, { paused: false }, { left: true }]
  expect(run(play, warm, left)).toBe('쉼 돎')               // 끝까지 봄
  expect(run(play, left)).toBe('쉼 돎')                     // 건너뜀, 뒤로 가기
  expect(run(still, left)).toBe('쉼 돎')                    // 움직임 줄이기: 정지 장면을 보다 나감
  expect(run(still, play, warm, left)).toBe('쉼 돎')        // 정지 장면에서 재생을 골라 끝까지 봄
  expect(run(play, hold, go, warm, left)).toBe('쉼 돎')     // 가운데서 멈췄다 이어 봄
  expect(run(play, warm, hold, go, left)).toBe('쉼 돎 쉼 돎') // 끝나기 8초 안에서 멈춤
  expect(run(play, warm, hold, left)).toBe('쉼 돎 쉼 돎')     // 멈춘 채로 나감
  expect(run(left, play)).toBe(''); expect(run(left, still)).toBe('') // 덮기 전에 닫힘: 뒤늦게 쉬게 하지 않음
})
test('영상 단추: 세운 휴대폰은 가운데, 눕힌 휴대폰과 태블릿은 왼쪽 아래', () => {
  const css = readFileSync(new URL('../styles/edition.css', import.meta.url), 'utf8'), middle = css.indexOf('.edition .film-key { left:50%')
  const low = css.indexOf('(orientation:landscape) and (max-height:530px) { .edition .film-key { left:12px; transform:none;')
  expect(middle).toBeGreaterThan(0); expect(low).toBeGreaterThan(middle) // 뒤에 있어야 앞의 자리를 이김
})
