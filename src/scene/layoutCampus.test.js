// layoutCampus 단위 테스트 — 실행: npm test
import { describe, it, expect } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { statusAt, toMonth } from '../data/timeline.js'
import { viewInfra } from '../data/view.js'
import { unallocatedText } from '../data/format.js'
import { layoutCampus, campusStateAt, blocksFor, ghostLotCount, blockMwFor, BLOCK_MW, MAX_BLOCKS } from './layoutCampus.js'

const infra = buildInfra()
const site = (id) => infra.sites.find((s) => s.id === id)
const M = (s) => toMonth(s)
const asOf = M(infra.as_of.slice(0, 7))

// 두 블록의 사각형이 겹치는지
function overlaps(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 - 1e-6 && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - 1e-6
}

// 작은 부지(BC 30~80MW)는 75MW 칸이면 1칸도 안 돼 규모가 안 읽혔음 → 20MW 칸 (BC 홀 1동 ≈ 2.5MW × 8 = 20MW)
describe('작은 부지의 블록 1칸 크기', () => {
  it('매켄지(80MW)는 1칸 = 20MW, 공랭 홀 80MW 는 4칸', () => {
    const L = layoutCampus(site('mackenzie'))
    expect(L.blockMw).toBe(20)
    expect(L.blocks.filter((b) => b.buildingId === 'mk-air')).toHaveLength(4)
  })
  it('빈 부지만 있는 기가와트급(카이오와 1.6GW)은 75MW 칸 21개 — 작은 칸으로 내려가지도, 칸을 잘라 줄이지도 않음', () => {
    const L = layoutCampus(site('kiowa'))
    expect(L.remainingMw).toBe(site('kiowa').power.at(-1).secured_mw) // 자료의 확보 전력 그대로
    expect(L.blockMw).toBe(75)
    expect(L.lotCount).toBe(21)
  })
  it('차일드레스·스위트워터 1 은 그대로 75MW 칸', () => {
    expect(layoutCampus(site('childress')).blockMw).toBe(75)
    expect(layoutCampus(site('sweetwater-1')).blockMw).toBe(75)
  })
})

// 계통을 아직 확보하지 못한 계획 부지(Redbank: 회사 발표 계획 900MW, 확보 전력 0)
//   확보 전력만 보면 빈 부지가 0칸이라 3D 가 비어 보였음 → 회사가 밝힌 계획 규모(planned)로 빈 부지를 그리되
//   plannedOnly 로 "계획 · 계통 미확보"를 알려 확보 전력처럼 읽히지 않게
describe('계통 미확보 계획 부지', () => {
  it('Redbank: 계획 900MW 로 빈 부지 12칸(75MW), plannedOnly', () => {
    const L = layoutCampus(site('redbank'))
    expect(L.blockMw).toBe(75)
    expect(L.lotCount).toBe(12)
    expect(L.remainingMw).toBe(900)
    expect(L.plannedOnly).toBe(true)
  })
  it('확보 전력이 있는 부지는 계획 값이 있어도 확보 전력으로 그림 (plannedOnly 아님)', () => {
    const b = site('bundey')
    const L = layoutCampus({ ...b, planned: { mw: 2000, source: 'https://example.com/plan' } })
    expect(L.remainingMw).toBe(800)
    expect(L.plannedOnly).toBe(false)
  })
})

describe('실제 모양 3D 모형 (GLB)', () => {
  it('차일드레스 Horizon 1~6 은 같은 모형(같은 종류·같은 용량), 공랭 홀과 채굴동은 모형 없음', () => {
    const L = layoutCampus(site('childress'))
    const modelOf = (id) => L.blocks.find((b) => b.buildingId === id)?.model
    for (const id of ['horizon-1', 'horizon-2', 'horizon-3', 'horizon-4', 'horizon-5', 'horizon-6']) expect(modelOf(id)).toBe('horizon-hall')
    for (const id of ['air-cooled-nvidia', 'air-cooled-2027', 'miners']) expect(modelOf(id)).toBe(null)
  })
  it('여러 칸을 차지하는 건물에는 모형을 쓰지 않음 (칸마다 건물 전체가 반복돼 보이므로)', () => {
    const big = { power: [{ secured_mw: 300 }], buildings: [{ id: 'big', figure: 'horizon-hall', gross_mw: 300, phases: [{ status: 'planned', from: '2026-01' }] }] }
    const blocks = layoutCampus(big).blocks.filter((b) => b.buildingId === 'big')
    expect(blocks.length).toBeGreaterThan(1)
    expect(blocks.every((b) => b.model === null)).toBe(true)
  })
})

