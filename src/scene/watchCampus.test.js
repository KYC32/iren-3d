import { expect, it, vi } from 'vitest'
import { createStore } from 'zustand/vanilla'
import { watchCampus } from './watchCampus.js'

const a = { id: 'a' }
const b = { id: 'b' }
const data = { sites: [a, b], companies: [] }
const tick = () => new Promise(resolve => queueMicrotask(resolve))
function setup() {
  const store = createStore(() => ({ selectedSiteId: 'a', surface: '3d', view: 'site', data: null }))
  const terrain = vi.fn()
  const prepareCampus = vi.fn()
  const view = vi.fn(async () => ({ prepareCampus }))
  const stop = watchCampus(store, terrain, view)
  return { set: store.setState, terrain, view, prepareCampus, stop }
}

it.each([{ page: 'study' }, { page: 'portfolio' }, { page: 'stock' }, { page: 'news' },
  { view: 'hq' }, { surface: 'map' }, { view: 'globe' }, { selectedSiteId: 'unknown' }])(
  '요약으로 확정된 3D 부지 외에는 준비하지 않는다 %j', async route => {
    const { set, terrain, view } = setup()
    set({ data, ...route })
    await tick()
    expect(terrain).not.toHaveBeenCalled()
    expect(view).not.toHaveBeenCalled()
  })

it('해시 적용 중간 상태는 무시하고 선택한 부지의 지형과 코드를 같은 턴에 요청한다', async () => {
  const { set, terrain, view, prepareCampus } = setup()
  set({ data })
  set({ selectedSiteId: 'b' })
  await tick()
  expect(terrain.mock.calls).toEqual([['b']])
  expect(view).toHaveBeenCalledTimes(1)
  set({ lang: 'en' })
  set({ pending: { type: 'site', id: 'b' } })
  await tick()
  expect(prepareCampus.mock.calls).toEqual([[b, data.companies]])
})

it('카메라가 이동하기 전 선택부터 준비하되 바뀐 날짜나 취소된 부지로 완료하지 않는다', async () => {
  const { set, view, prepareCampus, stop } = setup()
  const pending = Promise.withResolvers()
  view.mockReturnValueOnce(pending.promise)
  set({ data, pending: { type: 'site', id: 'b' } })
  await tick()
  const later = { ...b, _month: 42 }
  set({ selectedSiteId: 'b', pending: null, data: { ...data, sites: [a, later] } })
  await tick()
  pending.resolve({ prepareCampus })
  await tick()
  expect(prepareCampus.mock.calls).toEqual([[later, data.companies]])
  set({ data, selectedSiteId: 'a' })
  stop()
  await tick()
  expect(prepareCampus).toHaveBeenCalledTimes(1)
})

it('이미 열린 3D의 새 선택은 동기적으로 준비하고 관련 없는 렌더로 반복하지 않는다', async () => {
  const { set, view, prepareCampus, terrain } = setup()
  set({ data })
  await tick()
  set({ selectedSiteId: 'b' })
  expect(terrain.mock.calls).toEqual([['a'], ['b']])
  expect(prepareCampus.mock.calls).toEqual([[a, data.companies], [b, data.companies]])
  set({ lang: 'en', hoverId: 'b' })
  await tick()
  expect(view).toHaveBeenCalledTimes(1)
  expect(prepareCampus).toHaveBeenCalledTimes(2)
})

it('지도로 빠져나가면 늦은 모듈은 버리고 다시 진입할 때 현재 선택만 준비한다', async () => {
  const { set, view, prepareCampus } = setup()
  const pending = Promise.withResolvers()
  view.mockReturnValueOnce(pending.promise)
  set({ data })
  await tick()
  set({ surface: 'map' })
  pending.resolve({ prepareCampus })
  await tick()
  expect(prepareCampus).not.toHaveBeenCalled()
  set({ surface: '3d', selectedSiteId: 'b' })
  await tick()
  expect(prepareCampus.mock.calls).toEqual([[b, data.companies]])
})
