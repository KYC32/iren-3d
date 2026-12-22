// Static check of a scripts/cost/build.mjs output before any browser run.
// Includes every scripts/quality hook, because the cost build carries both probes.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { HOOKS as QUALITY } from '../quality/check-build.mjs'

// 28 source files import useFrame from @react-three/fiber (2026-12-20, 8918468, including viewer/HorizonViewer.jsx).
export const WRAPPED_FILES = 28
export const HOOKS = [
  ...QUALITY,
  ['cost probe attached in Scene', '__cost.attach(', 1],
  ['cost probe object', '__cost=', 1],
  ['useFrame wrapped per source file', '__cost.wrap(', WRAPPED_FILES],
  ['AO diagnostic switch in AoLayer', '__cost?.off.ao', 1],
  ['AO pass exposed for quality switch', '__cost.aoPass=', 1],
]

export function checkBuild(dir) {
  const assets = join(dir, 'assets')
  const code = readdirSync(assets).filter(f => f.endsWith('.js'))
    .map(f => readFileSync(join(assets, f), 'utf8')).join('\n')
  return HOOKS.map(([label, needle, min]) => {
    const count = needle instanceof RegExp ? (code.match(needle) ?? []).length : code.split(needle).length - 1
    return { label, needle: String(needle), count, min, ok: count >= min }
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const results = checkBuild(process.argv[2])
  for (const r of results) console.log(`${r.ok ? 'ok  ' : 'MISS'} ${r.count}/${r.min} ${r.label} ${r.needle}`)
  process.exitCode = results.every(r => r.ok) ? 0 : 1
}
