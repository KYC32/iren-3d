import { expect, it } from 'vitest'
import { checkCampusTrace } from './campus-assets.mjs'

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
