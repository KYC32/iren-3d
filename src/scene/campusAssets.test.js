import { describe, expect, it, vi } from 'vitest'
import { CAMPUS_LANDSCAPES } from './campusLandscape.js'
import { modelKeys, modelLoader } from './campusAssets.js'

describe('선택한 부지의 모델 요청', () => {
  it.each([
    ['childress', true, true, ['common', 'developed', 'grid', 'texas']],
    ['sweetwater-1', true, true, ['common', 'developed', 'grid', 'texas', 'turbines']],
    ['sweetwater-2', false, true, ['common', 'field', 'grid', 'texas']],
    ['prince-george', true, true, ['common', 'developed', 'grid']],
    ['mackenzie', true, true, ['common', 'developed', 'grid']],
    ['canal-flats', false, true, ['common', 'field', 'grid', 'ridges']],
    ['kiowa', false, true, ['common', 'field', 'grid']],
    ['badajoz', false, true, ['common', 'field', 'grid']],
    ['bundey', false, true, ['common', 'field', 'grid', 'kangaroos']],
    ['redbank', false, false, ['common', 'field', 'kangaroos']],
  ])('%s의 요청만 병렬로 시작한다', async (id, developed, grid, expected) => {
    const called = []
    const loaders = new Proxy({}, { get: (_, name) => async () => {
      called.push(name)
      return { [name]: true }
    } })
    const load = modelLoader(loaders)
    const keys = modelKeys(CAMPUS_LANDSCAPES[id], developed, grid)
    const request = load(keys)
    expect(called).toEqual(expected)
    expect(load(keys)).toBe(request)
    expect(Object.keys(await request)).toEqual(expected)
  })

  it('새 부지의 전용 모형은 선택 전까지 호출하지 않는다', async () => {
    const fixture = vi.fn(async () => ({ tower: 'fixture' }))
    const load = modelLoader({ common: async () => ({}), fixture })
    const base = modelKeys(null, false, false)
    await load(base)
    expect(fixture).not.toHaveBeenCalled()
    await load([...base, 'fixture'])
    await load(base)
    expect(fixture).toHaveBeenCalledTimes(1)
  })

  it('시점이 바뀌면 건설 여부에 맞는 결과만 반환하고 실패는 수동으로 재시도한다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const field = Promise.withResolvers()
      const developed = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValue({ Hall: true })
      const load = modelLoader({ common: async () => ({}), field: () => field.promise, developed })
      const before = modelKeys({}, false, false)
      const after = modelKeys({}, true, false)
      const pending = load(before)
      expect(await load(after)).toBeNull()
      expect(await load(after)).toBeNull()
      expect(developed).toHaveBeenCalledTimes(1)
      const retry = load(after, true)
      expect(load(after, true)).toBe(retry)
      field.resolve({ Field: true })
      expect(await pending).toEqual({ Field: true })
      expect(await load(after)).toEqual({ Hall: true })
      expect(developed).toHaveBeenCalledTimes(2)
    } finally {
      warn.mockRestore()
    }
  })
})
