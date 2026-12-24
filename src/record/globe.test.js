// 영상 지구본: 핀의 높이, 그림과 경계선이 지금 사이트 목록과 맞는지, 사이트 화면이 지구본을 받지 않는지
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PerspectiveCamera } from 'three'
import { buildInfra } from '../../scripts/build-data.mjs'
import { viewInfra, asOfMonth } from '../data/view.js'
import { SHOTS } from './storyboard.js'
import { placeGlobeCamera, planPins, projectPin } from './globeFrame.js'

const raw = buildInfra()
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const text = (p) => readFileSync(join(ROOT, p), 'utf8')

describe('핀의 높이', () => {
  const sites = viewInfra(raw, asOfMonth(raw.as_of)).sites, plan = planPins(raw.sites, sites)
  it.each([['가로', 1920, 1080], ['세로', 1080, 1920]])('%s: 모든 장면에서 화면에 곧게 서고, 전력이 큰 부지의 핀이 더 높음', (_, W, H) => {
    const camera = new PerspectiveCamera(30, W / H, 0.1, 5000)
    const byPower = [...sites].sort((a, b) => a.grid_mw - b.grid_mw)
    for (const shot of SHOTS.filter((s) => s.type === 'globe')) for (let t = shot.t0; t < shot.t1; t += 0.25) {
      placeGlobeCamera(camera, shot, t, W, H, (id) => plan.spot[id])
      const tall = byPower.map((s) => { const p = projectPin(camera, plan.spot[s.id], s.grid_mw, W, H, 1); return p.y0 - p.y })
      for (let i = 1; i < tall.length; i++) {
        if (byPower[i].grid_mw === byPower[i - 1].grid_mw) expect(tall[i]).toBeCloseTo(tall[i - 1], 6)
        else expect(tall[i], `${t}초 ${byPower[i].id}`).toBeGreaterThan(tall[i - 1] + 0.5)
      }
    }
  })
})

describe('지구본 자료가 사이트 목록과 맞음', () => {
  it('밝게 칠한 나라 = 사이트가 있는 나라 (다르면 scripts/build-globe-image.py 를 다시 실행)', () => {
    expect(JSON.parse(text('src/record/globeSource.json')).home).toEqual([...new Set(raw.sites.map((s) => s.country))].sort())
  })
  it('북미의 부지는 진하게 그리는 주 안에 있음 (다르면 npm run geo 를 다시 실행)', () => {
    const { focus } = JSON.parse(text('public/data/borders.json'))
    const inside = (flat, x, y) => { let hit = false; for (let i = 0, j = flat.length - 2; i < flat.length; j = i, i += 2) if (flat[i + 1] > y !== flat[j + 1] > y && x < ((flat[j] - flat[i]) * (y - flat[i + 1])) / (flat[j + 1] - flat[i + 1]) + flat[i]) hit = !hit; return hit }
    for (const s of raw.sites.filter((s) => ['US', 'CA'].includes(s.country))) expect(focus.some((l) => inside(l, s.coord.lng, s.coord.lat)), s.id).toBe(true)
  })
  it('북미 그림의 칸이 굽는 스크립트와 그리는 코드에서 같음', () => {
    const [w, s, e, n] = /NORTH = .*?\((-142.*?)\)/.exec(text('scripts/build-globe-image.py'))[1].split(',').map(Number)
    expect(/NORTH = 'vec4\((.*?)\)'/.exec(text('src/record/RecordGlobe.jsx'))[1].split(',').map(Number)).toEqual([w, s, e - w, n - s])
  })
})

describe('사이트 화면은 지구본을 받지 않음', () => {
  const files = (dir) => readdirSync(join(ROOT, dir)).flatMap((n) => { const p = `${dir}/${n}`; return statSync(join(ROOT, p)).isDirectory() ? files(p) : /\.jsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [] })
  const src = files('src')
  it('지구본 코드는 녹화 조건이 붙은 지연 로딩으로만 불림', () => {
    const users = src.filter((p) => /RecordGlobe\.jsx'|globeFrame\.js'/.test(text(p)))
    expect(users.sort()).toEqual(['src/record/RecordDirector.jsx', 'src/record/RecordGlobe.jsx', 'src/record/overlay.js', 'src/scene/Scene.jsx'])
    const scene = text('src/scene/Scene.jsx')
    expect(scene).toContain("const RecordGlobe = lazy(() => import('../record/RecordGlobe.jsx'))")
    expect(scene.match(/<RecordGlobe/g)).toHaveLength(1)
    expect(scene).toContain('{record && <RecordGlobe')
    // 녹화 코드 묶음(overlay·RecordDirector)도 정적으로 불리지 않음
    for (const p of src.filter((p) => !p.startsWith('src/record/'))) expect(text(p), p).not.toMatch(/^import .*record\/(overlay|RecordDirector|RecordGlobe|globeFrame)/m)
  })
  it('지구본 그림과 경계선의 주소는 RecordGlobe 에만 있음', () => {
    const all = [...src, 'index.html', 'rack.html', 'src/styles/global.css']
    expect(all.filter((p) => /\/globe\/|borders\.json/.test(text(p)))).toEqual([relative(ROOT, join(ROOT, 'src/record/RecordGlobe.jsx'))])
  })
})
