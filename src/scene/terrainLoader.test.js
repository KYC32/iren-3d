import { afterEach, describe, expect, it, vi } from 'vitest'
import { terrainLoader } from './terrainLoader.js'

const grids = import.meta.glob('./terrain/*.json', { eager: true, import: 'default' })
const childress = grids['./terrain/childress.json']
const reply = value => ({ ok: true, json: async () => value })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('부지별 실측 지형', () => {
  it.each(Object.entries(grids))('%s 원본과 같은 격자만 선택한다', async (_, grid) => {
    const fetch = vi.fn().mockResolvedValue(reply(grid))
    vi.stubGlobal('fetch', fetch)
    const load = terrainLoader()
    expect(load('sweetwater-2')).toBeNull()
    expect(load('unknown')).toBeNull()
    expect(await load(grid.site)).toEqual(grid)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toContain('/' + grid.site + '.json')
  })

  it('A → B → A 역순 완료와 재방문에서 요청과 결과를 공유한다', async () => {
    const a = Promise.withResolvers()
    const b = Promise.withResolvers()
    const fetch = vi.fn().mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise)
    vi.stubGlobal('fetch', fetch)
    const load = terrainLoader()
    const first = load('childress')
    const other = load('kiowa')
    expect(load('childress')).toBe(first)
    b.resolve(reply(grids['./terrain/kiowa.json']))
    expect((await other).site).toBe('kiowa')
    a.resolve(reply(childress))
    expect(await load('childress')).toBe(childress)
    expect(load('kiowa')).toBe(other)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['HTTP', { ok: false, status: 404 }],
    ['부지 불일치', reply(grids['./terrain/kiowa.json'])],
    ['누락', reply({ ...childress, dm: [] })],
    ['높이', reply({ ...childress, m_per_unit: 0 })],
    ['시간 초과', new DOMException('timeout', 'TimeoutError')],
  ])('%s 실패 후 명시적인 재시도만 한 번 허용한다', async (_, bad) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const fetch = vi.fn().mockResolvedValue(reply(childress))
    if (bad instanceof DOMException) fetch.mockRejectedValueOnce(bad)
    else fetch.mockResolvedValueOnce(bad)
    vi.stubGlobal('fetch', fetch)
    const load = terrainLoader()
    expect(await load('childress')).toBeNull()
    expect(await load('childress')).toBeNull()
    expect(fetch).toHaveBeenCalledTimes(1)
    const retry = load('childress', true)
    expect(load('childress', true)).toBe(retry)
    expect(await retry).toBe(childress)
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})
