import { describe, it, expect } from 'vitest'
import { Color } from 'three'
import { luminance } from '../captionSky.js'
import { styleOf } from '../../data/statusStyle.js'
import { skyTarget } from '../sun.js'
import { lotInk, TURN } from './lotInk.js'

const contrast = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
const PLANNED = new Color(styleOf('planned').color), OPEN = new Color('#b4baad')
const ink = (night, golden, dark) => luminance(lotInk(new Color(), { night, golden }, dark))
// 테두리가 있는 여덟 부지의 화면에서 잰, 테두리 밑(땅·바닥 판)의 밝기 [밤 정도, 노을 정도, 가장 어두운 곳, 가장 밝은 곳]
const UNDER = [
  ['낮', 0, 0, .39, .57], ['해 20-14도', 0, .2, .31, .47], ['해 10도', 0, .6, .28, .44], ['해 7-0도', 0, 1, .22, .43],
  ['노을 버튼', .15, 1, .18, .32], ['해 -2도', .35, .6, .28, .34], ['해 -3도', .5, .3, .22, .31], ['바뀌기 직전', TURN - .001, .1, .15, .2],
  ['바뀐 직후', TURN, .1, .14, .18], ['해 -5도', .78, 0, .1, .13], ['해 -6도', .9, 0, .05, .09], ['밤', 1, 0, .03, .05],
]

describe('전력 칸·계획 건물의 테두리 색', () => {
  it('해가 어느 높이에 있어도 밑의 땅과 대비 3 이상 — 바닥 판이 있는 칸과 없는 칸 모두', () => {
    for (const dark of [PLANNED, OPEN]) for (const [when, night, golden, low, high] of UNDER) for (const under of [low, high])
      expect(contrast(ink(night, golden, dark), under), `${when} 밑 ${under}`).toBeGreaterThan(3)
  })
  it('짙은 색과 옅은 색 사이의 중간 밝기(땅과 같아 사라지는 색)를 거치지 않음', () => {
    for (let i = 0; i <= 200; i++) for (const golden of [0, .5, 1]) {
      const l = ink(i / 200, golden, PLANNED)
      expect(l < .08 || l > .25).toBe(true)
    }
  })
  it('실제 하늘에서 해가 지는 동안 색은 한 번만 바뀜', () => {
    let turns = 0, was = null
    for (let h = 0; h < 12; h += .05) {
      const { night, golden } = skyTarget('live', { lat: 34.4, lng: -100.2 }, 0, new Date(Date.UTC(2026, 11, 24, 18.7) + h * 3600000))
      const now = ink(night, golden, PLANNED) < .15
      if (was !== null && now !== was) turns++
      was = now
    }
    expect(turns).toBe(1)
  })
})
