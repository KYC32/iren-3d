import { readFileSync } from 'node:fs'
import { afterEach, expect, it, vi } from 'vitest'
import { loadAnalysts, loadMoves, loadPeers, loadShares, loadShort, loadStock } from './loadFeeds.js'
import { loadNews, loadNewsKo } from './loadNews.js'

const feeds = {
  stock: loadStock, news: loadNews, 'news-ko': loadNewsKo, analysts: loadAnalysts,
  shares: loadShares, moves: loadMoves, peers: loadPeers, short: loadShort,
}
const read = name => JSON.parse(readFileSync(new URL('../../public/data/' + name + '.json', import.meta.url)))
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each(Object.keys(feeds))('%s 경로와 캐시, 생성 데이터, 불량 응답을 확인한다', async name => {
  const data = read(name)
  const fetch = vi.fn().mockResolvedValueOnce(Response.json(data)).mockResolvedValueOnce(Response.json({}))
  vi.stubGlobal('fetch', fetch)
  expect(await feeds[name]()).toEqual(data)
  expect(fetch).toHaveBeenCalledWith('/data/' + name + '.json', { cache: 'no-cache' })
  vi.stubEnv('DEV', false)
  await expect(feeds[name]()).rejects.toThrow('Invalid data')
})

it('개발에서는 얕은 검사로 통과할 추가 필드도 원래 엄격한 스키마로 거른다', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ ...read('stock'), extra: true }))
  await expect(loadStock()).rejects.toThrow('스키마 오류')
})

it('누락과 지연, 손상된 JSON 뒤에도 다시 요청할 수 있다', async () => {
  const pending = Promise.withResolvers()
  const fetch = vi.fn().mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response('{')).mockReturnValueOnce(pending.promise)
  vi.stubGlobal('fetch', fetch)
  await expect(loadNews()).rejects.toThrow('/data/news.json 404')
  await expect(loadNews()).rejects.toThrow(SyntaxError)
  const retry = loadNews()
  const file = read('news')
  pending.resolve(Response.json(file))
  expect(await retry).toEqual(file)
})

it('배포본에서도 빈 주가 행과 손상된 뉴스 항목을 거른다', async () => {
  vi.stubEnv('DEV', false)
  const news = read('news')
  news.press.items = [null]
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json({ ...read('stock'), rows: [] }))
    .mockResolvedValueOnce(Response.json(news)))
  await expect(loadStock()).rejects.toThrow('Invalid data')
  await expect(loadNews()).rejects.toThrow('Invalid data')
})

it('언론 탭을 연달아 열 때 번역 요청을 공유하고 실패하면 다시 받는다', async () => {
  const response = Promise.withResolvers()
  const file = read('news-ko')
  const fetch = vi.fn().mockReturnValueOnce(response.promise).mockResolvedValueOnce(Response.json(file))
  vi.stubGlobal('fetch', fetch)
  const first = loadNewsKo()
  expect(loadNewsKo()).toBe(first)
  response.resolve(new Response(null, { status: 503 }))
  await expect(first).rejects.toThrow('503')
  expect(await loadNewsKo()).toEqual(file)
  expect(fetch).toHaveBeenCalledTimes(2)
})
