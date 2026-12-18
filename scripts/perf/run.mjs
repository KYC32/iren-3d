import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { routes, profiles } from './measure.mjs'

const { values: v } = parseArgs({ options: {
  space: { type: 'string' }, lanes: { type: 'string', default: 'p1:m4' },
  origin: { type: 'string', default: 'http://127.0.0.1:49160' },
  keys: { type: 'string', default: Object.keys(routes).join(',') },
  output: { type: 'string' }, runs: { type: 'string', default: '5' },
  revisit: { type: 'boolean' }, task: { type: 'string', default: 'load' },
} })
const { origin, hostname, protocol } = new URL(v.origin)
if (origin !== v.origin || !(['localhost', '127.0.0.1'].includes(hostname) ||
  (protocol === 'https:' && hostname.endsWith('.vercel.app')))) throw Error('Use a local or Vercel preview origin')
const lanes = v.lanes.split(',').map(s => s.split(':'))
const keys = v.keys.split(',')
const runs = Number(v.runs)
if (!/^\d+$/.test(v.space) || !v.output || !Number.isInteger(runs) || runs < 1 ||
  new Set(lanes.map(([l]) => l)).size !== lanes.length ||
  lanes.some(([l, p]) => !/^p\d+$/.test(l) || !Object.hasOwn(profiles, p)) ||
  keys.some(k => !Object.hasOwn(routes, k))) throw Error('Check --space --output --runs --lanes --keys')

if (v.task !== 'load') {
  if (!['render', 'gesture', 'soak', 'plain', 'cycles'].includes(v.task) || v.revisit ||
    hostname.endsWith('.vercel.app') || keys.some(k => !Object.keys(routes).slice(0, 6).includes(k)) ||
    (['cycles', 'plain'].includes(v.task) && keys.join() !== 'childress')) throw Error('Use a local 3D route for --task')
}
const config = { task: v.task, origin, lanes, keys, runs, revisit: v.revisit, output: resolve(v.output), dist: resolve('dist') }
const entry = v.task === 'load' ? './measure.mjs' : './render.mjs'
const script = `const task=await taskSpace(${Number(v.space)});
const { run } = await import(${JSON.stringify(new URL(entry, import.meta.url).href)});
await run(task, ${JSON.stringify(config)})`
const result = spawnSync('ego-browser', ['nodejs'], { input: script, stdio: ['pipe', 'inherit', 'inherit'] })
if (result.error) throw result.error
process.exitCode = result.status ?? 1
