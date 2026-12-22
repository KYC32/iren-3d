import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// geo.css 는 지도 화면을 열 때 global.css 보다 나중에 로드된다(PART 04 · #10).
// 그래서 global.css 의 휴대폰 @media 덮어쓰기가 geo.css 의 같은 선택자 기본 규칙에 덮인다.
// 지도 규칙의 휴대폰 덮어쓰기는 geo.css 안, 기본 규칙 뒤에 둔다 (PART 14 회귀 복원).
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

// 최상위 규칙의 선택자 집합과 @media 블록 안 규칙의 선택자 집합
function selectors(css) {
  const base = new Set(), media = new Set()
  let depth = 0, inMedia = 0
  for (const m of css.matchAll(/([^{}]*)\{|\}/g)) {
    if (m[0] === '}') { if (depth === inMedia && inMedia) inMedia = 0; depth--; continue }
    const head = m[1].trim()
    depth++
    if (head.startsWith('@media')) { inMedia = depth; continue }
    for (const sel of head.split(',').map((s) => s.trim())) (inMedia ? media : base).add(sel)
  }
  return { base, media }
}

describe('지도 스타일 로드 순서', () => {
  const global = selectors(read('../styles/global.css'))
  const geo = selectors(read('./geo.css'))

  it('global.css 의 휴대폰 덮어쓰기가 geo.css 기본 규칙에 덮이지 않는다', () => {
    const shadowed = [...global.media].filter((sel) => geo.base.has(sel))
    expect(shadowed).toEqual([])
  })

  it('지도 오류 안내의 휴대폰 위치는 geo.css 의 @media 안에 있다', () => {
    const css = read('./geo.css')
    expect(geo.media.has('.map-error')).toBe(true)
    expect(css.indexOf('.map-error{top:27%;left:50%;width:70%}')).toBeGreaterThan(css.indexOf('.map-error{z-index:4'))
  })
})
