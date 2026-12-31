import { gzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export const gzipBytes = (name, bytes) => name.endsWith('.gz') ? bytes.length : gzipSync(bytes).length

// Only match built files. A URL must never be used to open a local path.
export function inventory(root) {
  const files = {}
  for (const name of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!name.isFile()) continue
    const path = join(name.parentPath, name.name)
    const key = path.slice(root.length)
    const data = readFileSync(path)
    files[key] = { gzip: gzipBytes(key, data), bytes: data.length }
  }
  return files
}

function label(url) {
  // Never persist query strings, fragments, credentials, headers or request bodies.
  const tag = url.search && '?' + createHash('sha256').update(url.search).digest('hex').slice(0, 12)
  return url.origin + url.pathname + tag
}

export function requests(events, origin, files) {
  const active = new Map()
  const rows = []
  let start
  for (const { method, params: p } of events) {
    if (!method.startsWith('Network.')) continue
    const id = p.requestId
    const r = active.get(id)
    if (method === 'Network.requestWillBeSent') {
      if (!/^https?:/.test(p.request.url)) continue
      const url = new URL(p.request.url)
      const own = url.origin === origin
      if (start == null && p.type === 'Document' && own) start = p.timestamp
      if (start == null) continue
      if (r && p.redirectResponse) {
        r.status = p.redirectResponse.status
        r.end = (p.timestamp - start) * 1000
        r.redirect = true
      }
      const row = {
        url: label(url), kind: own ? 'own' : url.hostname === 'tiles.openfreemap.org' ? 'tiles' : 'external',
        type: p.type, start: (p.timestamp - start) * 1000, end: null,
        status: null, cache: null, failure: null, transfer: null,
        gzip: own ? files[url.pathname === '/' ? '/index.html' : url.pathname]?.gzip ?? null : null,
      }
      active.set(id, row)
      rows.push(row)
    } else if (r) {
      if (method === 'Network.requestServedFromCache') r.cache = 'memory'
      if (method === 'Network.responseReceivedExtraInfo' && p.statusCode === 304) r.cache = 'revalidated'
      if (method === 'Network.responseReceived') {
        const res = p.response
        r.status = res.status
        r.cache ??= res.fromDiskCache ? 'disk' : res.fromServiceWorker ? 'worker' : 'network'
        if (res.status >= 400) r.failure = 'HTTP ' + res.status
      }
      if (method === 'Network.loadingFailed') {
        r.failure = p.errorText || 'failed'
        r.end = (p.timestamp - start) * 1000
      } else if (method === 'Network.loadingFinished') {
        r.end = (p.timestamp - start) * 1000
        // An explicit cache hit can legitimately have zero bytes.
        if (p.encodedDataLength >= 0 && (p.encodedDataLength > 0 || ['disk', 'memory'].includes(r.cache))) {
          r.transfer = p.encodedDataLength
        }
      }
    }
  }
  return rows
}

// Dedicated worker loading sometimes finishes outside the page CDP session.
// Only join a unique same-origin resource. Resource Timing uses a standardized
// header allowance, so never silently substitute it for CDP wire bytes.
export function completeWorkers(rows, timings) {
  for (const item of timings) {
    const url = label(new URL(item.name))
    const matches = rows.filter(r => r.kind === 'own' && r.url === url)
    if (matches.length !== 1 || timings.filter(t => t.name === item.name).length !== 1) continue
    const r = matches[0]
    if (r.end !== null || !(item.end >= r.start) || item.status !== 200) continue
    r.end = item.end
    r.status = item.status
    r.endSource = 'resource-timing'
    r.resourceTransfer = item.transfer > 0 ? item.transfer : null
    if (item.cached) r.cache = 'resource-cache'
  }
  return rows
}

export function summarize(rows) {
  const count = rows.length
  const unique = new Set(rows.map(r => r.url)).size
  const unknown = k => rows.filter(r => !Number.isFinite(r[k])).length
  const total = k => !count || unknown(k) ? null : rows.reduce((n, r) => n + r[k], 0)
  const failed = rows.filter(r => r.failure).length
  const pending = unknown('end')
  return {
    count, duplicates: count - unique, pending, failed,
    cached: rows.filter(r => ['memory', 'disk', 'resource-cache'].includes(r.cache)).length,
    revalidated: rows.filter(r => r.cache === 'revalidated').length,
    missingTransfer: unknown('transfer'), transfer: total('transfer'),
    missingFiles: unknown('gzip'), gzip: failed || pending ? null : total('gzip'),
  }
}

export function windows(rows, ready) {
  const until = Number.isFinite(ready) ? Math.max(10_000, ready) : null
  const ten = rows.filter(r => r.start <= 10_000 && r.kind === 'own')
  const groups = Object.fromEntries(['own', 'tiles', 'external'].map(kind =>
    [kind, until == null ? null : summarize(rows.filter(r => r.kind === kind && r.start <= until))]))
  return { until, ...groups, ten: summarize(ten),
    // The earlier resource-timing sample excluded the navigation entry.
    resources: summarize(ten.filter(r => r.type !== 'Document')) }
}
