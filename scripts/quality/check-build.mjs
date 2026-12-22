// Static check of a scripts/quality/build.mjs output before any browser run.
// Every hook the interaction round waits for must be present in the bundled JS.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// [label, needle, minimum count]. Names count twice: the PART 02 probe test and the mesh prop.
// q() matches a string literal in any quote style; the bundler emits backticks.
const q = name => new RegExp('[`\'"]' + name + '[`\'"]', 'g')
export const HOOKS = [
  ['PART 02 probe attached in Scene', '__iren.attach(', 1],
  ['quality probe attached in Scene', '__quality.attach(', 1],
  ['quality probe begin/end', '__quality=', 1],
  ['main: campus ground name', q('probe-ground'), 2],
  ['main: campus block name', q('probe-block'), 2],
  ['detail: Horizon hall name', q('probe-hall'), 2],
  ['main: HQ tower name', q('probe-tower'), 2],
  ['main: HQ city group', q('hq-city'), 2],
  ['detail: campus props group', q('campus-props'), 2],
  ['detail: field margin model', q('field-margin'), 2],
  ['camera controls registered as default', 'makeDefault', 1],
  ['camera controls start event', q('controlstart'), 2],
  ['camera controls end event', q('controlend'), 2],
  ['camera controls rest event', q('rest'), 2],
  ['renderer pixel ratio read', 'getPixelRatio', 1],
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
