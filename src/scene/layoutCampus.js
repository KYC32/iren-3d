// =============================================================
// layoutCampus.js — 사이트 원본(v2) → 캠퍼스 3D 배치
// -------------------------------------------------------------
// 두 단계로 나눕니다.
//   1) layoutCampus(site)            : 날짜와 무관한 "고정 자리" — 과거·미래의 모든 건물 + 빈 부지
//   2) campusStateAt(layout, site, m) : 날짜 m 의 블록별 상태(가동·건설·계획…)와 크레인·트럭
// 그래서 타임라인 슬라이더를 움직여도 블록 위치는 그대로이고 모습만 바뀝니다.
// 모두 순수 함수라 단위 테스트로 검증합니다.
//
// 좌표계: 캠퍼스 중심이 (0,0). x = 오른쪽, z = 화면 앞쪽(카메라 쪽).
// =============================================================
import { grossOf, phaseMonth, effectiveBuildingsAt, powerAt, progressAt, statusAt, toMonth, firstEnergizedOf } from '../data/timeline.js'
import { blocksFor, campusScale, finalSecured, ghostLotCount, unallocatedAt } from './campusScale.js'
export { BLOCK_MW, MAX_BLOCKS, blocksFor, ghostLotCount, blockMwFor } from './campusScale.js' // 축척은 한 파일에

// ---- 배치 상수 ----
export const BLOCK_W = 4          // 블록 가로 (x)
export const BLOCK_D = 6          // 블록 세로 (z)
export const GAP = 1.4            // 블록 사이 간격
const MARGIN = 2
const SUBSTATION_COL = 7
const ROAD_DEPTH = 3
const HEIGHT = { datahall_liquid: 2.4, datahall_air: 1.9, miner_hall: 1.1, lot: 0.05 }
// 실제 모양 3D 모형(GLB)이 있는 건물: 설명 그림(figure)이 같은 건물은 같은 모형으로 그림
//   'horizon-hall' = 차일드레스 Horizon 1~4 → scripts/blender/horizon-hall.py 가 만든 모형 (buildings/HorizonHall.jsx)
//   그림이 없어도 같은 부지에 종류와 용량이 같은 건물이 있으면 그 모형을 같이 씀 (Horizon 5·6: 같은 용량은 같은 크기로)
//   모형 하나가 건물 1동 = 블록 1칸이라, 여러 칸을 차지하는 건물에는 쓰지 않음 (칸마다 건물 전체가 반복돼 보이므로)
export const MODEL_OF_FIGURE = { 'horizon-hall': 'horizon-hall' }

function plateSideFromAcres(acres) {
  const a = acres ?? 100
  return Math.min(44, Math.max(18, 12 + Math.sqrt(a) * 0.8))
}

const firstMonth = (b) => Math.min(...b.phases.map(phaseMonth))
const round2 = (v) => Math.round(v * 100) / 100

/**
 * 1) 고정 배치
 * @param {object} site  v2 원본 사이트 (view.js 의 viewSite 라면 site._raw)
 * @param {{ defaultKind?: string }} opts  건물 종류가 없을 때 쓸 기본값 (회사 그룹별)
 */
