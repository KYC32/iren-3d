// 녹화 주소(영상 x·shorts, 공유 그림 og)는 사이트 기본 화면과 같은 '확인 기록' 상태여야 함
//   (예전엔 녹화 주소만 회사 목표가 이뤄진 상태로 그려서, 닫는 중인 채굴동이 빈 땅으로, 공사 중인 동이 '가동중'으로 찍혔음)
import { afterEach, describe, it, expect, vi } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { layoutCampus, campusStateAt } from '../scene/layoutCampus.js'
import { toMonth, monthKey, totalsAt } from '../data/timeline.js'
import { labelRanks } from '../scene/geo.js'
import { SHOTS } from './storyboard.js'

const raw = buildInfra()
const FORMATS = ['x', 'shorts', 'og']
// 주소 뒤의 물음표 부분(search)으로 사이트를 연 것과 같은 스토어
async function open(search) {
  vi.resetModules()
  vi.stubGlobal('window', { location: { hash: '', pathname: '/', search }, history: { replaceState: vi.fn() } })
  vi.stubGlobal('navigator', { language: 'ko' })
  const store = (await import('../store/useAppStore.js')).useAppStore
  store.getState().setRaw(raw)
  return { ...store.getState(), now: store.getState }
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
  it.each(FORMATS)('%s: 기준일의 모든 캠퍼스가 사이트 첫 화면과 같음', async (fmt) => {
    const live = await open(''), rec = await open(`?record=${fmt}`)
    expect(rec.month).toBe(live.month)
    for (const { id } of live.data.sites) expect(drawn(rec, id), id).toEqual(drawn(live, id))
  })
  it('날아 들어가는 캠퍼스가 지구본에서 그 무리의 대표 이름표 (고객 인수 확인 상태도 건설중보다 앞섬)', async () => {
    const rec = await open('?record=x'), fly = SHOTS.find((s) => s.fly).fly
    expect(labelRanks(rec.data.sites)[fly].lead).toBe(true)
  })
  it.each(['x', 'shorts'])('%s: 첫 장면이 지나는 모든 달의 부지 상태·전력도 사이트에서 그 달을 고른 것과 같음', async (fmt) => {
    const live = await open(''), rec = await open(`?record=${fmt}`)
    const pins = (st) => st.data.sites.map((s) => [s.id, s.status, s.grid_mw, s.substation.status])
    for (let m = toMonth(SHOTS[0].date.from); m <= live.asOfMonth; m++) {
      live.setMonth(m, false); rec.setMonth(m, false)
      const a = live.now(), b = rec.now()
      expect(pins(b), monthKey(m)).toEqual(pins(a))
      expect(totalsAt(b.data.observedRaw, m)).toEqual(totalsAt(a.data.observedRaw, m))
    }
  })
})
