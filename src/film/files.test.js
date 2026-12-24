// 영상 자료(public/film)가 재생기의 약속과 맞는지: 파일이 있고, 글이 두 언어로 있고, 끝 카메라가 적혀 있음
import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const at = (path) => new URL('../../public' + path, import.meta.url)
const film = JSON.parse(readFileSync(at('/film/film.json'), 'utf8'))

// 영상의 장에서 잰 값: [시각(초), 지구의 높이 ÷ 그림의 높이] (대기의 옅은 테까지)
const GLOBE = { wide: [[0, 0.6076], [1, 0.6979], [2, 0.8354]], tall: [[0, 0.4209], [1, 0.4842], [2, 0.5795]] }

describe.each(['wide', 'tall'])('%s 영상', (name) => {
  const cut = film[name]
  it('재생할 파일과 첫 그림이 있음', () => {
    expect(Object.keys(cut.files)).toEqual(expect.arrayContaining(['av1', 'hevc']))
    for (const path of [...Object.values(cut.files), cut.poster]) expect(statSync(at(path)).size).toBeGreaterThan(10_000)
    expect(cut.size.width / cut.size.height).toBeCloseTo(cut.aspect, 2)
  })
  it('자막, 안내, 이름표가 두 언어로 있고 영상 안에서 끝남', () => {
    const { lines, notes, tags, off } = cut.captions
    for (const x of [...lines, ...notes, ...tags]) { expect(x.ko?.length).toBeGreaterThan(0); expect(x.en?.length).toBeGreaterThan(0) }
    expect(off[1]).toBeLessThan(cut.duration - 0.55) // 3D 로 이어 주기 전에 글자가 모두 사라짐
  })
  it('지구를 축척 막대로 재면 자막의 지름(12,742 km)이 나오고, 다가가는 동안 막대가 거꾸로 줄지 않음', () => {
    const { scale: { fps, v } } = cut.captions
    for (const [t, height] of GLOBE[name]) expect(height * 10 ** -v[t * fps] / 12742e3).toBeCloseTo(1, 1.5) // 1.6% 안
    for (let i = 1; i < 10 * fps; i++) expect(v[i] - v[i - 1]).toBeGreaterThan(0)
    for (let i = 2; i < 10 * fps; i++) expect(Math.abs(v[i] - 2 * v[i - 1] + v[i - 2])).toBeLessThan(0.005) // 갑자기 빨라지지 않음
  })
  it('마이크로 범프는 칩과 중간 기판 사이', () => {
    const l = cut.captions.lines.find((x) => x.ko[0] === '마이크로 범프')
    expect(l.ko[1]).toContain('칩과 중간 기판(인터포저) 사이'); expect(l.en[1]).toContain('between chip and interposer')
  })
  it('3D 로 이어 줄 카메라가 있음', () => {
    expect(cut.pose.p).toHaveLength(3); expect(Math.hypot(...cut.pose.q)).toBeCloseTo(1, 5); expect(cut.pose.dist).toBeGreaterThan(0)
  })
})
it('단계는 시간 순서이고 두 영상 안에 있음', () => {
  const t = film.stages.map((s) => s.t)
  expect(t).toEqual([...t].sort((a, b) => a - b)); expect(t.at(-1)).toBeLessThan(Math.min(film.wide.duration, film.tall.duration))
})
