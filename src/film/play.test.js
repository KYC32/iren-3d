import { test, expect } from 'vitest'
import { FADE, WARM, cue, filesFor, shapeOf, slowLine, smoothAv1 } from './play.js'

const files = { av1: 'a', h264: 'h', small: 's' }
test('화면 모양에 맞는 영상을 고름', () => {
  expect(shapeOf(1440, 900)).toBe('wide'); expect(shapeOf(844, 390)).toBe('wide')
  expect(shapeOf(390, 844)).toBe('tall'); expect(shapeOf(820, 1180)).toBe('tall')
})
test('기기와 연결에 맞는 파일부터 받고, 틀지 못하면 다음 파일로', () => {
  expect(filesFor(files, { av1: true })).toEqual(['a', 'h', 's'])
  expect(filesFor(files)).toEqual(['h', 's'])
  expect(filesFor(files, { av1: true, slow: true })).toEqual(['s', 'h'])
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
