import { expect, it } from 'vitest'
import { checkCampusTrace, checkFirstLoad } from './campus-assets.mjs'

it('콜드 진입은 요약만 한 번 읽고 현재 화면의 진입점만 사용한다', () => {
  const entries = ['scene/Scene', 'scene/SiteView', 'ui/CampusHud', 'scene/HqView', 'map/GeoMap']
  const manifest = Object.fromEntries(entries.map(name => ['src/' + name + '.jsx', { file: name + '.js' }]))
  const check = (key, ...paths) => checkFirstLoad(manifest, {
    key, rows: paths.map(path => ({ kind: 'own', url: 'http://localhost/' + path })),
  }, key === 'fixture')
  const summary = 'data/infra-summary.json'
  expect(() => check('study', summary)).not.toThrow()
  expect(() => check('map', summary, 'map/GeoMap.js')).not.toThrow()
  expect(() => check('hq', summary, 'scene/Scene.js', 'scene/HqView.js')).not.toThrow()
  expect(() => check('fixture', summary, 'scene/Scene.js', 'scene/SiteView.js', 'ui/CampusHud.js')).not.toThrow()
  expect(() => check('study', summary, summary + '?again')).toThrow(/summary/)
  for (const path of ['data/infra.json', 'data/infra-history.json', 'data/infra-evidence.json', 'data/infra-reference.json']) {
    expect(() => check('news', summary, path)).toThrow(/deferred/)
  }
  expect(() => check('stock', summary, 'scene/Scene.js')).toThrow(/Scene/)
  expect(() => check('hq', summary, 'scene/Scene.js', 'scene/HqView.js', 'ui/CampusHud.js')).toThrow(/CampusHud/)
})

it('새 캠퍼스 격자가 다른 화면에 섞이거나 중복 요청되면 실패한다', () => {
  const manifest = { 'src/scene/terrain/fixture.json': { file: 'assets/fixture-f00.json' } }
  const grid = { kind: 'own', url: 'http://localhost/assets/fixture-f00.json' }
  const check = (key, rows) => checkCampusTrace(manifest, { key, rows }, key === 'fixture' ? ['terrain/fixture.json'] : [])
  expect(() => check('fixture', [grid])).not.toThrow()
  expect(() => check('childress', [grid])).toThrow(/fixture/)
  expect(() => check('map', [grid])).toThrow(/fixture/)
  expect(() => check('fixture', [grid, grid])).toThrow(/fixture/)
  expect(() => check('fixture', [])).toThrow(/fixture/)
})

it('전용 목록에 아직 없는 새 동적 모델도 다른 부지나 지도에서 받으면 실패한다', () => {
  const entry = 'src/scene/buildings/Fixture.jsx'
  const manifest = {
    'src/scene/SiteView.jsx': { dynamicImports: [entry] },
    [entry]: { file: 'assets/Fixture-f00.js' },
  }
  const model = { kind: 'own', url: 'http://localhost/assets/Fixture-f00.js' }
  const check = key => checkCampusTrace(manifest, { key, rows: [model] }, key === 'fixture' ? ['buildings/Fixture.jsx'] : [])
  expect(() => check('fixture')).not.toThrow()
  expect(() => check('childress')).toThrow(/Fixture/)
  expect(() => check('map')).toThrow(/Fixture/)
})
