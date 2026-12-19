// 본사 재질의 프로그램 보유만 검사한다. DOM, 네트워크, WebGL, 자동 프레임은 사용하지 않는다.
// 렌더러의 properties는 Three의 has/get과 같은 모양으로 흉내 내고, 그리기는 programs 기록으로 대신한다.
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { StrictMode } from 'react'
import { act, createRoot, extend } from '@react-three/fiber'
import * as THREE from 'three'
import HqView from './HqView.jsx'
import HqCanvas from './HqCanvas.jsx'
import { facadeTextures } from './facade.js'
import { SKY } from './nightLights.js'

vi.mock('@react-three/drei', () => ({ RoundedBox: () => null, Html: () => null }))
vi.mock('./HqTraffic.jsx', () => ({ default: () => null }))
vi.mock('./HqTicker.jsx', () => ({ default: () => null }))
vi.mock('./childress/Model.jsx', () => ({ Copies: () => null }))
vi.mock('./childress/regionalPlants.js', () => ({ regionalTree: () => ({}) }))
vi.mock('../ui/HqParts.jsx', () => ({ useStatementsFile: () => null, CeoTop: () => null, FloorTag: () => null }))
vi.mock('../data/loadHqCity.js', () => ({ peekHqCity: () => city, loadHqCity: () => Promise.resolve(city) }))
vi.mock('../store/useAppStore.js', () => ({
  useAppStore: select => select({ lang: 'ko', data: { companies: [{ hq: { building: { floors: 20, level: 5 } } }] } }),
}))

const city = {
  asphalt: [], paving: [], parks: [], rails: [], dashes: [], zebras: [],
  lamps: [[0, 0]], trees: [], labels: [], landmarks: {},
  ground: [{ text: 'Market St', at: [1, 2], ry: 0 }],
  buildings: [
    { id: 'n', style: 'glass', ring: [[5, 5], [9, 5], [9, 9], [5, 9]], y0: 0, y1: 4 },
    { id: 'm', style: 'glass', ring: [[-9, 5], [-5, 5], [-5, 9], [-9, 9]], y0: 0, y1: 6 },
  ],
}
const gradient = () => ({ addColorStop() {} })

function makeProperties() {
  const map = new WeakMap()
  return {
    has: o => map.has(o),
    get: o => { if (!map.has(o)) map.set(o, {}); return map.get(o) },
  }
}

async function makeRoot() {
  const root = createRoot({})
  const gl = { render() {}, setSize() {}, setPixelRatio() {}, properties: makeProperties() }
  await root.configure({ gl, frameloop: 'never', dpr: 1, size: { width: 64, height: 64 } })
  return { root, gl }
}