export function layoutCampus(site, { defaultKind = 'datahall_air' } = {}) {
  site = site._layoutSource ?? site
  const { blockMw, remainingMw, lotCount, plannedOnly } = campusScale(site)
  // 첫 단계 날짜 순(같으면 데이터 순서) — 날짜가 바뀌어도 순서가 변하지 않음
  const ordered = site.buildings.map((b, i) => ({ b, i })).sort((x, y) => firstMonth(x.b) - firstMonth(y.b) || x.i - y.i)
  const items = []
  for (const { b } of ordered) {
    const n = blocksFor(b, blockMw)
    const kind = b.kind ?? defaultKind
    const twin = site.buildings.find((o) => MODEL_OF_FIGURE[o.figure] && o.kind === b.kind && o.gross_mw === b.gross_mw)
    const model = n === 1 ? MODEL_OF_FIGURE[twin?.figure] ?? null : null
    for (let i = 0; i < n; i++) items.push({ key: `${b.id}#${i}`, buildingId: b.id, kind, isAnchor: i === 0, index: i, count: n, model })
  }
  for (let i = 0; i < lotCount; i++) items.push({ key: `lot#${i}`, buildingId: null, kind: 'lot', isAnchor: i === 0, index: i, count: lotCount })

  // 부지 크기: 에이커 기준과 "블록이 다 들어가는 크기" 중 큰 쪽
  const cellW = BLOCK_W + GAP
  const cellD = BLOCK_D + GAP
  let side = plateSideFromAcres(site.acres)
  for (let guard = 0; guard < 40; guard++) {
    const cols = Math.max(1, Math.floor((side - SUBSTATION_COL - MARGIN * 2) / cellW))
    const rows = Math.max(1, Math.floor((side - ROAD_DEPTH - MARGIN * 2) / cellD))
    if (cols * rows >= items.length) break
    side += 2
  }
  const half = side / 2
  const cols = Math.max(1, Math.floor((side - SUBSTATION_COL - MARGIN * 2) / cellW))
  const x0 = -half + MARGIN + SUBSTATION_COL + BLOCK_W / 2
  const z0 = -half + MARGIN + BLOCK_D / 2
  const blocks = items.map((it, i) => ({
    ...it,
    x: round2(x0 + (i % cols) * cellW),
    z: round2(z0 + Math.floor(i / cols) * cellD),
    w: BLOCK_W,
    d: BLOCK_D,
    h: HEIGHT[it.kind] ?? 2,
  }))

  const substation = { x: round2(-half + MARGIN + 2.6), z: round2(-half + MARGIN + 3), w: 4.4, d: 5 }
  const roadZ = round2(half - MARGIN - ROAD_DEPTH / 2 + 0.6)
  return {
    side: round2(side),
    blockMw,
    blocks,
    substation,
    road: { z: roadZ, x0: -half, x1: half, depth: ROAD_DEPTH },
    gate: { x: round2(half), z: roadZ },
    receiving: { x: substation.x, z: round2(roadZ - 4), w: 4.4, d: 5 },
    powerLine: { from: [round2(-half - 10), substation.z], to: [substation.x, substation.z] },
    lotCount,
    remainingMw,
    plannedOnly,   // 빈 부지가 확보 전력이 아니라 회사 계획 규모라는 표시
  }
}

/**
 * 2) 날짜 m 의 상태
 * 블록마다 status / progress / asLot(그 날짜에 건물이 없는 자리. kind 가 'cleared' 면 맨땅, 'none' 이면 비워 둠)
 */