describe('변전소 통전 목표 (3D 라벨)', () => {
  it('확인 기록 화면에서도 통전 전 변전소는 회사 목표 날짜를 가짐', () => {
    const v = viewInfra(infra, asOf).sites.find((s) => s.id === 'bundey')
    const S = campusStateAt(layoutCampus(v._raw), v._raw, asOf)
    expect(S.substation.status).toBe('planned')
    expect(S.substation.dates.target).toBe('2028')
  })
})

// 확보 전력이 모두 발표된 건물로 찼거나 아직 공개되지 않은 날짜에는 빈 칸을 그리지 않음
//   예전에는 날짜와 상관없는 고정 배치의 칸을 늘 그려, 차일드레스에 "70 MW 용도 미발표"가 전환 발표 뒤에도 남았음
describe('용도 미발표 빈 칸이 사라지는 날짜', () => {
  it('10개 부지 60개월 가운데 차일드레스 2026-05 부터와 바다호스 2026-05 부터 07 까지만', () => {
    const gone = {}
    for (let m = M('2024-01'); m <= M('2028-12'); m++) for (const v of viewInfra(infra, m).sites) {
      const L = layoutCampus(v._raw), S = campusStateAt(L, v._raw, m)
      if (L.lotCount && !S.blocks.some((b) => !b.buildingId)) (gone[v.id] ??= []).push(m)
    }
    const range = (a, b) => Array.from({ length: M(b) - M(a) + 1 }, (_, i) => M(a) + i)
    expect(gone).toEqual({ childress: range('2026-05', '2028-12'), badajoz: range('2026-05', '2026-07') })
  })
  it('이름표: 채굴동 근사치가 섞이면 숫자 없음, 계획만 있는 부지는 계획이라고 적음', () => {
    const at = (id, m) => { const s = viewInfra(infra, M(m)).sites.find((v) => v.id === id)._raw; return unallocatedText(campusStateAt(layoutCampus(s), s, M(m)).unallocated, true) }
    expect(at('childress', '2025-11')).toBe('용도 미발표 전력')
    expect(at('sweetwater-1', '2026-04')).toBe('1.4 GW')
    expect(at('sweetwater-1', '2026-12')).toBe('1.1 GW')
    expect(at('redbank', '2026-12')).toBe('900 MW · 계획 · 계통 미확보')
  })
})

// 점선 칸은 한 가지 뜻만 가짐: 그 날짜에 확보했지만(레드뱅크는 계획) 용도가 발표되지 않은 전력
describe('점선 칸의 뜻', () => {
  const each = (check) => {
    for (let m = M('2024-01'); m <= M('2028-12'); m++) for (const v of viewInfra(infra, m).sites) {
      check(v, campusStateAt(layoutCampus(v._raw), v._raw, m), m, `${v.id} ${Math.floor((m - 1) / 12)}`)
    }
  }
  it('10개 부지 60개월: 점선 칸 수 × 1칸 MW 가 용도 미발표 전력과 반 칸 넘게 다르지 않음 (남은 전력이 반 칸보다 작으면 한 칸)', () => {
    each((v, S, m, name) => {
      const lots = S.blocks.filter((b) => b.kind === 'lot'), { blockMw } = layoutCampus(v._raw), { mw } = S.unallocated
      if (mw < blockMw / 2) expect(lots.length, name).toBe(mw > 0 ? 1 : 0)
      else expect(Math.abs(lots.length * blockMw - mw), name).toBeLessThanOrEqual(blockMw / 2)
      expect(lots.filter((b) => b.isAnchor), name).toHaveLength(lots.length ? 1 : 0) // 이름표는 늘 하나
    })
  })
  it('10개 부지 60개월: 점선 칸은 어느 건물의 자리도 아니고, 건물이 없는 자리는 점선 칸이 아님', () => {
    each((v, S, m, name) => {
      const status = new Map(v._raw.buildings.map((b) => [b.id, statusAt(b, m)]))
      for (const b of S.blocks) {
        if (b.kind === 'lot') expect([b.buildingId, b.asLot], name).toEqual([null, false])
        if (b.asLot) expect(b.kind, `${name} ${b.key}`).toBe(status.get(b.buildingId) ? 'cleared' : 'none')
      }
    })
  })
  it('검수에서 짚은 날짜: 비워진 자리는 맨땅, 2025-06 차일드레스의 점선은 남은 전력만큼', () => {
    const count = (id, month) => {
      const v = viewInfra(infra, M(month)).sites.find((x) => x.id === id), S = campusStateAt(layoutCampus(v._raw), v._raw, M(month))
      return Object.fromEntries(['lot', 'cleared', 'none'].map((k) => [k, S.blocks.filter((b) => b.kind === k).length]))
    }
    expect(count('prince-george', '2026-12')).toEqual({ lot: 0, cleared: 4, none: 0 })
    expect(count('mackenzie', '2026-12')).toEqual({ lot: 0, cleared: 4, none: 0 })
    expect(count('canal-flats', '2026-12')).toEqual({ lot: 0, cleared: 2, none: 0 })
    expect(count('childress', '2027-03')).toEqual({ lot: 0, cleared: 2, none: 0 })
    expect(count('childress', '2027-12')).toEqual({ lot: 0, cleared: 4, none: 0 })
    expect(count('childress', '2025-06')).toEqual({ lot: 4, cleared: 0, none: 6 })
    expect(count('sweetwater-1', '2025-06')).toEqual({ lot: 19, cleared: 0, none: 0 })
  })
  it('프린스조지의 2 MW 전환은 20 MW 채굴 칸을 비우지 않음', () => {
    const mining = (month) => campusStateAt(layoutCampus(site('prince-george')), site('prince-george'), M(month)).blocks.filter((b) => b.buildingId === 'pg-miners' && !b.asLot).length
    expect(['2024-01', '2024-02', '2025-11'].map(mining)).toEqual([3, 3, 3])
  })
})