let main
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('document', { createElement: () => ({
    getContext: () => ({ fillRect() {}, fillText() {}, createLinearGradient: gradient, createRadialGradient: gradient }),
  }) })
  extend(THREE)
  main = await makeRoot()
})
afterEach(async () => {
  await act(async () => main.root.unmount())
  SKY.lights = 0
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function show(children, { root } = main) {
  let store
  await act(async () => { store = root.render(<StrictMode><HqCanvas>{children}</HqCanvas></StrictMode>) })
  return store.getState()
}
const closeCanvas = ({ root } = main) => act(async () => { root.render(null) })

// 실제 Three 키의 일부 요소로 만든 대리 키. 같은 종류·맵·면·투명·인스턴스 여부면 같은 프로그램으로 본다.
const programKey = (m, o) =>
  [m.type, !!m.map, !!m.emissiveMap, m.side, m.transparent, !!o.isInstancedMesh].join('|')

// 한 번 그린 것처럼 각 재질에 프로그램 키를 기록하고 장면의 재질·형상·키를 돌려준다.
function draw({ scene }, { gl } = main) {
  const materials = new Map(), geometries = new Set()
  scene.traverse(o => {
    if (!o.isMesh) return
    geometries.add(o.geometry)
    for (const m of [o.material].flat()) {
      const p = gl.properties.get(m)
      p.programs ??= new Map()
      const key = programKey(m, o)
      if (!p.programs.has(key)) p.programs.set(key, { cacheKey: key })
      materials.set(m, key)
    }
  })
  return { materials, geometries, keys: new Set(materials.values()) }
}

const spy = item => vi.isMockFunction(item.dispose) ? item.dispose : vi.spyOn(item, 'dispose')
const disposed = item => item.dispose.mock.calls.length

it('본사를 떠나면 프로그램 키마다 재질 하나만 남기고 나머지 재질·형상·지명은 해제한다', async () => {
  const first = draw(await show(<HqView />))
  expect(first.keys.size).toBeGreaterThan(3)
  expect(first.materials.size).toBeGreaterThan(first.keys.size)
  const label = [...first.materials.keys()].find(m => m.map?.image?.width === 512).map
  const glow = [...first.materials.keys()].find(m => m.map?.image?.width === 64).map
  const originals = facadeTextures('glass')
  const shared = [glow, originals.map, originals.emissiveMap].map(spy)
  for (const item of [...first.materials.keys(), ...first.geometries, label]) spy(item)
  await show(null)
  const kept = [...first.materials.keys()].filter(m => disposed(m) === 0)
  for (const m of first.materials.keys()) expect(disposed(m)).toBeLessThanOrEqual(1)
  expect(new Set(kept.map(m => first.materials.get(m))).size).toBe(first.keys.size)
  expect(kept).toHaveLength(first.keys.size)
  for (const m of kept) {
    for (const value of Object.values(m)) expect(value?.isTexture).not.toBe(true)
  }
  for (const g of first.geometries) expect(disposed(g)).toBe(1)
  expect(disposed(label)).toBe(1)
  for (const s of shared) expect(s).not.toHaveBeenCalled()
})

it('재방문 재질은 키가 이미 보유돼 있으면 모두 해제하고 보유 재질은 캔버스 종료 때 한 번만 해제한다', async () => {
  const first = draw(await show(<HqView />))
  for (const m of first.materials.keys()) spy(m)
  await show(null)
  const kept = [...first.materials.keys()].filter(m => disposed(m) === 0)
  const next = draw(await show(<HqView />))
  for (const m of next.materials.keys()) expect(first.materials.has(m)).toBe(false)
  expect(next.keys).toEqual(first.keys)
  for (const m of next.materials.keys()) spy(m)
  await show(null)
  for (const m of next.materials.keys()) expect(disposed(m)).toBe(1)
  for (const m of kept) expect(disposed(m)).toBe(0)
  await closeCanvas()
  for (const m of kept) expect(disposed(m)).toBe(1)
  for (const m of first.materials.keys()) expect(disposed(m)).toBe(1)
})

it('그리지 않은 재질은 보유하지 않고 모두 해제한다', async () => {
  const state = await show(<HqView />)
  const materials = new Set()
  state.scene.traverse(o => { if (o.isMesh) for (const m of [o.material].flat()) materials.add(m) })
  for (const m of materials) spy(m)
  await show(null)
  for (const m of materials) expect(disposed(m)).toBe(1)
})

it('렌더러마다 따로 보유하고 한 캔버스를 닫아도 다른 캔버스의 보유 재질은 해제하지 않는다', async () => {
  const other = await makeRoot()
  try {
    const a = draw(await show(<HqView />))
    const b = draw(await show(<HqView />, other), other)
    for (const m of [...a.materials.keys(), ...b.materials.keys()]) spy(m)
    await show(null)
    await show(null, other)
    const keptA = [...a.materials.keys()].filter(m => disposed(m) === 0)
    const keptB = [...b.materials.keys()].filter(m => disposed(m) === 0)
    expect(keptA).toHaveLength(a.keys.size)
    expect(keptB).toHaveLength(b.keys.size)
    await closeCanvas()
    for (const m of keptA) expect(disposed(m)).toBe(1)
    for (const m of keptB) expect(disposed(m)).toBe(0)
    await closeCanvas(other)
    for (const m of keptB) expect(disposed(m)).toBe(1)
  } finally {
    await act(async () => other.root.unmount())
  }
})
