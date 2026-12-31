import { expect, test } from 'vitest'
import { gzipSync } from 'node:zlib'
import { completeWorkers, gzipBytes, requests, summarize, windows } from './requests.mjs'

const origin = 'http://localhost'
const files = { '/index.html': { gzip: 10 }, '/a.js': { gzip: 20 } }
const e = (method, params) => ({ method: 'Network.' + method, params: { requestId: '1', ...params } })
const send = (url, timestamp, type = 'Script') => e('requestWillBeSent', { request: { url }, timestamp, type })
const done = (timestamp, encodedDataLength) => e('loadingFinished', { timestamp, encodedDataLength })
const doc = [send(origin, 1, 'Document'), done(1.1, 123)]
const parse = (...events) => requests([...doc, ...events], origin, files)

test('gzip is per file and packed models are already compressed', () => {
  const data = Buffer.from('hello')
  expect(gzipBytes('a.js', data)).toBe(gzipSync(data).length)
  expect(gzipBytes('hall.glb.gz', gzipSync(data))).toBe(gzipSync(data).length)
})

test('ten seconds uses request start, extends for required loads and excludes unrelated later requests', () => {
  const rows = parse(send(origin + '/a.js', 11), done(12, 25), send(origin + '/a.js', 12), done(13, 30),
    send(origin + '/a.js', 14), done(15, 40))
  const result = windows(rows, 12_000)
  expect(result.ten.gzip).toBe(30)
  expect(result.resources.gzip).toBe(20)
  expect(result.own).toMatchObject({ count: 3, gzip: 50, transfer: 178, duplicates: 1 })
  expect(windows(rows, 300).until).toBe(10_000)
  expect(windows(rows, null).own).toBeNull()
})

test('missing file, unfinished request, failure and unknown wire bytes are not zero', () => {
  const rows = parse(send(origin + '/x', 3), done(4), send(origin + '/a.js', 5),
    e('loadingFailed', { errorText: 'aborted', timestamp: 6 }), send(origin + '/a.js', 7))
  expect(summarize(rows)).toMatchObject({ missingFiles: 1, failed: 1, pending: 1, transfer: null, gzip: null })
  expect(summarize([])).toMatchObject({ count: 0, gzip: null, transfer: null })
  expect(summarize(parse(send(origin + '/a.js', 2), done(3, 0))).transfer).toBeNull()
})

test('known cache hits, 304 and HTTP errors remain distinct', () => {
  const rows = parse(send(origin + '/a.js', 2), e('requestServedFromCache'), done(3, 0),
    send(origin + '/a.js', 4), e('responseReceivedExtraInfo', { statusCode: 304 }), done(5, 45),
    send(origin + '/a.js', 6), e('responseReceived', { response: { status: 404 } }), done(7, 55))
  expect(summarize(rows)).toMatchObject({ transfer: 223, cached: 1, revalidated: 1, failed: 1, gzip: null })
})

test('separate map traffic and avoid persisting URL secrets', () => {
  const rows = parse(send('https://tiles.openfreemap.org/1?private=xyz', 2), done(3, 40),
    send('https://other.example/a.js#xyz', 4), done(5, 30))
  expect(JSON.stringify(rows)).not.toContain('xyz')
  const { own, tiles, external } = windows(rows, 4000)
  expect([own.transfer, tiles.transfer, external.transfer]).toEqual([123, 40, 30])
})

test('worker completion can be observed without fabricating CDP transfer bytes', () => {
  const name = origin + '/a.js'
  const worker = { name, status: 200, end: 1400, transfer: 600 }
  const rows = parse(send(name, 2))
  expect(completeWorkers(rows, [worker, worker])[1].end).toBeNull()
  expect(summarize(completeWorkers(rows, [worker]))).toMatchObject({ gzip: 30, pending: 0, transfer: null })
  expect(rows[1].resourceTransfer).toBe(600)
})
