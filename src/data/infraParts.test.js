import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { buildInfra } from '../../scripts/build-data.mjs'
import { splitInfra } from '../../scripts/lib/infra-parts.mjs'
import { loadSites, summaryLoader } from './loadSites.js'
import { attachEvidence, loadInfraPart } from './loadInfraPart.js'
import { InfraFile, ChangelogFile } from './schema.js'
import { viewInfra, asOfMonth } from './view.js'
import { totalsAt } from './timeline.js'
import { buildEvents } from './events.js'
import { siteReleases } from './companyNews.js'
import { siteFeatures } from '../map/mapData.js'
import { claimsAt, mediaAt, milestonesAt } from './research.js'
import { signedContractsAt } from './contracts.js'

const file = name => JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url)))
const infra = buildInfra()
const { summary, history, evidence, reference } = splitInfra(infra)
const snapshot = { ...summary, research: summary.data.research }
const respond = data => Response.json(data)
function request() {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  return fetch
}
afterEach(() => vi.unstubAllGlobals())

test('startup and repeated retries share the request and commit one validated snapshot', async () => {
  const first = Promise.withResolvers()
  const fetch = request().mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce(respond({ ...summary, version: 'future' }))
    .mockResolvedValueOnce(respond(summary))
  const state = {
    setRaw: vi.fn(raw => { state.data = raw }),
    setLoadError: error => { state.error = error },
  }
  const start = summaryLoader(() => state)
  const loading = start()
  expect(start()).toBe(loading)
  first.reject(Error('offline'))
  await loading
  expect(state.error).toBe('offline')
  await start()
  expect(state.error).toMatch(/infra-summary/)
  expect(state.setRaw).not.toHaveBeenCalled()
  const retry = start()
  expect(state.error).toBeNull()
  expect(start()).toBe(retry)
  await retry
  await start()
  expect(state.data.snapshot.version).toBe(summary.version)
  expect(state.setRaw).toHaveBeenCalledTimes(1)
  expect(fetch).toHaveBeenCalledTimes(3)
})

test('the build preserves canonical infra and emits matching, ordered parts', () => {
  expect(file('infra')).toStrictEqual(infra)
  expect(file('infra-summary')).toStrictEqual(summary)
  expect(file('infra-history')).toStrictEqual(history)
  expect(file('infra-evidence')).toStrictEqual(evidence)
  expect(file('infra-reference')).toStrictEqual(reference)
  for (const part of [history, evidence, reference]) expect(part.version).toBe(summary.version)
  expect(history.data.length).toBe(summary.historyLength)
  expect(ChangelogFile.safeParse({ entries: history.data }).success).toBe(true)
  const dates = history.data.map(entry => entry.date)
  expect(dates).toEqual([...dates].sort().reverse())
  const joined = {
    ...summary.data, changelog: history.data, research: attachEvidence(snapshot, evidence.data),
    sites: summary.data.sites.map((s, i) => ({ ...s, ...reference.data.sites[i] })),
    sourceDates: summary.data.sourceDates.map((d, i) => ({ ...d, ...reference.data.sourceDates[i] })),
  }
  expect(joined).toStrictEqual(infra)
  expect(InfraFile.safeParse(joined).success).toBe(true)
})

test('the initial request is summary only and dates retain their observed power and phases', async () => {
  const fetch = request().mockResolvedValue(respond(summary))
  const raw = await loadSites()
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/data/infra-summary.json', { cache: 'no-cache' })
  expect(raw.changelog).toBeUndefined()
  expect(buildEvents(raw)).toEqual(buildEvents(infra))
  expect(siteReleases(raw)).toEqual(siteReleases(infra))
  const display = view => view.sites.map(({ _raw, _layoutSource, _research, estimates, summary_ko, summary_en, ...site }) => site)
  const contracts = (r, m) => signedContractsAt(r.companies.flatMap(c => c.contracts ?? []), m)
  for (let m = asOfMonth('2024-01'); m <= asOfMonth('2028-12'); m++) {
    const before = viewInfra(infra, m), after = viewInfra(raw, m)
    expect(totalsAt(after.observedRaw, m)).toEqual(totalsAt(before.observedRaw, m))
    expect(display(after)).toEqual(display(before))
    expect(contracts(raw, m)).toEqual(contracts(infra, m))
    expect(siteFeatures(after.sites, raw.research)).toEqual(siteFeatures(before.sites, infra.research))
  }
})

test('only the matching evidence restores published claims, locations, photos and links', async () => {
  const fetch = request().mockResolvedValueOnce(respond({ ...evidence, version: 'old' }))
    .mockResolvedValueOnce(respond({ ...evidence, data: { ...evidence.data, media: [] } }))
    .mockResolvedValueOnce(respond(evidence))
  await expect(loadInfraPart(snapshot, 'evidence')).rejects.toThrow('Snapshot mismatch')
  await expect(loadInfraPart(snapshot, 'evidence')).rejects.toThrow('Invalid imagery')
  const result = await loadInfraPart(snapshot, 'evidence')
  expect(await loadInfraPart(snapshot, 'evidence')).toBe(result)
  expect(fetch).toHaveBeenCalledTimes(3)
  expect(result).toStrictEqual(infra.research)
  for (const site of infra.sites) {
    for (const date of ['2024-01', '2026-07', infra.as_of, '2028-12']) {
      const m = asOfMonth(date)
      for (const select of [claimsAt, mediaAt, milestonesAt]) {
        expect(select(result, site.id, m)).toEqual(select(infra.research, site.id, m))
      }
    }
  }
})

test('the summary alone cannot expose notes, and reordered evidence is rejected', () => {
  expect(summary.data.research.claims.every(c => !('locator' in c || 'summary_en' in c || 'summary_ko' in c))).toBe(true)
  expect(summary.data.research.media).toBeUndefined()
  const reversed = { ...evidence.data, claims: [...evidence.data.claims].reverse() }
  expect(() => attachEvidence(snapshot, reversed)).toThrow('Mismatched evidence')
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
