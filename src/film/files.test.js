// 영상 자료(public/film)가 재생기의 약속과 맞는지: 파일이 있고, 글이 두 언어로 있고, 끝 카메라가 적혀 있음
import { readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const at = (path) => new URL('../../public' + path, import.meta.url)
const film = JSON.parse(readFileSync(at('/film/film.json'), 'utf8'))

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
  it('3D 로 이어 줄 카메라가 있음', () => {
    expect(cut.pose.p).toHaveLength(3); expect(Math.hypot(...cut.pose.q)).toBeCloseTo(1, 5); expect(cut.pose.dist).toBeGreaterThan(0)
  })
})
it('단계는 시간 순서이고 두 영상 안에 있음', () => {
  const t = film.stages.map((s) => s.t)
  expect(t).toEqual([...t].sort((a, b) => a - b)); expect(t.at(-1)).toBeLessThan(Math.min(film.wide.duration, film.tall.duration))
})
