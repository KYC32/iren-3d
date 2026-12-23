// 실제 R3F 커밋과 해제만 검사한다. DOM, 네트워크, WebGL, 자동 프레임은 사용하지 않는다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { StrictMode, Suspense } from 'react'
import { act, createRoot, extend } from '@react-three/fiber'
import * as THREE from 'three'
import HqCity from './HqCity.jsx'
import HqView from './HqView.jsx'
import HqCanvas from './HqCanvas.jsx'
import { facadeMaterial, facadeTextures, TILE_W, TILE_H } from './facade.js'
import { useHqBuildings, useHqResources } from './hqResources.js'
import { SKY } from './nightLights.js'

vi.mock('@react-three/drei', () => ({ RoundedBox: () => null, Html: () => null }))
vi.mock('./HqTraffic.jsx', () => ({ default: () => null }))
vi.mock('./HqTicker.jsx', () => ({ default: () => null }))
vi.mock('./childress/Model.jsx', () => ({ Copies: () => null }))
vi.mock('./childress/regionalPlants.js', () => ({ regionalTree: () => ({}) }))
vi.mock('../ui/HqParts.jsx', () => ({ useStatementsFile: () => null, CeoTop: () => null, FloorTag: () => null }))
vi.mock('../data/loadHqCity.js', () => ({ peekHqCity: () => city, loadHqCity: () => Promise.resolve(city) }))
vi.mock('../store/useAppStore.js', () => ({
  useAppStore: select => select({ lang: 'ko', data: { companies: [{ hq: { building } }] } }),
}))

