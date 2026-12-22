import { expect, it, vi } from 'vitest'
import { createStore } from 'zustand/vanilla'
import { languageState } from './language.js'
import ko from './ko.json'
import en from './en.json'

const keys = obj => Object.fromEntries(Object.entries(obj).map(([k, v]) =>
  [k, typeof v === 'object' ? keys(v) : typeof v]))
const store = (request, lang = 'ko') => createStore((set, get) => languageState(set, get, lang, request)).getState

it('첫 화면과 메뉴에서 사용하는 번역 키와 값의 형식이 일치한다', () => {
  expect(keys(en)).toEqual(keys(ko))
})

it.each(['ko', 'en'])('%s 진입은 선택한 파일만 읽고 재전환 때 다시 읽지 않는다', async lang => {
  const read = vi.fn(async url => url)
  const get = store(read, lang)
  await get().loadLanguage()
  expect(read).toHaveBeenCalledTimes(1)
  expect(get().dictionary).toContain('/' + lang + '.json')
  await get().toggleLang()
  expect(get().lang).not.toBe(lang)
  await get().toggleLang()
  expect(get().lang).toBe(lang)
  expect(read).toHaveBeenCalledTimes(2)
})

it('전환 취소 뒤 늦게 도착한 응답을 적용하지 않는다', async () => {
  const pending = Promise.withResolvers()
  const read = vi.fn().mockResolvedValueOnce(ko).mockReturnValueOnce(pending.promise)
  const get = store(read)
  await get().loadLanguage()
  const switching = get().toggleLang()
  expect(get()).toMatchObject({ lang: 'ko', pendingLang: 'en', dictionary: ko })
  await get().toggleLang()
  pending.resolve(en)
  await switching
  expect(get()).toMatchObject({ lang: 'ko', pendingLang: null, dictionary: ko })
  await get().toggleLang()
  expect(get().dictionary).toBe(en)
  expect(read).toHaveBeenCalledTimes(2)
})

it('초기 실패와 전환 실패를 구별하고 실패한 파일만 재시도한다', async () => {
  const read = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce(ko)
    .mockRejectedValueOnce(Error()).mockResolvedValueOnce(en)
  const get = store(read)
  await get().loadLanguage()
  expect(get()).toMatchObject({ dictionary: null, languageError: true })
  await get().loadLanguage()
  await get().toggleLang()
  expect(get()).toMatchObject({ dictionary: ko, languageError: true, lang: 'ko' })
  await get().toggleLang()
  expect(get()).toMatchObject({ dictionary: en, languageError: false, lang: 'en' })
})

it('여러 본사 카드가 요청을 공유하고 두 사전이 준비된 뒤 한 번에 바뀐다', async () => {
  const pending = Promise.withResolvers()
  const read = vi.fn().mockResolvedValueOnce(ko).mockResolvedValueOnce('본사')
    .mockResolvedValueOnce(en).mockReturnValueOnce(pending.promise)
  const get = store(read)
  await get().loadLanguage()
  const closeFirst = get().watchHq()
  const closeSecond = get().watchHq()
  await vi.waitFor(() => expect(get().hqDictionary).toBe('본사'))
  closeFirst()
  const switching = get().toggleLang()
  await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(4))
  expect(get()).toMatchObject({ dictionary: ko, hqDictionary: '본사' })
  pending.resolve('HQ')
  await switching
  expect(get()).toMatchObject({ dictionary: en, hqDictionary: 'HQ' })
  closeSecond()
})

it('마지막 카드를 닫으면 다른 언어의 상세 사전은 받지 않는다', async () => {
  const read = vi.fn().mockResolvedValueOnce(ko).mockRejectedValueOnce(Error()).mockResolvedValueOnce(en)
  const get = store(read)
  await get().loadLanguage()
  const close = get().watchHq()
  await vi.waitFor(() => expect(get().hqError).toBe(true))
  close()
  await get().toggleLang()
  expect(read).toHaveBeenCalledTimes(3)
  expect(get()).toMatchObject({ dictionary: en, hqDictionary: null, hqError: false })
})
