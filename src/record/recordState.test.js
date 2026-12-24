// 녹화 주소마다 어떤 건물 상태를 쓰는지 — 공유 그림(og)은 사이트 첫 화면과 같은 '확인 기록' 상태여야 함
//   (예전엔 og 도 영상처럼 회사 목표가 이뤄진 상태로 그려서, 닫는 중인 채굴동이 빈 땅으로 찍혔음)
import { afterEach, describe, it, expect, vi } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { layoutCampus, campusStateAt } from '../scene/layoutCampus.js'

const raw = buildInfra()
// 주소 뒤의 물음표 부분(search)으로 사이트를 연 것과 같은 스토어
async function open(search) {
  vi.resetModules()
  vi.stubGlobal('window', { location: { hash: '', pathname: '/', search }, history: { replaceState: vi.fn() } })
  vi.stubGlobal('navigator', { language: 'ko' })
  const store = (await import('../store/useAppStore.js')).useAppStore
  store.getState().setRaw(raw)
  return store.getState()
}
// 캠퍼스 화면이 그리는 칸: 건물마다 상태·진척·모양 (SiteView 와 같은 계산)
function drawn(state, id = 'childress') {
  const site = state.data.sites.find((s) => s.id === id)
  const S = campusStateAt(layoutCampus(site._raw), site._raw, site._month)
  return {
    blocks: S.blocks.map((b) => [b.key, b.buildingId, b.kind, b.status, b.progress, b.asLot]),
    cranes: S.cranes.map((c) => c.key), trucks: S.trucks.map((t) => t.targetBuildingId),
    substation: S.substation.status, flow: S.flowTargets.map((b) => b.key),
    buildings: site.buildings.map((b) => [b.id, b.status, b.gross_mw]),
  }
}
afterEach(() => vi.unstubAllGlobals())

describe('녹화 화면의 건물 상태', () => {
  it('공유 그림(og)은 사이트 첫 화면과 같은 달, 같은 건물 상태', async () => {
    const live = await open(''), og = await open('?record=og&lang=ko&only=13.7')
    expect(og.month).toBe(live.month)
    for (const { id } of live.data.sites) expect(drawn(og, id), id).toEqual(drawn(live, id))
  })
  it.each(['x', 'shorts'])('영상(%s)은 목표가 이뤄진 상태를 그대로 씀', async (fmt) => {
    const video = await open(`?record=${fmt}`)
    expect(video.data.observedRaw).toBe(raw)
  })
})
