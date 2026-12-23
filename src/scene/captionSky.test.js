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
