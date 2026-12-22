import { readdirSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { BUDGETS, DEFERRED, DICTIONARIES, FIRST_TERRAIN, collectChunks, measureBudgets } from './bundle-size.mjs'

it('동적 Scene을 포함해 정적 의존성을 합산하고 공유·순환 의존성은 중복 계산하지 않음', () => {
  const manifest = {
    app: { file: 'app.js', imports: ['runtime'], dynamicImports: ['scene'] },
    scene: { file: 'scene.js', imports: ['runtime', 'engine'] },
    runtime: { file: 'runtime.js' },
    engine: { file: 'engine.js', imports: ['scene'] },
  }
  expect(collectChunks(manifest, ['app'])).toEqual(['app.js', 'runtime.js'])
  expect(new Set(collectChunks(manifest, ['app', 'scene']))).toEqual(new Set(['app.js', 'runtime.js', 'scene.js', 'engine.js']))
})
it('진입점이 사라지면 조용히 과소계산하지 않고 실패', () => {
  expect(() => collectChunks({}, ['scene'])).toThrow('scene')
})

it('includes map worker and stylesheet assets in the startup budget', () => {
  expect(new Set(collectChunks({map:{file:'map.js',assets:['worker.js'],css:['map.css']}},['map']))).toEqual(new Set(['map.js','worker.js','map.css']))
})

describe('사전·지형을 포함한 첫 화면 예산', () => {
  const kiowa = 'src/scene/terrain/kiowa.json'
  const json = [...DICTIONARIES, ...DEFERRED, FIRST_TERRAIN, kiowa]
  const out = key => 'assets/' + key.split('/').pop().replace('.json', '-hash.json')
  // 실제 manifest 처럼 모든 JSON 을 index.html 의 assets 에 적는다
  const build = () => ({
    'index.html': { file: 'ui.js', css: ['ui.css'], assets: json.map(out) },
    ...Object.fromEntries(['src/map/GeoMap.jsx', 'src/ui/MapSidebar.jsx', 'src/scene/Scene.jsx', 'src/scene/SiteView.jsx', 'src/ui/CampusHud.jsx']
      .map(key => [key, { file: key + '.js', imports: ['index.html'] }])),
    ...Object.fromEntries(json.map(key => [key, { file: out(key), src: key }])),
  })
  const sizes = { 'ui.js': 100, 'ui.css': 2, [out(DICTIONARIES[0])]: 4, [out(DICTIONARIES[1])]: 3, [out(FIRST_TERRAIN)]: 5, [out(kiowa)]: 7 }
  const size = file => sizes[file] ?? 1

  it('한도는 대표 결정 D13 값(UI 110, 지도 550, 3D 435 KiB)이다', () => {
    expect(BUDGETS.map(budget => budget.limit)).toEqual([110, 550, 435])
  })
  it('사전 하나는 모든 예산에, 첫 캠퍼스 지형 하나는 3D 예산에만 더한다', () => {
    const [ui, map, scene] = measureBudgets(build(), json, size)
    const counted = ({ files }) => files.filter(file => file.endsWith('.json'))
    expect(counted(ui)).toEqual([out(DICTIONARIES[0])])
    expect(counted(map)).toEqual([out(DICTIONARIES[0])])
    expect(counted(scene)).toEqual([out(DICTIONARIES[0]), out(FIRST_TERRAIN)])
    expect([ui.total, map.total, scene.total]).toEqual([106, 108, 114])
  })
  it('영어 사전이 더 커지면 영어 사전으로 센다', () => {
    expect(measureBudgets(build(), json, file => (file === out(DICTIONARIES[1]) ? 6 : size(file)))[0].total).toBe(108)
  })
  it('한도까지는 통과하고, 사전이나 지형이 한도를 넘기면 실패한다', () => {
    const grow = (key, kib) => measureBudgets(build(), json, file => (file === out(key) ? kib : size(file))).map(row => row.ok)
    expect(grow(DICTIONARIES[0], 8)).toEqual([true, true, true])
    expect(grow(DICTIONARIES[0], 8.01)).toEqual([false, true, true])
    expect(grow(FIRST_TERRAIN, 326)).toEqual([true, true, true])
    expect(grow(FIRST_TERRAIN, 326.01)).toEqual([true, true, false])
  })
  it.each(json)('%s 이(가) 빌드 목록에서 빠지면 실패한다', key => {
    const manifest = build()
    delete manifest[key]
    expect(() => measureBudgets(manifest, json, size)).toThrow(key)
  })
  it('사전이 JSON 이 아닌 파일로 나오면 실패한다', () => {
    const manifest = build()
    manifest[DICTIONARIES[0]] = { file: 'assets/ko-hash.txt' }
    expect(() => measureBudgets(manifest, json, size)).toThrow(DICTIONARIES[0])
  })
  it('분류하지 않은 새 JSON 이 생기면 실패한다', () => {
    const extra = 'src/i18n/ko-extra.json'
    expect(() => measureBudgets({ ...build(), [extra]: { file: out(extra) } }, [...json, extra], size)).toThrow(extra)
    const manifest = build()
    manifest['src/scene/Scene.jsx'].assets = ['assets/unknown.json']
    expect(() => measureBudgets(manifest, json, size)).toThrow('assets/unknown.json')
  })
  it('저장소의 사전 파일은 모두 분류돼 있다', () => {
    const files = readdirSync(new URL('../../src/i18n/', import.meta.url)).filter(name => name.endsWith('.json'))
    expect(files.map(name => 'src/i18n/' + name).sort()).toEqual([...DICTIONARIES, ...DEFERRED].sort())
  })
})