describe('blocksFor / ghostLotCount / blockMwFor', () => {
  it('Horizon 1동(75MW gross)은 1블록', () => expect(blocksFor({ gross_mw: 75 })).toBe(1))
  it('아주 작은 건물도 최소 1블록', () => expect(blocksFor({ gross_mw: 30 })).toBe(1))
  it('IT 만 있으면 ×1.3 으로 블록 계산', () => expect(blocksFor({ it_mw: 115 })).toBe(2))
  it('남은 전력이 반 블록 미만이면 빈 부지 없음', () => expect(ghostLotCount(BLOCK_MW * 0.4)).toBe(0))
  it('빈 부지만으로도 캠퍼스 칸 수 상한을 넘지 않음', () => expect(ghostLotCount(100000)).toBe(MAX_BLOCKS))
  it('기가와트급 가짜 사이트는 블록 1칸 MW 를 키워 28칸 안에', () => {
    const giga = { power: [{ secured_mw: 5000 }], buildings: [{ gross_mw: 2000, phases: [] }, { gross_mw: 1500, phases: [] }] }
    const mw = blockMwFor(giga)
    expect(mw).toBeGreaterThan(75)
    expect(blocksFor(giga.buildings[0], mw) + blocksFor(giga.buildings[1], mw) + ghostLotCount(1500, mw)).toBeLessThanOrEqual(MAX_BLOCKS)
  })
})

