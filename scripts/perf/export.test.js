import { test, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { windows } from './requests.mjs'

const cli = fileURLToPath(new URL('./export.mjs', import.meta.url))
function exported(input, table) {
  const root = mkdtempSync(join(tmpdir(), 'iren-export-'))
  try {
    const data = join(root, 'runs.jsonl'), out = join(root, 'tables')
    writeFileSync(data, JSON.stringify(input) + '\n')
    execFileSync(process.execPath, [cli, out, data], { stdio: 'pipe' })
    const [header, values] = readFileSync(join(out, table + '.csv'), 'utf8').trimEnd().split('\n')
    const cells = values.split(',')
    expect(cells).toHaveLength(header.split(',').length)
    return Object.fromEntries(header.split(',').map((key, i) => [key, cells[i]]))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

const meta = { key: 'map', profile: 'm4', origin: 'https://private.vercel.app', trial: 0, mode: 'cold' }
const rows = [
  { kind: 'own', url: meta.origin, type: 'Document', start: 0, end: 10, transfer: 321, gzip: 120 },
  { kind: 'own', url: meta.origin + '/private.js', start: 20, end: 40, transfer: null,
    endSource: 'resource-timing', resourceTransfer: 567, gzip: 180 },
]
const sample = { ...meta, rows, ready: 50, state: { visible: true, ok: true }, ...windows(rows, 50) }

test('export keeps unknown wire totals blank and never publishes request URLs', () => {
  const row = exported(sample, 'network')
  expect(row).toMatchObject({ source: 'vercel', count: '2', transfer_B: '', known_B: '321',
    unknown_count: '1', worker_resourceTiming_B: '567', gzip_10s_B: '300', fcp_ms: '', failed: '0' })
  expect(JSON.stringify(row)).not.toContain('private')
})

test('export rejects unverified visits and missing input markers', () => {
  expect(() => exported({ ...sample, ready: null }, 'network')).toThrow(/Unverified navigation/)
  expect(() => exported({ ...sample, mode: 'confidential' }, 'network')).toThrow(/Invalid CSV value/)
  expect(() => exported({ key: 'childress', profile: 'desktop', task: 'render' }, 'render')).toThrow(/Missing render marker/)
})