const city = {
  asphalt: [], paving: [], parks: [], rails: [], dashes: [], zebras: [],
  lamps: [[0, 0]], trees: [], labels: [], landmarks: {},
  ground: [{ text: 'Market St', at: [1, 2], ry: 0 }],
  buildings: [{ id: 'n', style: 'glass', ring: [[5, 5], [9, 5], [9, 9], [5, 9]], y0: 0, y1: 4 }],
}
const gradient = () => ({ addColorStop() {} })
let root, building
async function makeRoot() {
  const instance = createRoot({})
  await instance.configure({
    gl: { render() {}, setSize() {}, setPixelRatio() {} },
    frameloop: 'never', dpr: 1, size: { width: 64, height: 64 },
  })
  return instance
}
beforeEach(async () => {
  building = { floors: 20, level: 5 }
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('document', { createElement: () => ({
    getContext: () => ({ fillRect() {}, fillText() {}, createLinearGradient: gradient, createRadialGradient: gradient }),
  }) })
  extend(THREE)
  root = await makeRoot()
})
afterEach(async () => {
  await act(async () => root.unmount())
  SKY.lights = 0
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function show(children, instance = root) {
  let store
  await act(async () => { store = instance.render(<StrictMode><HqCanvas>{children}</HqCanvas></StrictMode>) })
  return store.getState()
}

async function closeCanvas() {
  await act(async () => { root.render(null) })
}

function inspect({ scene }) {
  const meshes = []
  scene.traverse(o => { if (o.isMesh) meshes.push(o) })
  const materials = meshes.flatMap(o => o.material)
  const walls = materials.filter(m => m.emissiveMap)
  const glow = materials.find(m => m.map?.image.width === 64).map
  const label = materials.find(m => m.map?.image.width === 512).map
  const resources = new Set([...meshes.map(o => o.geometry), ...materials, label])
  const wrappers = new Set(walls.flatMap(m => [m.map, m.emissiveMap]))
  return { meshes, walls, glow, label, resources, wrappers }
}

it('재진입 때 형상·재질·지명만 새로 만들고 캔버스 종료 때 복제본을 한 번만 해제한다', async () => {
  const first = inspect(await show(<HqView />))
  expect(first.walls).toHaveLength(5)
  const originals = facadeTextures('glass')
  const shared = [originals.map, originals.emissiveMap, first.glow].map(x => vi.spyOn(x, 'dispose'))
  const releases = [...first.resources].map(x => vi.spyOn(x, 'dispose'))
  const wrappers = [...first.wrappers].map(x => vi.spyOn(x, 'dispose'))
  await show(null)
  for (const release of releases) expect(release).toHaveBeenCalledTimes(1)
  const next = inspect(await show(<HqView />))
  expect(next.glow).toBe(first.glow)
  expect(next.label).not.toBe(first.label)
  expect(next.walls.some(m => m.map.source === originals.map.source)).toBe(true)
  for (const item of next.resources) expect(first.resources.has(item)).toBe(false)
  expect(next.wrappers.size).toBe(first.wrappers.size)
  for (const item of next.wrappers) expect(first.wrappers.has(item)).toBe(true)
  for (const release of wrappers) expect(release).not.toHaveBeenCalled()
  await closeCanvas()
  for (const release of wrappers) expect(release).toHaveBeenCalledTimes(1)
  for (const release of shared) expect(release).not.toHaveBeenCalled()
})

it('도시 자료 교체 시 이전 지명과 벽 복제본을 해제하고 야간 목록에는 현재 벽만 남긴다', async () => {
  const nightList = new Set()
  const first = inspect(await show(<HqCity layout={{ city, nightList }} />))
  const [wall] = first.walls
  expect([...nightList]).toEqual([wall])
  const releases = [wall, wall.map, wall.emissiveMap, first.label].map(x => vi.spyOn(x, 'dispose'))
  const nextCity = { ...city, ground: [{ ...city.ground[0], walk: true }] }
  const next = inspect(await show(<HqCity layout={{ city: nextCity, nightList }} />))
  expect(nightList.size).toBe(1)
  expect(nightList.has(next.walls[0])).toBe(true)
  expect(nightList.has(wall)).toBe(false)
  for (const key of ['map', 'emissiveMap']) {
    expect(next.walls[0][key]).not.toBe(wall[key])
    expect(next.walls[0][key].source).toBe(wall[key].source)
  }
  for (const release of releases) expect(release).toHaveBeenCalledTimes(1)
  await show(null)
  expect(nightList.size).toBe(0)
})

it('층 자료를 교체해도 공유 지붕과 중복 참조된 띠 재질은 유지하고 현재 외벽만 밤 밝기를 갱신한다', async () => {
  const first = inspect(await show(<HqView />))
  const glass = facadeTextures('glass').map.source
  const tower = first.meshes.filter(o => o.material[0]?.emissiveMap && o.material[0].map.source !== glass)
  expect(tower).toHaveLength(4)
  const roof = tower[0].material[1]
  expect(tower.every(o => o.material[1] === roof)).toBe(true)
  const lines = first.meshes.filter(o => Array.isArray(o.material) && o.material[0] === o.material[1])
  expect(lines).toHaveLength(2)
  const line = lines[0].material[0]
  expect(lines[1].material[0]).toBe(line)
  const releases = [roof, line].map(x => vi.spyOn(x, 'dispose'))
  const old = tower[0].material[0]
  const replaced = [old, old.map, old.emissiveMap, tower[0].geometry].map(x => vi.spyOn(x, 'dispose'))
  building = { floors: 18, level: 6 }
  const state = await show(<HqView />)
  const next = inspect(state)
  expect(next.meshes.filter(o => o.material[1] === roof)).toHaveLength(4)
  expect(next.resources.has(line)).toBe(true)
  expect(next.resources.has(old)).toBe(false)
  for (const release of replaced) expect(release).toHaveBeenCalledTimes(1)
  for (const release of releases) expect(release).not.toHaveBeenCalled()
  SKY.lights = 1
  await act(async () => { state.advance(0.016, false) })
  expect(old.emissiveIntensity).toBe(0)
  // 본사 벽 넷은 밤에 1.15 만큼 밝아지고, 이웃 벽 하나는 본사가 먼저 보이게 그 1/4 이하로만 밝아짐
  expect(next.walls).toHaveLength(5)
  const own = next.walls.filter(m => m.map.source !== glass), others = next.walls.filter(m => m.map.source === glass)
  expect([own.length, others.length]).toEqual([4, 1])
  for (const m of own) expect(m.emissiveIntensity).toBeCloseTo(m.userData.glow + 1.15)
  for (const m of others) {
    expect(m.emissiveIntensity).toBeGreaterThan(0)
    expect(m.emissiveIntensity).toBeLessThanOrEqual(1.15 / 4)
  }
  SKY.lights = 0
  await act(async () => { state.advance(0.032, false) })
  for (const m of next.walls) expect(m.emissiveIntensity).toBe(m.userData.glow)
  await show(null)
  for (const release of releases) expect(release).toHaveBeenCalledTimes(1)
})

it('StrictMode에서 같은 턴의 재연결과 다른 활성 소유자가 있는 동안은 중복 자원을 해제하지 않는다', async () => {
  const item = { dispose: vi.fn() }
  function Owner() {
    useHqResources(item, item)
    return null
  }
  await show([<Owner key="a" />, <Owner key="b" />])
  await show(<Owner key="b" />)
  await show(<Owner key="c" />)
  expect(item.dispose).not.toHaveBeenCalled()
  await show(null)
  expect(item.dispose).toHaveBeenCalledTimes(1)
})

// 실제 배치를 바꾸지 않고 경계값과 동시 소유를 재현하는 작은 벽 묶음.
function wall(oy = 0, style = 'glass', glow = 0, width = 1) {
  return { mats: [facadeMaterial(style, width * TILE_W, TILE_H, { oy, glow })] }
}
function Walls({ parts, layout, pending }) {
  useHqBuildings(parts, layout)
  if (pending) throw pending
  return null
}
const layers = ['map', 'emissiveMap']

it('54쌍은 재사용하고 55번째 한 쌍은 매 방문이 끝날 때 해제한다', async () => {
  const layout = { city, nightList: new Set() }
  const make = () => Array.from({ length: 55 }, (_, i) => wall(i / 100))
  const first = make()
  await show(<Walls parts={first} layout={layout} />)
  const textures = first.flatMap(({ mats: [m] }) => [m.map, m.emissiveMap])
  expect(new Set(textures).size).toBe(110)
  const releases = textures.map(t => vi.spyOn(t, 'dispose'))
  await show(null)
  expect(layout.nightList.size).toBe(0)
  for (const release of releases.slice(0, 108)) expect(release).not.toHaveBeenCalled()
  for (const release of releases.slice(108)) expect(release).toHaveBeenCalledTimes(1)
  const second = make()
  await show(<Walls parts={second} layout={{ ...layout, nightList: new Set() }} />)
  for (const key of layers) {
    for (let i = 0; i < 54; i++) expect(second[i].mats[0][key]).toBe(first[i].mats[0][key])
    expect(second[54].mats[0][key]).not.toBe(first[54].mats[0][key])
  }
  const overflow = layers.map(key => vi.spyOn(second[54].mats[0][key], 'dispose'))
  await closeCanvas()
  for (const release of [...releases, ...overflow]) expect(release).toHaveBeenCalledTimes(1)
})

it('낮과 밤 원본의 설정과 UV를 유지하고 밝기는 같은 복제본을 쓰는 벽마다 따로 둔다', async () => {
  const layout = { city, nightList: new Set() }
  const parts = [wall(0.25), wall(0.25, 'glass', 0.55), wall(0.5), wall(0.25, 'dark'), wall(0.25, 'glass', 0, 2)]
  const [a, b, offset, style, wide] = parts.map(p => p.mats[0])
  const active = <Walls key="active" parts={parts} layout={layout} />
  await show([active])
  expect(a.emissiveIntensity).toBe(0)
  expect(b.emissiveIntensity).toBe(0.55)
  for (const key of layers) {
    const source = facadeTextures('glass')[key]
    expect(a[key]).not.toBe(source)
    expect(a[key]).toBe(b[key])
    for (const field of ['source', 'colorSpace', 'wrapS', 'wrapT', 'minFilter', 'magFilter', 'anisotropy']) {
      expect(a[key][field]).toBe(source[field])
    }
    expect(a[key].repeat.toArray()).toEqual([1, 1])
    expect(a[key].offset.toArray()).toEqual([0, 0.25])
    expect(source.offset.toArray()).toEqual([0, 0])
    expect(offset[key].offset.y).toBe(0.5)
    expect(style[key].source).not.toBe(source.source)
    expect(wide[key].repeat.x).toBe(2)
    for (const m of [offset, style, wide]) expect(m[key]).not.toBe(a[key])
  }
  // 한 쪽 설정이 달라진 복제본은 현 사용자를 위해 그대로 두고 다음 벽에는 새 쌍을 연결한다.
  a.emissiveMap.anisotropy = 1
  const old = layers.map(key => vi.spyOn(a[key], 'dispose'))
  const fresh = wall(0.25)
  await show([active, <Walls key="fresh" parts={[fresh]} layout={layout} />])
  for (const key of layers) expect(fresh.mats[0][key]).not.toBe(a[key])
  expect(fresh.mats[0].emissiveMap.anisotropy).toBe(4)
  for (const release of old) expect(release).not.toHaveBeenCalled()
  await show(null)
  for (const release of old) expect(release).toHaveBeenCalledTimes(1)
})

it('배치를 바꾸면 이전 쌍을 분리하고 마지막 활성 소유자가 떠난 뒤에만 해제한다', async () => {
  const layout = { city, floors: 20, level: 5, nightList: new Set() }
  const next = { ...layout, level: 6, nightList: new Set() }
  const a = [wall()], b = [wall()], c = [wall()]
  const one = <Walls key="a" parts={a} layout={layout} />
  const two = <Walls key="b" parts={b} layout={layout} />
  const three = <Walls key="c" parts={c} layout={next} />
  await show([one, two])
  for (const key of layers) expect(a[0].mats[0][key]).toBe(b[0].mats[0][key])
  const old = layers.map(key => vi.spyOn(a[0].mats[0][key], 'dispose'))
  await show([two, three])
  expect(layout.nightList.size).toBe(1)
  expect(next.nightList.size).toBe(1)
  for (const key of layers) expect(b[0].mats[0][key]).not.toBe(c[0].mats[0][key])
  for (const release of old) expect(release).not.toHaveBeenCalled()
  const current = layers.map(key => vi.spyOn(c[0].mats[0][key], 'dispose'))
  await show([three])
  expect(layout.nightList.size).toBe(0)
  for (const release of old) expect(release).toHaveBeenCalledTimes(1)
  for (const release of current) expect(release).not.toHaveBeenCalled()
  await closeCanvas()
  for (const release of [...old, ...current]) expect(release).toHaveBeenCalledTimes(1)
})

it('같은 배치라도 렌더러별로 복제본을 두고 캔버스 하나를 닫아도 다른 쪽에는 영향이 없다', async () => {
  const other = await makeRoot()
  const a = wall(), b = wall()
  const releases = []
  try {
    await show(<Walls parts={[a]} layout={{ city, nightList: new Set() }} />)
    await show(<Walls parts={[b]} layout={{ city, nightList: new Set() }} />, other)
    for (const key of layers) {
      expect(a.mats[0][key]).not.toBe(b.mats[0][key])
      expect(a.mats[0][key].source).toBe(b.mats[0][key].source)
      releases.push(vi.spyOn(b.mats[0][key], 'dispose'))
    }
    await closeCanvas()
    for (const release of releases) expect(release).not.toHaveBeenCalled()
  } finally {
    await act(async () => other.unmount())
  }
  for (const release of releases) expect(release).toHaveBeenCalledTimes(1)
})

it('화면 반영 전에 취소한 배치는 조명이나 복제본을 잡지 않고 이전 캐시를 밀어내지 않는다', async () => {
  const layout = { city, nightList: new Set() }
  const replacement = { city: { ...city }, nightList: new Set() }
  const a = wall(), cancelled = wall(), b = wall()
  await show(<Walls parts={[a]} layout={layout} />)
  await show(null)
  const clones = layers.map(key => vi.spyOn(facadeTextures('glass')[key], 'clone'))
  let resolve
  const pending = new Promise(done => { resolve = done })
  await show(<Suspense fallback={null}><Walls parts={[cancelled]} layout={replacement} pending={pending} /></Suspense>)
  await show(<Walls parts={[b]} layout={layout} />)
  await act(async () => { resolve() })
  expect(replacement.nightList.size).toBe(0)
  for (const clone of clones) expect(clone).not.toHaveBeenCalled()
  for (const key of layers) {
    expect(cancelled.mats[0][key]).toBeNull()
    expect(b.mats[0][key]).toBe(a.mats[0][key])
  }
})
