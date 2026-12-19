import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { splitInfra } from '../../scripts/lib/infra-parts.mjs'
import { loadSites } from './loadSites.js'
import { loadInfraPart } from './loadInfraPart.js'
import { InfraFile, ChangelogFile } from './schema.js'
import { viewInfra, asOfMonth } from './view.js'
import { totalsAt } from './timeline.js'

const file = name => JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url)))
const infra = buildInfra()
const { summary, history } = splitInfra(infra)
const respond = data => Response.json(data)
function request() {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

test('the build preserves canonical infra and emits matching, ordered parts', () => {
  expect(file('infra')).toStrictEqual(infra)
  expect(file('infra-summary')).toStrictEqual(summary)
  expect(file('infra-history')).toStrictEqual(history)
  expect(history.version).toBe(summary.version)
  expect(history.data.length).toBe(summary.historyLength)
  expect(ChangelogFile.safeParse({ entries: history.data }).success).toBe(true)
  const dates = history.data.map(entry => entry.date)
  expect(dates).toEqual([...dates].sort().reverse())
  const joined = { ...summary.data, changelog: history.data }
  expect(joined).toStrictEqual(infra)
  expect(InfraFile.safeParse(joined).success).toBe(true)
})

test('the initial request is summary only and dates retain their observed power and phases', async () => {
  const fetch = request().mockResolvedValue(respond(summary))
  const raw = await loadSites()
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/data/infra-summary.json', { cache: 'no-cache' })
  expect(raw.changelog).toBeUndefined()
  for (const date of ['2024-01', '2026-07', infra.as_of, '2028-12']) {
    const m = asOfMonth(date)
    const before = viewInfra(infra, m), after = viewInfra(raw, m)
    expect(totalsAt(after.observedRaw, m)).toEqual(totalsAt(before.observedRaw, m))
    expect(after.sites).toEqual(before.sites)
  }
})

test('a missing summary or an unsupported format fails without downloading full data', async () => {
  const fetch = request().mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(respond({ ...summary, version: 'future' }))
  await expect(loadSites()).rejects.toThrow('404')
  await expect(loadSites()).rejects.toThrow('infra-summary')
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(Array(2).fill('/data/infra-summary.json'))
})

test('a slow request is shared on reopen, and an old response cannot overwrite the new snapshot', async () => {
  const changed = splitInfra({ ...infra, changelog: infra.changelog.slice(1) })
  expect(changed.summary.version).not.toBe(summary.version)
  const old = Promise.withResolvers()
  const fetch = request().mockReturnValueOnce(old.promise).mockResolvedValueOnce(respond(changed.history))
  const pending = loadInfraPart(summary, 'history')
  expect(loadInfraPart(summary, 'history')).toBe(pending)
  const latest = await loadInfraPart(changed.summary, 'history')
  old.resolve(respond(history))
  expect(await pending).toEqual(infra.changelog)
  expect(await loadInfraPart(changed.summary, 'history')).toBe(latest)
  expect(latest).toEqual(changed.history.data)
  expect(fetch).toHaveBeenCalledTimes(2)
})

test('a stale tab, failed request or incomplete payload cannot pass for an empty changelog', async () => {
  const snapshot = { ...summary }
  const fetch = request().mockResolvedValueOnce(respond({ ...history, version: 'other' }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(respond({ ...history, data: [] }))
    .mockResolvedValueOnce(respond(history))
  for (const error of ['Snapshot mismatch', '503', 'Invalid']) {
    await expect(loadInfraPart(snapshot, 'history')).rejects.toThrow(error)
  }
  expect(await loadInfraPart(snapshot, 'history')).toEqual(infra.changelog)
  expect(fetch).toHaveBeenCalledTimes(4)
})
