// Extract only numerical measurements and known scenario labels. URL,
// page text, CDP event bodies and local paths do not belong in the report.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { profiles, routes } from './measure.mjs'

const [, , destination, ...files] = process.argv
if (!destination || !files.length) throw Error('Usage: node scripts/perf/export.mjs NEW_DIRECTORY FILE.jsonl ...')
const tables = { network: [], render: [], cycles: [], motion: [] }
const cycleRuns = new Map()
const cpuGroups = {
  shape: ['terrain', 'kitFinish', 'layoutCampus', 'landscapePlants', 'contourSegments', 'roads', 'perimeter', 'horizonParts', 'prepare', 'hqCityLayout'],
  merge: ['mergeParts', 'mergeObjects'],
  texture: ['groundGrain', 'facadeTextures', 'glow', 'glowTexture', 'tickerTexture'],
  data: ['viewInfra', 'totalsAt', 'schedule', 'quarterEstimate'],
}

function cpu(columns, counters) {
  for (const [group, names] of Object.entries(cpuGroups)) {
    const list = names.map(k => counters[k]).filter(Boolean)
    const sum = k => list.length && list.every(r => Number.isFinite(r[k])) ? list.reduce((s, r) => s + r[k], 0) : null
    columns[group + '_calls'] = sum('calls')
    columns[group + '_self_ms'] = sum('self')
  }
  for (const key of Object.values(cpuGroups).flat()) columns[key + '_ms'] = counters[key]?.self
}

function add(r) {
  const { key, profile, task } = r
  if (!Object.hasOwn(routes, key) || !Object.hasOwn(profiles, profile)) throw Error('Unknown route or profile')
  const id = { route: key, profile }
  if (r.rows) {
    if (!Number.isFinite(r.ready) || !r.state.ok || !r.state.visible) throw Error('Unverified navigation: ' + key)
    const isPreview = new URL(r.origin).hostname.endsWith('.vercel.app')
    const own = r.rows.filter(x => x.kind === 'own' && x.start <= r.until)
    const known = own.filter(x => Number.isFinite(x.transfer))
    const worker = own.find(x => x.endSource === 'resource-timing')
    const { count, duplicates, cached, revalidated, failed, pending, missingTransfer, transfer } = r.own
    tables.network.push({ ...id, source: isPreview ? 'vercel' : 'local', mode: r.mode, trial: r.trial,
      fcp_ms: r.state.fcp, ready_ms: r.ready, until_ms: r.until, count, duplicates, cached, revalidated, failed, pending,
      gzip_10s_B: r.ten.gzip, gzip_10s_without_doc_B: r.resources.gzip, gzip_full_B: r.own.gzip,
      transfer_B: transfer, known_B: known.length ? known.reduce((sum, x) => sum + x.transfer, 0) : null,
      unknown_count: missingTransfer, worker_resourceTiming_B: worker?.resourceTransfer,
      tiles: r.tiles.count, tiles_B: r.tiles.transfer, tile_failures: r.tiles.failed,
      external: r.external.count, external_B: r.external.transfer, external_unknown: r.external.missingTransfer })
  } else if (task === 'render') {
    if (![r.main, r.interactive, r.detail, r.down, r.input, r.response].every(Number.isFinite)) throw Error('Missing render marker')
    const columns = { ...id, trial: r.index, fcp_ms: r.fcp, main_ms: r.main, interactive_ms: r.interactive,
      down_ms: r.down, control_ms: r.input, control_to_response_ms: r.response - r.input,
      response_ms: r.response, down_to_response_ms: r.response - r.down, detail_ms: r.detail,
      calls: r.last.calls, shadow_calls: r.last.shadow.calls, triangles: r.last.triangles, shadow_triangles: r.last.shadow.triangles }
    cpu(columns, r.cpu)
    tables.render.push(columns)
  } else if (task === 'cycles') {
    const m = r.memory
    if (r.cycle === 0) cycleRuns.set(profile, (cycleRuns.get(profile) ?? 0) + 1)
    tables.cycles.push({ ...id, run: cycleRuns.get(profile), cycle: r.cycle, settled: Boolean(r.settled), t_ms: m.t, heap_B: m.heap.usedSize,
      backing_B: m.heap.backingStorageSize, geometries: m.geometries, textures: m.textures, programs: m.programs, dpr: m.dpr })
  } else if (['gesture', 'soak', 'plain'].includes(task)) {
    if (!r.display || (task !== 'plain' && !r.renderer)) throw Error('Missing draw samples')
    const m = r.renderer?.metrics
    if (task !== 'plain' && !(m?.calls && m.triangles && m.ms)) throw Error('Incomplete render counters')
    tables.motion.push({ ...id, task, phase: r.phase, start_ms: r.start, elapsed_ms: r.duration,
      controls: r.controls, max_lag_ms: r.maxLag, frames: r.display.frames, fps: r.display.fps,
      slowest_s: r.display.slowest.second, min_fps: r.display.slowest.fps, p95_ms: r.display.p95,
      max_ms: r.display.longest, drop_pct: r.drop, renderer_frames: r.renderer?.frames,
      calls: m?.calls.total, shadow_calls: m?.calls.shadow, triangles: m?.triangles.total,
      shadow_triangles: m?.triangles.shadow, submit_ms: m?.ms.total, shadow_ms: m?.ms.shadow })
  } else throw Error('Invalid measurement type')
}

const labels = new Set([...Object.keys(routes), ...Object.keys(profiles), 'local', 'vercel', 'cold',
  'revisit', 'gesture', 'soak', 'plain', 'initial', 'fiveMinutes'])
for (const file of files) {
  for (const line of readFileSync(file, 'utf8').split('\n')) if (line.trim()) add(JSON.parse(line))
}
function cell(v) {
  if (v == null) return ''
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v * 1000) / 1000
  if (typeof v === 'boolean' || labels.has(v)) return v
  throw Error('Invalid CSV value')
}
mkdirSync(destination)
for (const [name, rows] of Object.entries(tables)) {
  if (!rows.length) continue
  const lines = rows.map(r => Object.values(r).map(cell).join(',')).sort()
  writeFileSync(join(destination, name + '.csv'), [Object.keys(rows[0]).join(','), ...lines, ''].join('\n'))
  console.log(name, rows.length)
}