describe('layoutCampus — 실제 사이트 데이터', () => {
  it('납품 대상 건물이 없으면 기록을 숨기거나 고객 건물을 추측하지 않고 공용 하역장으로 이동', () => {
    const s = viewInfra(infra, asOf).sites.find(s => s.id === 'childress')._raw
    const L = layoutCampus(s)
    const S = campusStateAt(L, s, asOf)
    expect(S.trucks).toHaveLength(2)
    for (const tr of S.trucks) {
      expect(tr.targetBuildingId).toBeNull()
      expect(tr.path.at(-1)).toEqual([L.receiving.x, L.receiving.z])
    }
    expect(L.blocks.every(b => !overlaps(b, L.receiving))).toBe(true)
    expect(campusStateAt(L, { ...s, deliveries: s.deliveries.map(d => ({ ...d, status: 'done' })) }, asOf).trucks).toEqual([])
  })

  it('전력 공급 연출은 인수·시운전·채굴 설비까지 복구하며 건설·계획 건물은 제외', () => {
    const s = viewInfra(infra, asOf).sites.find(s => s.id === 'childress')._raw
    const L = layoutCampus(s)
    const S = campusStateAt(L, s, asOf)
    expect(S.flowTargets.map(b => b.buildingId).sort()).toEqual(['horizon-1', 'horizon-2', 'miners'])
    expect(campusStateAt(L, { ...s, power: s.power.map(p => ({ ...p, energized_mw: 0 })) }, asOf).flowTargets).toEqual([])
  })

  for (const s of infra.sites) {
    const L = layoutCampus(s)
    it(`${s.id}: 블록 ≤ ${MAX_BLOCKS}, 서로 안 겹치고 모두 부지 안`, () => {
      expect(L.blocks.length).toBeLessThanOrEqual(MAX_BLOCKS)
      const half = L.side / 2
      for (const b of L.blocks) {
        expect(Math.abs(b.x) + b.w / 2).toBeLessThanOrEqual(half + 1e-6)
        expect(Math.abs(b.z) + b.d / 2).toBeLessThanOrEqual(half + 1e-6)
      }
      for (let i = 0; i < L.blocks.length; i++)
        for (let j = i + 1; j < L.blocks.length; j++) expect(overlaps(L.blocks[i], L.blocks[j])).toBe(false)
    })
    it(`${s.id}: 2024년부터 2028년까지 어느 날짜에도 칸의 자리와 순서가 그대로임`, () => {
      const at = (blocks) => blocks.map((b) => `${b.key}@${b.x},${b.z}`)
      for (let m = M('2024-01'); m <= M('2028-12'); m++) {
        const S = campusStateAt(L, s, m), shown = new Set(S.blocks.map((b) => b.key))
        expect(at(S.blocks)).toEqual(at(L.blocks.filter((b) => shown.has(b.key))))
        // 사라지는 것은 빈 칸뿐이고, 건물 자리는 늘 목록에 남음
        expect(L.blocks.filter((b) => b.buildingId && !shown.has(b.key))).toEqual([])
      }
    })
    it(`${s.id}: 빈 칸 수 × 칸 MW 와 남은 전력의 차이는 반 칸 이하`, () => {
      expect(Math.abs(L.lotCount * L.blockMw - L.remainingMw)).toBeLessThanOrEqual(L.blockMw / 2)
    })
    it(`${s.id}: 건물이 없으면 빈 부지가 1칸 이상`, () => {
      if (s.buildings.length === 0) expect(L.lotCount).toBeGreaterThanOrEqual(1)
    })
  }

  it('Childress: 기준일에 Horizon 1 인수, Horizon 3 건설중(크레인), 채굴동 5블록 폐쇄중', () => {
    const s = viewInfra(infra,asOf).sites.find(s=>s.id==='childress')._raw
    const S = campusStateAt(layoutCampus(s), s, asOf)
    const h1 = S.blocks.find((b) => b.buildingId === 'horizon-1')
    expect(h1.status).toBe('delivered')
    expect(S.blocks.find((b) => b.buildingId === 'horizon-3').status).toBe('under_construction')
    expect(S.blocks.filter((b) => b.buildingId === 'miners' && b.status === 'decommissioning')).toHaveLength(5)
    expect(S.cranes.length).toBeGreaterThan(0)
  })

  it('Childress: 2024년에는 Horizon 건물이 아직 없어 그 자리에 건물도 맨땅 자국도 없음', () => {
    const s = site('childress')
    const S = campusStateAt(layoutCampus(s), s, M('2024-06'))
    const places = S.blocks.filter((b) => b.key.startsWith('horizon'))
    expect(places.length).toBeGreaterThan(0)
    expect(places.every((b) => ['none', 'lot'].includes(b.kind))).toBe(true)
  })

  it('Childress: 2027년 채굴동은 사라져 맨땅 자국만 남음', () => {
    const s = site('childress')
    const S = campusStateAt(layoutCampus(s), s, M('2027-03'))
    const places = S.blocks.filter((b) => b.buildingId === 'miners')
    expect(places.length).toBeGreaterThan(0)
    expect(places.every((b) => b.asLot && b.kind === 'cleared')).toBe(true)
  })

  it('Sweetwater 1: 2025년엔 변전소 미통전, 2026-06 부터 통전', () => {
    const s = site('sweetwater-1')
    const L = layoutCampus(s)
    expect(campusStateAt(L, s, M('2025-06')).powerLine.energized).toBe(false)
    expect(campusStateAt(L, s, M('2026-06')).powerLine.energized).toBe(true)
  })
})