export function campusStateAt(layout, site, m) {
  const asOfM = toMonth(String(site.as_of ?? '2026-01').slice(0, 7))
  const eff = new Map(effectiveBuildingsAt(site, m).map((e) => [e.building.id, e]))
  const byId = new Map(site.buildings.map((b) => [b.id, b]))
  // 빈 칸(점선)은 그 날짜에 용도가 발표되지 않은 전력만큼만 그림
  //   아직 발표되지 않은 건물의 자리와 고정 배치의 빈 칸을 앞에서부터 채움 (그 전력에서 나중에 건물이 나옴)
  const left = unallocatedAt(site, m)
  const unborn = (blk) => !byId.has(blk.buildingId) || !statusAt(byId.get(blk.buildingId), m)
  const need = left.mw > 0 ? Math.max(1, ghostLotCount(left.mw, layout.blockMw)) : 0
  const lots = layout.blocks.filter(unborn).slice(0, need).map((b) => b.key)
  const blocks = layout.blocks.filter((blk) => blk.buildingId || lots.includes(blk.key)).map((blk) => {
    if (lots.includes(blk.key)) return { ...blk, buildingId: null, kind: 'lot', model: null, h: HEIGHT.lot, isAnchor: blk.key === lots[0], status: 'planned', progress: 0, asLot: false }
    const e = eff.get(blk.buildingId)
    // 부분 전환으로 줄어든 건물은 남은 칸만 그림. 남은 전력과 넘겨준 전력을 각각 칸으로 반올림해 더 많이 남는 쪽을 씀
    //   → 한 칸의 절반이 안 되는 전환(프린스조지 2 MW)이 한 칸(20 MW)을 통째로 비우지 않음
    const inBlocks = (mw) => Math.round(mw / layout.blockMw)
    const liveBlocks = e ? Math.max(1, inBlocks(e.mw), blk.count - inBlocks(grossOf(e.building).mw - e.mw)) : 0
    // 'cleared' = 철거·전환으로 비워진 자리(맨땅), 'none' = 아직 발표되지 않은 건물의 자리(아무것도 그리지 않음)
    if (!e || blk.index >= liveBlocks) return { ...blk, kind: unborn(blk) ? 'none' : 'cleared', model: null, h: HEIGHT.lot, status: 'planned', progress: 0, asLot: true }
    // 확인 기록(observed) 화면은 공정률을 모름 → 0 (바닥판·기둥·펜스만 = "건설중, 진척 미상").
    // 예전엔 0.4 로 고정해 근거 없이 벽이 40% 올라간 것처럼 보였음
    const progress = e.status === 'under_construction' ? (site._observed ? 0 : progressAt(byId.get(blk.buildingId), m, asOfM)) : e.status === 'planned' ? 0 : 1
    return { ...blk, status: e.status, progress, asLot: false }
  })

  // 변전소·송전선: 그 날짜에 통전됐는지
  const power = powerAt(site, m) ?? { secured: 0, energized: 0 }
  const energized = power.energized > 0
  const currentPower = site.power.findLast(p => toMonth(p.from, p.basis === 'target' ? 'end' : 'start') <= m)
  // Even the forecast/record view must not animate a target as confirmed electricity.
  const flowActive = energized && currentPower?.basis === 'reported'
  const firstEnergized = firstEnergizedOf(site, m) // 통전 전이면 회사 통전 목표 (확인 기록 화면에서도)
  const substation = {
    ...layout.substation,
    status: energized ? 'energized' : 'planned',
    mw: power.secured || finalSecured(site),
    voltage: site.substation?.voltage,
    dates: energized ? { energized: firstEnergized?.from } : firstEnergized ? { target: firstEnergized.from } : {},
  }

  // 크레인: 건설중 건물마다 하나 (첫 블록 옆)
  const cranes = blocks
    .filter((b) => b.status === 'under_construction' && b.isAnchor && !b.asLot)
    .map((b) => ({ key: `crane-${b.buildingId}`, buildingId: b.buildingId, x: round2(b.x + b.w / 2 + 0.6), z: round2(b.z - b.d / 2 + 0.6) }))

  // 공개된 납품 계획을 표현합니다. 건물 연결이 없으면 공용 하역장으로 보내
  // 서로 다른 고객의 장비를 임의의 건물에 납품하는 모습이 생기지 않게 합니다.
  const targets = blocks.filter((b) => b.isAnchor && !b.asLot && (b.status === 'commissioning' || b.status === 'under_construction'))
  const trucks = site.deliveries.filter((d) => d.status !== 'done').map((dlv, i) => {
    const tgt = dlv.buildingId ? targets.find((b) => b.buildingId === dlv.buildingId)
      : site._observed ? null : targets[i % targets.length]
    const x = tgt?.x ?? layout.receiving.x
    const frontZ = tgt ? round2(tgt.z + tgt.d / 2 + 0.9) : layout.receiving.z
    return {
      key: `truck-${i}`,
      delivery: dlv,
      targetBuildingId: tgt?.buildingId ?? null,
      path: [[round2(layout.gate.x + 6), layout.road.z], [x, layout.road.z], [x, frontZ]],
    }
  })

  // 통전된 캠퍼스의 설비 공급을 표현하는 연출이며, 고객 가동 실적과는 별개입니다.
  const flowTargets = flowActive ? blocks.filter((b) => b.isAnchor && !b.asLot
    && ['operating', 'delivered', 'commissioning', 'decommissioning'].includes(b.status)) : []

  return {
    blocks,
    substation,
    powerLine: { ...layout.powerLine, energized, flowActive, dates: substation.dates },
    cranes,
    trucks,
    flowTargets,
    unallocated: left, // 빈 칸 이름표에 쓰는 그 날짜의 값 (고정 배치의 remainingMw 와 다를 수 있음)
  }
}
