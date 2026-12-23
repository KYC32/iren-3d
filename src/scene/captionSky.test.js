import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { Color } from 'three'
import { captionSky, luminance } from './captionSky.js'
import { CAMPUS_APPEARANCES } from './campusAppearance.js'
import { CAMPUS_LANDSCAPES } from './campusLandscape.js'

const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05)

describe('제목 바탕과 글자색', () => {
  it('모든 부지에서 낮 → 노을 → 밤으로 바뀌는 내내 대비가 6.5 를 넘음', () => {
    const looks = Object.keys(CAMPUS_LANDSCAPES).map((id) => ({ day: CAMPUS_LANDSCAPES[id].background, ...CAMPUS_APPEARANCES[id] }))
    for (const { day, background, land, dusk, night } of looks) {
      const stops = [(land && background) ?? day, dusk?.bg ?? '#f4cdb4', night?.bg ?? '#202e3c'].map((c) => new Color(c))
      for (let i = 0; i <= 100; i++) {
        const t = i / 50, bg = t < 1 ? stops[0].clone().lerp(stops[1], t) : stops[1].clone().lerp(stops[2], t - 1)
        const { back, ink } = captionSky(bg)
        expect(contrast(luminance(back), luminance(ink))).toBeGreaterThan(6.5)
      }
    }
  })
  it('밝거나 어두운 배경은 그대로 쓰고, 중간 밝기만 밀어 줌', () => {
    for (const c of ['#dce6ea', '#0f1a29']) expect(captionSky(new Color(c)).back.getHexString()).toBe(c.slice(1))
    expect(luminance(captionSky(new Color('#7a6a60')).back)).toBeLessThan(.05)
  })
})

// 3D 가 돌기 전(불러오는 중)이나 3D 오류 화면에는 --caption-sky · --caption-ink 가 없고 페이지는 하늘과 상관없이 밝음
//   → 밤에도 예비 글자색이 어두워야 함. 예전에는 더 센 선택자의 흰 예비색이 오류 화면 규칙까지 이겨 제목이 사라졌음
describe('3D 가 없을 때의 제목 글자색', () => {
  const css = readFileSync(new URL('../styles/edition.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  const page = luminance(new Color('#f0f0ea')) // 휴대폰 바탕의 예비색 (데스크톱의 밝은 페이지와 비슷함)
  // .campus-head 의 color 규칙 가운데 이 상태에 맞고 가장 센 것 (클래스 수, 같으면 나중 것)
  const inkOf = (state) => {
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, head, body]) => {
      const color = body.match(/(?:^|[;\s])color:([^;]+)/)?.[1].trim(), sel = head.trim()
      if (!color || !/^\.edition\S* \.campus-head$/.test(sel)) return []
      const not = [...sel.matchAll(/:not\(\.([\w-]+)\)/g)].map((m) => m[1])
      const all = [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1]), need = all.filter((c) => !not.includes(c) && c !== 'campus-head')
      return need.every((c) => state.includes(c)) && !not.some((c) => state.includes(c)) ? [{ color, power: all.length }] : []
    })
    const { color } = rules.reduce((a, b) => (b.power >= a.power ? b : a))
    return color.replace(/^var\(--caption-ink,(.+)\)$/, '$1').replace('var(--text)', css.match(/--text:\s*(#\w+)/)[1])
  }
  for (const sky of ['', 'sky-dark']) for (const error of ['', 'render-error']) {
    it(`${sky ? '밤' : '낮'} · ${error ? '3D 오류' : '불러오는 중'}: 밝은 페이지에서 대비 4.5 이상`, () => {
      expect(contrast(page, luminance(new Color(inkOf(['edition', 'detail-collapsed', sky, error]))))).toBeGreaterThan(4.5)
    })
  }
})
